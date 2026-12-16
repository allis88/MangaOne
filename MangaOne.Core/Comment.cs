namespace MangaOne.Core;

// A comment on a series (ChapterId = null) or on one chapter.
public class Comment
{
    public const int MaxLength = 1000;

    public int Id { get; set; }
    public int UserId { get; private set; }
    public int MangaSeriesId { get; private set; }
    public int? ChapterId { get; private set; }
    public string Body { get; private set; }
    public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;

    public Comment(int userId, int mangaSeriesId, int? chapterId, string body)
    {
        UserId = userId;
        MangaSeriesId = mangaSeriesId;
        ChapterId = chapterId;
        if (string.IsNullOrWhiteSpace(body))
            throw new ArgumentException("Comment can't be empty.");
        Body = Guard.Required(body, "Comment", min: 1, max: MaxLength);
    }
}
