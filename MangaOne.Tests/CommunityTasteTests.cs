using MangaOne.Core;

namespace MangaOne.Tests;

// "Readers who liked X also liked Y", tested without a database.
public class CommunityTasteTests
{
    private static readonly Dictionary<int, int> Chapters = Enumerable.Range(1, 9).ToDictionary(id => id, _ => 5);

    private static CommunityRead Liked(int user, int series) => new(user, series, "completed", false, 5, true);

    [Fact]
    public void Series_liked_by_the_same_readers_are_similar()
    {
        // Users 2, 3 and 4 all liked series 1 and 2; nobody who liked 1 touched 3
        var reads = new[] { Liked(2, 1), Liked(2, 2), Liked(3, 1), Liked(3, 2), Liked(4, 1), Liked(4, 2), Liked(5, 3) };
        var community = CommunityTaste.Build(reads, Chapters, excludeUserId: 1);

        Assert.Equal(3, community.SharedReaders(1, 2));
        Assert.Equal(1, community.Similarity(1, 2), 3);
        Assert.Equal(0, community.Similarity(1, 3));
    }

    [Fact]
    public void Without_shared_readers_the_content_score_is_kept()
    {
        var community = CommunityTaste.Build([Liked(2, 1), Liked(3, 2)], Chapters, excludeUserId: 1);
        Assert.Equal(0.42, community.Blend(1, 2, 0.42));
    }

    [Fact]
    public void Shared_readers_count_more_the_more_there_are()
    {
        var few = CommunityTaste.Build([Liked(2, 1), Liked(2, 2)], Chapters, 1);
        var many = CommunityTaste.Build(Enumerable.Range(2, 12).SelectMany(u => new[] { Liked(u, 1), Liked(u, 2) }), Chapters, 1);
        // Description says "not similar" (0), readers say "same audience": more readers = stronger pull
        Assert.True(many.Blend(1, 2, 0) > few.Blend(1, 2, 0));
        Assert.True(many.Blend(1, 2, 0) <= 0.7);
    }

    [Fact]
    public void Your_own_history_and_dropped_series_are_ignored()
    {
        var reads = new[]
        {
            Liked(1, 1), Liked(1, 2),                                        // you: left out
            Liked(2, 1), new CommunityRead(2, 3, "dropped", false, 1, true), // dropped is not "liked"
        };
        var community = CommunityTaste.Build(reads, Chapters, excludeUserId: 1);
        Assert.Equal(0, community.SharedReaders(1, 2));
        Assert.Equal(0, community.SharedReaders(1, 3));
    }
}
