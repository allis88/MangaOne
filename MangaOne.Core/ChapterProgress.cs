namespace MangaOne.Core;

// One row per user + chapter: has this user read it, and which page they stopped on.
public class ChapterProgress
{
    public int Id { get; set; }
    public int UserId { get; private set; }
    public int ChapterId { get; private set; }
    public bool IsRead { get; private set; }
    public int LastReadPage { get; private set; } = 1;
    public DateTime LastReadAt { get; private set; } = DateTime.UtcNow;   // used for "Continue reading"

    public ChapterProgress(int userId, int chapterId)
    {
        UserId = userId;
        ChapterId = chapterId;
    }

    public void SetRead(bool isRead)
    {
        IsRead = isRead;
        LastReadAt = DateTime.UtcNow;
    }

    public void SetPage(int page, int pageCount)
    {
        if (page < 1 || page > pageCount)
            throw new ArgumentException($"Page must be between 1 and {pageCount}.");
        LastReadPage = page;
        LastReadAt = DateTime.UtcNow;
    }
}
