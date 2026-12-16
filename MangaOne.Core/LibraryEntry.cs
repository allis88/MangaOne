namespace MangaOne.Core;

// One row per user + series: which shelf the series is on and if it's a favorite.
public class LibraryEntry
{
    public static readonly string[] ReadingStatuses =
        { "reading", "plan_to_read", "completed", "on_hold", "dropped" };

    public int Id { get; set; }
    public int UserId { get; private set; }
    public int MangaSeriesId { get; private set; }
    public string? ReadingStatus { get; private set; }   // null = not on a shelf
    public bool IsFavorite { get; private set; }

    public LibraryEntry(int userId, int mangaSeriesId)
    {
        UserId = userId;
        MangaSeriesId = mangaSeriesId;
    }

    public void SetReadingStatus(string? status)
    {
        if (status is not null && !ReadingStatuses.Contains(status))
            throw new ArgumentException("Reading status must be reading, plan_to_read, completed, on_hold or dropped.");
        ReadingStatus = status;
    }

    public void SetFavorite(bool isFavorite) => IsFavorite = isFavorite;
}
