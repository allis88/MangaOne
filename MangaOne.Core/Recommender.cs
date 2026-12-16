namespace MangaOne.Core;

// ---------- The recommendation rules (pure logic, no database or AI, so it's easy to test) ----------

// One series as the recommender sees it, together with what THIS user has done with it.
public record SeriesSignal(
    int Id, string Title, string Author, string Genre, int Popularity,
    string? ReadingStatus, bool IsFavorite, int ReadChapters, int ChapterCount, bool Started,   // Started = opened any chapter
    DateTime? LastReadAt = null);   // when the user last opened a chapter of it

public record RankedSeries(int Id, double Score, int? BecauseOfId, string Reason);

public static class Recommender
{
    // How much a series tells us about the user's taste.
    //   favorite +3, completed +3, reading +2, on hold +1, plan to read +0.5, dropped -3,
    //   plus up to +2 for the share of chapters they actually read (opened but not finished anything = +0.75).
    //   Reading chapters without putting it on a shelf counts like "reading" (+1.5): you clearly started it.
    public static double TasteWeight(SeriesSignal s)
    {
        if (s.ReadingStatus == "dropped") return -3;

        var weight = s.ReadingStatus switch
        {
            "completed" => 3.0,
            "reading" => 2.0,
            "on_hold" => 1.0,
            "plan_to_read" => 0.5,
            null when s.Started => 1.5,
            _ => 0.0,
        };
        if (s.IsFavorite) weight += 3;
        if (s.ChapterCount > 0) weight += 2.0 * s.ReadChapters / s.ChapterCount;
        if (s.Started && s.ReadChapters == 0) weight += 0.75;
        return weight;
    }

    // Something worth recommending: not started yet, and not already on a shelf
    // (except "plan to read", that's exactly what a recommendation is for).
    public static bool IsCandidate(SeriesSignal s) =>
        !s.Started && s.ReadChapters == 0 && !s.IsFavorite && s.ReadingStatus is null or "plan_to_read";

    // Cheap similarity when the AI is offline: same genre counts most, same author a bit.
    public static double BasicSimilarity(SeriesSignal a, SeriesSignal b) =>
        (string.Equals(a.Genre, b.Genre, StringComparison.OrdinalIgnoreCase) ? 0.6 : 0) +
        (string.Equals(a.Author, b.Author, StringComparison.OrdinalIgnoreCase) ? 0.3 : 0);

    // What you read most recently says most about what you want next:
    // the latest series counts x2.5, the one before x1.5, then x1.2 (shelf-only series: x1).
    public static Dictionary<int, double> RecencyBoost(IEnumerable<SeriesSignal> liked) =>
        liked.Where(s => s.LastReadAt is not null)
            .OrderByDescending(s => s.LastReadAt)
            .Select((s, rank) => (s.Id, Boost: rank switch { 0 => 2.5, 1 => 1.5, 2 => 1.2, _ => 1.0 }))
            .ToDictionary(x => x.Id, x => x.Boost);

    // Ranks the candidates. similarity(a, b) returns 0..1 (a = a series you read, b = a candidate).
    //   score = how close it is to your best-matching series (60%) and to your taste overall (40%)
    //           - similarity to what you dropped + a small popularity bonus
    // Then the list is spread out, so not every pick is "because you liked" the same series.
    // With no history at all it falls back to "most popular".
    public static List<RankedSeries> Rank(IReadOnlyList<SeriesSignal> all, Func<SeriesSignal, SeriesSignal, double> similarity, int limit)
    {
        var likedSeries = all.Where(s => TasteWeight(s) > 0.5).ToList();
        var boost = RecencyBoost(likedSeries);
        var liked = likedSeries.Select(s => (Series: s, Weight: TasteWeight(s) * boost.GetValueOrDefault(s.Id, 1.0))).ToList();
        var disliked = all.Where(s => TasteWeight(s) < 0).ToList();
        var maxPopularity = Math.Max(1, all.Max(s => (int?)s.Popularity) ?? 1);
        var totalWeight = liked.Sum(x => x.Weight);
        var maxWeight = liked.Count == 0 ? 1 : liked.Max(x => x.Weight);

        var ranked = all.Where(IsCandidate).Select(candidate =>
        {
            var popularity = 0.15 * candidate.Popularity / maxPopularity;
            if (liked.Count == 0)
                return new RankedSeries(candidate.Id, popularity, null, "Popular with readers right now");

            // Which of your series is it closest to? That one becomes the "because you liked..." reason.
            var matches = liked.Select(x => (x.Series, x.Weight, Sim: similarity(x.Series, candidate))).ToList();
            var best = matches.MaxBy(m => m.Sim * m.Weight);
            var taste = 0.6 * best.Sim * best.Weight / maxWeight + 0.4 * matches.Sum(m => m.Sim * m.Weight) / totalWeight;
            var penalty = disliked.Count == 0 ? 0 : disliked.Max(d => similarity(d, candidate)) * 0.5;

            // Nothing in common with anything you read: don't pretend there's a link
            if (best.Sim <= 0.05)
                return new RankedSeries(candidate.Id, taste - penalty + popularity, null, "Something different to try");

            var reason = best.Series.Genre.Equals(candidate.Genre, StringComparison.OrdinalIgnoreCase)
                ? $"Because you liked {best.Series.Title} · {candidate.Genre}"
                : $"Because you liked {best.Series.Title}";
            return new RankedSeries(candidate.Id, taste - penalty + popularity, best.Series.Id, reason);
        }).ToList();

        var result = Diversify(ranked, limit);

        // The manga you read last always gets the first spot ("you just read X, try Y"), so a new
        // read shows up right away even if older favorites weigh more overall.
        var latest = likedSeries.Where(s => s.LastReadAt is not null).MaxBy(s => s.LastReadAt);
        if (latest is not null && result.Count > 1)
        {
            var next = ranked.Select(r => (Ranked: r, Sim: similarity(latest, all.First(s => s.Id == r.Id))))
                .Where(x => x.Sim > 0.3)
                .OrderByDescending(x => x.Sim).ThenByDescending(x => x.Ranked.Score)
                .Select(x => x.Ranked)
                .FirstOrDefault();
            if (next is not null && result[0].Id != next.Id)
            {
                result.RemoveAll(r => r.Id == next.Id);
                if (result.Count >= limit) result.RemoveAt(result.Count - 1);
                result.Insert(0, next with
                {
                    Score = Math.Max(next.Score, result.Max(r => r.Score)),
                    BecauseOfId = latest.Id,
                    Reason = $"Because you just read {latest.Title}",
                });
            }
        }
        return result;
    }

    // Picks the best one, then the next best with a small penalty for every earlier pick that has the
    // same "because you liked" reason, so each series you read gets its own suggestions.
    private static List<RankedSeries> Diversify(List<RankedSeries> ranked, int limit)
    {
        var left = ranked.OrderByDescending(r => r.Score).ThenBy(r => r.Id).ToList();
        var used = new Dictionary<int, int>();
        var result = new List<RankedSeries>();
        while (result.Count < limit && left.Count > 0)
        {
            var next = left
                .Select(r => r with { Score = r.Score * Math.Pow(0.75, r.BecauseOfId is { } b ? used.GetValueOrDefault(b) : 0) })
                .OrderByDescending(r => r.Score).ThenBy(r => r.Id)
                .First();
            left.RemoveAll(r => r.Id == next.Id);
            if (next.BecauseOfId is { } because) used[because] = used.GetValueOrDefault(because) + 1;
            result.Add(next);
        }
        return result;
    }

    public static double Cosine(float[] a, float[] b)
    {
        if (a.Length != b.Length || a.Length == 0) return 0;
        double dot = 0, na = 0, nb = 0;
        for (var i = 0; i < a.Length; i++)
        {
            dot += a[i] * b[i];
            na += a[i] * a[i];
            nb += b[i] * b[i];
        }
        return na == 0 || nb == 0 ? 0 : dot / (Math.Sqrt(na) * Math.Sqrt(nb));
    }
}
