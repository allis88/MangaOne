using System.Collections.Concurrent;

namespace MangaOne.Core;

public record RecommendationItem(
    int Id, string Title, string Author, string Genre, string? CoverImageUrl, string Description,
    int ChapterCount, int MatchPercent, string Reason, int? BecauseOfId);

// Personalized = based on your history (otherwise: popular picks). AiRanked = the AI's text similarity was used.
public record RecommendationResult(bool Personalized, bool AiRanked, List<string> TopGenres, List<RecommendationItem> Items);

public record TasteInsight(string Text, bool FromAi);

// Remembers things that are slow to compute, for as long as the API runs (registered as a singleton).
public class AiCache
{
    // seriesId -> (the text that was embedded, its vector). If the text changes, it's embedded again.
    public ConcurrentDictionary<int, (string Text, float[] Vector)> SeriesVectors { get; } = new();
    // userId -> (fingerprint of their history, the AI's analysis)
    public ConcurrentDictionary<int, (string Fingerprint, TasteInsight Insight)> Insights { get; } = new();
}

public class RecommendationService(IMangaRepository manga, IReadingRepository reading, OllamaClient ai, AiCache cache)
{
    // ---------- Recommendations ----------

    public async Task<RecommendationResult> GetRecommendationsAsync(int userId, int limit = 8, CancellationToken ct = default)
    {
        var (series, signals) = LoadSignals(userId);
        var vectors = await SeriesVectorsAsync(series, ct);

        var byId = signals.ToDictionary(s => s.Id);
        var spread = new Dictionary<int, (double Mean, double Max)>();
        Func<SeriesSignal, SeriesSignal, double> content = vectors is null
            ? Recommender.BasicSimilarity
            : (a, b) => SmartSimilarity(a, b, vectors, spread);
        // Plus what other readers did: "people who liked a also liked b" (counts more as the site grows)
        var community = Community(userId, series);
        Func<SeriesSignal, SeriesSignal, double> similarity = (a, b) => community.Blend(a.Id, b.Id, content(a, b));

        var ranked = Recommender.Rank(signals, similarity, limit);
        var personalized = signals.Any(s => Recommender.TasteWeight(s) > 0.5);
        var bestScore = ranked.Count == 0 ? 1 : Math.Max(ranked.Max(r => r.Score), 0.01);

        var details = series.ToDictionary(s => s.Id);
        var items = ranked.Select(r =>
        {
            var s = details[r.Id];
            var reason = r.Reason;
            if (r.BecauseOfId is { } because && community.SharedReaders(because, r.Id) >= 2 && !reason.Contains("just read"))
                reason = $"Readers who liked {details[because].Title} also liked this";
            // Match % is relative to the best pick (the top one is always the closest fit)
            // (shown as 40-97%: everything here is already a pick for you, the % orders them)
            var top = vectors is null ? 90 : 97;
            var match = personalized ? (int)Math.Round(40 + Math.Clamp(r.Score / bestScore, 0, 1) * (top - 40)) : 0;
            return new RecommendationItem(s.Id, s.Title, s.Author, s.Genre, s.CoverImageUrl, s.Description,
                s.Chapters.Count, match, reason, r.BecauseOfId);
        }).ToList();

        return new RecommendationResult(personalized, vectors is not null, TopGenres(signals), items);
    }

    // Embedding similarity, nudged by genre/author. With short descriptions nomic-embed-text puts EVERY
    // manga between ~0.62 and ~0.77, so raw scores say "everything is similar". Instead the score is
    // measured against a's own neighbours: its closest manga = 1, an average one (or worse) = 0.
    private static double SmartSimilarity(SeriesSignal a, SeriesSignal b, Dictionary<int, float[]> vectors,
        Dictionary<int, (double Mean, double Max)> spread)
    {
        if (!vectors.TryGetValue(a.Id, out var va) || !vectors.TryGetValue(b.Id, out var vb))
            return Recommender.BasicSimilarity(a, b);
        if (!spread.TryGetValue(a.Id, out var range))
        {
            var others = vectors.Where(v => v.Key != a.Id).Select(v => Recommender.Cosine(va, v.Value)).ToList();
            range = spread[a.Id] = others.Count == 0 ? (0, 1) : (others.Average(), others.Max());
        }
        var meaning = Math.Clamp((Recommender.Cosine(va, vb) - range.Mean) / Math.Max(range.Max - range.Mean, 0.01), 0, 1);
        return Math.Min(1, 0.7 * meaning + 0.5 * Recommender.BasicSimilarity(a, b));
    }

    public CommunityTaste Community(int userId, List<MangaSeries> series) =>
        CommunityTaste.Build(reading.GetCommunityReads(), series.ToDictionary(s => s.Id, s => s.Chapters.Count), userId);

    private static List<string> TopGenres(List<SeriesSignal> signals) =>
        signals.Select(s => (s.Genre, Weight: Recommender.TasteWeight(s)))
            .Where(x => x.Weight > 0.5)
            .GroupBy(x => x.Genre)
            .OrderByDescending(g => g.Sum(x => x.Weight))
            .Take(3)
            .Select(g => g.Key)
            .ToList();

    // ---------- The AI's analysis of your reading taste ----------

    public async Task<TasteInsight> GetInsightAsync(int userId, CancellationToken ct = default)
    {
        var (series, signals) = LoadSignals(userId);
        var history = signals.Where(s => Recommender.TasteWeight(s) != 0).OrderByDescending(Recommender.TasteWeight).ToList();
        if (history.Count == 0)
            return new TasteInsight("Read a few chapters or add series to your shelves, and I'll learn what you like.", false);

        var recommendations = await GetRecommendationsAsync(userId, 3, ct);

        // Only ask the AI again when your history changed
        var fingerprint = string.Join(";", history.Select(s => $"{s.Id}:{s.ReadingStatus}:{s.IsFavorite}:{s.ReadChapters}")) +
                          "|" + string.Join(",", recommendations.Items.Select(i => i.Id));
        if (cache.Insights.TryGetValue(userId, out var cached) && cached.Fingerprint == fingerprint)
            return cached.Insight;

        var descriptions = series.ToDictionary(s => s.Id, s => s.Description);
        var historyText = string.Join("\n", history.Take(8).Select(s =>
            $"- {s.Title} ({s.Genre}): {Describe(s)}"));
        var picksText = string.Join("\n", recommendations.Items.Select(i =>
            $"- {i.Title} ({i.Genre}): {Shorten(descriptions[i.Id], 140)} [{i.Reason}]"));

        TasteInsight insight;
        try
        {
            var text = await ai.ChatAsync(
            [
                new ChatTurn("system",
                    "You are a friendly manga expert on a manga reading website. Look at the reader's history and write " +
                    "2-3 short sentences (max 60 words total), speaking directly to them as \"you\": what their taste says " +
                    "about them, then which ONE of the suggested titles to start with and why. Only mention titles from the " +
                    "lists. If a suggestion says other readers liked it, you may mention that. No lists, no headings, no emojis."),
                new ChatTurn("user", $"My reading history:\n{historyText}\n\nSuggested for me:\n{picksText}"),
            ], temperature: 0.5, maxTokens: 160, ct: ct);
            insight = new TasteInsight(text, true);
        }
        catch (AiUnavailableException)
        {
            // Without the AI: a simple sentence from the same data
            var genres = TopGenres(signals);
            var first = recommendations.Items.FirstOrDefault();
            var because = first?.BecauseOfId is { } becauseId ? series.FirstOrDefault(s => s.Id == becauseId)?.Title : null;
            insight = new TasteInsight(
                (genres.Count > 0 ? $"You read mostly {string.Join(" and ", genres)}." : "Your history is still small.") +
                (first is null ? "" : because is null ? $" Try {first.Title} next." : $" Start with {first.Title}, it's the closest match to {because}."),
                false);
            return insight;   // don't cache, so the AI is tried again next time
        }

        cache.Insights[userId] = (fingerprint, insight);
        return insight;
    }

    private static string Describe(SeriesSignal s)
    {
        var parts = new List<string>();
        if (s.IsFavorite) parts.Add("favorite");
        if (s.ReadingStatus is { } status) parts.Add(status.Replace('_', ' '));
        parts.Add($"read {s.ReadChapters}/{s.ChapterCount} chapters");
        return string.Join(", ", parts);
    }

    public static string Shorten(string text, int max) =>
        text.Length <= max ? text : text[..max].TrimEnd() + "…";

    // Called once when the API starts: loads both models into memory and embeds the catalog,
    // so the first visitor doesn't wait for it. Does nothing if the AI is offline.
    public async Task WarmUpAsync(CancellationToken ct = default)
    {
        var status = await ai.GetStatusAsync(ct);
        if (status.EmbedReady)
            await SeriesVectorsAsync(manga.GetAllSeries().Where(s => s.IsApproved).ToList(), ct);
        if (status.ChatReady)
        {
            try
            {
                await ai.ChatAsync([new ChatTurn("user", "Hi")], maxTokens: 1, ct: ct);
            }
            catch (AiUnavailableException)
            {
                // fine, it will load on the first real question instead
            }
        }
    }

    // ---------- Shared helpers (also used by the chat assistant) ----------

    // Every approved series + what this user did with each one
    public (List<MangaSeries> Series, List<SeriesSignal> Signals) LoadSignals(int userId)
    {
        var series = manga.GetAllSeries().Where(s => s.IsApproved).ToList();
        var entries = reading.GetEntries(userId).ToDictionary(e => e.MangaSeriesId);
        var progress = reading.GetAllProgress(userId);
        var popularity = reading.GetPopularityStats();
        var readIds = progress.Where(p => p.IsRead).Select(p => p.ChapterId).ToHashSet();
        var openedIds = progress.Select(p => p.ChapterId).ToHashSet();
        var lastRead = progress.GroupBy(p => p.ChapterId).ToDictionary(g => g.Key, g => g.Max(p => p.LastReadAt));

        var signals = series.Select(s =>
        {
            entries.TryGetValue(s.Id, out var entry);
            var (readers, favorites, reads) = popularity.GetValueOrDefault(s.Id);
            return new SeriesSignal(s.Id, s.Title, s.Author, s.Genre, readers * 3 + favorites * 2 + reads,
                entry?.ReadingStatus, entry?.IsFavorite ?? false,
                s.Chapters.Count(c => readIds.Contains(c.Id)), s.Chapters.Count,
                s.Chapters.Any(c => openedIds.Contains(c.Id)),
                s.Chapters.Where(c => lastRead.ContainsKey(c.Id)).Select(c => (DateTime?)lastRead[c.Id]).Max());
        }).ToList();
        return (series, signals);
    }

    public static string DocumentText(MangaSeries s) =>
        $"{s.Title}. A {s.Genre} manga by {s.Author}. {s.Description}";

    // Vectors for every series (cached; only new or edited series are sent to the AI). null = AI offline.
    public async Task<Dictionary<int, float[]>?> SeriesVectorsAsync(List<MangaSeries> series, CancellationToken ct)
    {
        var missing = series.Where(s => !cache.SeriesVectors.TryGetValue(s.Id, out var v) || v.Text != DocumentText(s)).ToList();
        if (missing.Count > 0)
        {
            try
            {
                // nomic-embed-text wants a "search_document:" prefix for the things being searched
                var vectors = await ai.EmbedAsync(missing.Select(s => "search_document: " + DocumentText(s)).ToList(), ct);
                for (var i = 0; i < missing.Count; i++)
                    cache.SeriesVectors[missing[i].Id] = (DocumentText(missing[i]), vectors[i]);
            }
            catch (AiUnavailableException)
            {
                return null;
            }
        }
        return series.ToDictionary(s => s.Id, s => cache.SeriesVectors[s.Id].Vector);
    }
}
