using MangaOne.Core;

namespace MangaOne.Tests;

// The chat finds which manga the reader names, even with typos.
public class TitleMatcherTests
{
    private static readonly List<MangaSeries> Catalog =
        new[] { "One Piece", "Monster", "Jujutsu Kaisen", "Spy x Family", "Naruto", "Dandadan", "Frieren", "Attack on Titan" }
            .Select((t, i) => new MangaSeries(t, "Someone", "Action", "A story.") { Id = i + 1 })
            .ToList();

    private static List<string> Find(string message) => TitleMatcher.Find(Catalog, message).Select(s => s.Title).ToList();

    [Theory]
    [InlineData("what is one piece about?", "One Piece")]
    [InlineData("tell me about one peice", "One Piece")]
    [InlineData("is jujutsu kaizen good", "Jujutsu Kaisen")]
    [InlineData("i like spy family", "Spy x Family")]
    [InlineData("Dan Da Dan, worth it?", "Dandadan")]
    [InlineData("¿De qué trata Frieren?", "Frieren")]
    [InlineData("attack on titan spoilers pls", "Attack on Titan")]
    public void Finds_titles_with_typos(string message, string expected) =>
        Assert.Equal(expected, Assert.Single(Find(message)));

    [Theory]
    [InlineData("tell me about my puconopicu")]
    [InlineData("what is oyasumi punpun about")]
    [InlineData("recommend me something funny")]
    [InlineData("one more question about pieces")]
    public void Ignores_messages_without_a_catalog_title(string message) =>
        Assert.Empty(Find(message));
}
