using MangaOne.Core;

namespace MangaOne.Tests;

// The recommendation rules, tested without a database or AI.
public class RecommenderTests
{
    private static SeriesSignal Series(int id, string genre, string? status = null, bool favorite = false,
        int read = 0, int chapters = 5, bool started = false, int popularity = 0, string author = "Someone") =>
        new(id, $"Series {id}", author, genre, popularity, status, favorite, read, chapters, started || read > 0);

    [Fact]
    public void Favorite_and_completed_count_more_than_plan_to_read()
    {
        var loved = Recommender.TasteWeight(Series(1, "Action", "completed", favorite: true, read: 5));
        var planned = Recommender.TasteWeight(Series(2, "Action", "plan_to_read"));
        Assert.Equal(8, loved);       // completed 3 + favorite 3 + all chapters read 2
        Assert.Equal(0.5, planned);
    }

    [Fact]
    public void Reading_a_chapter_without_a_shelf_counts_as_taste()
    {
        // One chapter of five, never added to a shelf: still clearly something you picked
        Assert.True(Recommender.TasteWeight(Series(1, "Fantasy", read: 1)) > 0.5);
    }

    [Fact]
    public void Dropped_series_count_against_your_taste()
    {
        Assert.True(Recommender.TasteWeight(Series(1, "Horror", "dropped", read: 2)) < 0);
    }

    [Fact]
    public void Only_unstarted_series_are_recommended()
    {
        Assert.True(Recommender.IsCandidate(Series(1, "Action")));
        Assert.True(Recommender.IsCandidate(Series(2, "Action", "plan_to_read")));
        Assert.False(Recommender.IsCandidate(Series(3, "Action", started: true)));
        Assert.False(Recommender.IsCandidate(Series(4, "Action", "dropped")));
        Assert.False(Recommender.IsCandidate(Series(5, "Action", favorite: true)));
    }

    [Fact]
    public void Recommends_the_genre_you_read_most()
    {
        var all = new[]
        {
            Series(1, "Fantasy", "completed", favorite: true, read: 5),
            Series(2, "Sports", popularity: 50),   // very popular, but not your taste
            Series(3, "Fantasy"),
        };
        var ranked = Recommender.Rank(all, Recommender.BasicSimilarity, 5);

        Assert.Equal(3, ranked[0].Id);
        Assert.Equal(1, ranked[0].BecauseOfId);
        Assert.Contains("Series 1", ranked[0].Reason);
        Assert.DoesNotContain(ranked, r => r.Id == 1);   // never recommends what you already read
    }

    [Fact]
    public void Series_like_one_you_dropped_rank_lower()
    {
        var all = new[]
        {
            Series(1, "Action", "completed", read: 5),
            Series(2, "Horror", "dropped", read: 1),
            Series(3, "Horror"),
            Series(4, "Comedy"),
        };
        var ranked = Recommender.Rank(all, Recommender.BasicSimilarity, 5);
        Assert.True(ranked.First(r => r.Id == 3).Score < ranked.First(r => r.Id == 4).Score);
    }

    [Fact]
    public void No_fake_reason_when_nothing_is_similar()
    {
        var all = new[] { Series(1, "Action", "completed", read: 5, author: "A"), Series(2, "Romance", author: "B") };
        var ranked = Recommender.Rank(all, Recommender.BasicSimilarity, 5);
        Assert.Null(ranked[0].BecauseOfId);
        Assert.Equal("Something different to try", ranked[0].Reason);
    }

    [Fact]
    public void Without_history_it_falls_back_to_popular()
    {
        var all = new[] { Series(1, "Action", popularity: 5), Series(2, "Drama", popularity: 40) };
        var ranked = Recommender.Rank(all, Recommender.BasicSimilarity, 5);
        Assert.Equal(2, ranked[0].Id);
        Assert.Null(ranked[0].BecauseOfId);
    }

    [Fact]
    public void Cosine_similarity_of_vectors()
    {
        Assert.Equal(1, Recommender.Cosine([1, 2, 3], [2, 4, 6]), 6);
        Assert.Equal(0, Recommender.Cosine([1, 0], [0, 1]), 6);
        Assert.Equal(0, Recommender.Cosine([1, 2], [1, 2, 3]));   // different lengths
    }

    [Fact]
    public void Chat_cards_only_for_catalog_titles_the_answer_mentions()
    {
        var catalog = new List<MangaSeries>
        {
            new("Berserk", "Kentaro Miura", "Dark Fantasy", "A lone swordsman.", null),
            new("Frieren", "Kanehito Yamada", "Fantasy", "An elf mage.", null),
        };
        var plan = new ChatPlan([], catalog);

        var cards = plan.FindMentioned("Try Frieren first, then Berserk. (Not Berserker Armor.)");
        Assert.Equal(["Frieren", "Berserk"], cards.Select(c => c.Title));
        Assert.Empty(plan.FindMentioned("No match here, frieren in lowercase isn't a title."));
    }

    [Theory]
    [InlineData("vad betyder shounen?", "Swedish")]
    [InlineData("Kan du rekommendera nåt mörkt?", "Swedish")]
    [InlineData("¿Qué significa isekai?", "Spanish")]
    [InlineData("O que significa isekai?", "Portuguese")]
    [InlineData("Que veut dire isekai ?", "French")]
    [InlineData("Was bedeutet Isekai?", "German")]
    [InlineData("Isekai ne demek?", "Turkish")]
    [InlineData("isekaiってどういう意味？", "Japanese")]
    [InlineData("이세계가 뭐예요?", "Korean")]
    [InlineData("ما معنى إيسيكاي؟", "Arabic")]
    [InlineData("Что такое исекай?", "Russian")]
    [InlineData("What does isekai mean?", null)]                         // English -> no extra instruction
    [InlineData("Something dark with sword fights and revenge", null)]
    public void Detects_the_language_of_a_question(string text, string? language) =>
        Assert.Equal(language, LanguageDetector.Detect(text));

    [Fact]
    public void Chat_cards_skip_series_you_already_read()
    {
        var berserk = new MangaSeries("Berserk", "Kentaro Miura", "Dark Fantasy", "A lone swordsman.", null) { Id = 1 };
        var frieren = new MangaSeries("Frieren", "Kanehito Yamada", "Fantasy", "An elf mage.", null) { Id = 2 };
        var plan = new ChatPlan([], [berserk, frieren], alreadyRead: new HashSet<int> { 1 });

        var cards = plan.FindMentioned("Since you loved Berserk, try Frieren.");
        Assert.Equal(["Frieren"], cards.Select(c => c.Title));
    }

    // ---------- Recency and variety ----------

    // Series 1 and 2 are a pair, 3 and 4 are a pair; anything else has nothing in common.
    private static double Pairs(SeriesSignal a, SeriesSignal b) =>
        (a.Id, b.Id) is (1, 2) or (2, 1) or (3, 4) or (4, 3) ? 1 : 0;

    [Fact]
    public void The_manga_you_read_last_decides_the_top_pick()
    {
        var old = Series(1, "Action", "completed", read: 5) with { LastReadAt = new DateTime(2026, 11, 1) };
        var fresh = Series(3, "Action", "reading", read: 1) with { LastReadAt = new DateTime(2026, 12, 1) };
        var ranked = Recommender.Rank([old, Series(2, "Action"), fresh, Series(4, "Action")], Pairs, 2);
        Assert.Equal(4, ranked[0].Id);          // the partner of what you just started
        Assert.Equal(3, ranked[0].BecauseOfId);
    }

    [Fact]
    public void Picks_are_spread_over_the_series_you_liked()
    {
        // Series 1 has many close matches, series 2 just one: that one still makes the top 3
        static double Sim(SeriesSignal a, SeriesSignal b) => a.Id == 1 ? (b.Id <= 6 ? 0.9 : 0) : (b.Id == 7 ? 0.7 : 0);
        var all = new List<SeriesSignal> { Series(1, "Action", "completed", read: 5), Series(2, "Action", "completed", read: 5) };
        all.AddRange(Enumerable.Range(3, 5).Select(id => Series(id, "Action")));
        var ranked = Recommender.Rank(all, Sim, 3);
        Assert.Contains(ranked, r => r.Id == 7 && r.BecauseOfId == 2);
    }
}
