namespace MangaOne.Core;

public class Chapter
{
    public int Id { get; set; }
    public int MangaSeriesId { get; private set; }
    public int ChapterNumber { get; private set; }
    public string Title { get; private set; } = "";
    public List<string> PageUrls { get; private set; } = new();   // stored as JSON in the PageUrlsJson column

    private Chapter() { } // used by EF Core when loading rows from the database

    public Chapter(int mangaSeriesId, int chapterNumber, string title, IEnumerable<string>? pageUrls)
    {
        MangaSeriesId = mangaSeriesId;
        Update(chapterNumber, title, pageUrls);
    }

    public void Update(int chapterNumber, string title, IEnumerable<string>? pageUrls)
    {
        if (chapterNumber < 1)
            throw new ArgumentException("Chapter number must be 1 or higher.");
        var newTitle = Guard.Required(title, "Chapter title", min: 1);
        var newPages = Guard.PageUrls(pageUrls);

        ChapterNumber = chapterNumber;
        Title = newTitle;
        PageUrls = newPages;
    }
}
