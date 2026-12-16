namespace MangaOne.Core;

// "Readers who liked X also liked Y": which series are liked by the SAME people, across all readers.
// Pure logic (no database or AI), so it's easy to test.
public class CommunityTaste
{
    // seriesId -> (userId -> how much that user liked it, only positive)
    private readonly Dictionary<int, Dictionary<int, double>> likedBy;
    private readonly Dictionary<int, double> length;

    private CommunityTaste(Dictionary<int, Dictionary<int, double>> likedBy)
    {
        this.likedBy = likedBy;
        length = likedBy.ToDictionary(kv => kv.Key, kv => Math.Sqrt(kv.Value.Values.Sum(w => w * w)));
    }

    // The current user is left out: we want what OTHER people's taste says.
    public static CommunityTaste Build(IEnumerable<CommunityRead> reads, IReadOnlyDictionary<int, int> chapterCounts, int excludeUserId)
    {
        var likedBy = new Dictionary<int, Dictionary<int, double>>();
        foreach (var r in reads)
        {
            if (r.UserId == excludeUserId) continue;
            var signal = new SeriesSignal(r.SeriesId, "", "", "", 0, r.ReadingStatus, r.IsFavorite, r.ReadChapters,
                chapterCounts.GetValueOrDefault(r.SeriesId), r.Started);
            var weight = Recommender.TasteWeight(signal);
            if (weight <= 0.5) continue;   // only real "liked it" signals
            if (!likedBy.TryGetValue(r.SeriesId, out var users)) likedBy[r.SeriesId] = users = new();
            users[r.UserId] = weight;
        }
        return new CommunityTaste(likedBy);
    }

    // How many other readers liked BOTH series.
    public int SharedReaders(int a, int b) =>
        likedBy.TryGetValue(a, out var ua) && likedBy.TryGetValue(b, out var ub) ? ua.Keys.Count(ub.ContainsKey) : 0;

    // 0..1: cosine between "who liked a" and "who liked b" (1 = exactly the same readers, equally much).
    public double Similarity(int a, int b)
    {
        if (!likedBy.TryGetValue(a, out var ua) || !likedBy.TryGetValue(b, out var ub)) return 0;
        var dot = ua.Where(kv => ub.ContainsKey(kv.Key)).Sum(kv => kv.Value * ub[kv.Key]);
        return dot == 0 ? 0 : dot / (length[a] * length[b]);
    }

    // Mixes a content score (description/genre) with what readers did. The more readers liked both,
    // the more their behaviour counts: 0 shared = content only, 1 = 23%, 4 = 47%, 12+ = about 60%, never above 70%.
    public double Blend(int a, int b, double content)
    {
        var shared = SharedReaders(a, b);
        if (shared == 0) return content;
        var share = 0.7 * shared / (shared + 2.0);
        return (1 - share) * content + share * Similarity(a, b);
    }
}
