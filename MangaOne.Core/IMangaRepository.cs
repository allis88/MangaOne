namespace MangaOne.Core;

// The manga catalog: series and their chapters (shared by everyone).
public interface IMangaRepository
{
    List<MangaSeries> GetAllSeries();          // includes chapters
    MangaSeries? GetSeries(int id);            // includes chapters
    MangaSeries AddSeries(MangaSeries series);
    void UpdateSeries(MangaSeries series);
    bool DeleteSeries(int id);

    Chapter? GetChapter(int id);
    Chapter AddChapter(Chapter chapter);
    void UpdateChapter(Chapter chapter);
    bool DeleteChapter(int id);
}

// Per-user reading data: shelves, favorites and chapter progress.
public interface IReadingRepository
{
    List<LibraryEntry> GetEntries(int userId);
    LibraryEntry? GetEntry(int userId, int seriesId);
    void SaveEntry(LibraryEntry entry);

    List<ChapterProgress> GetAllProgress(int userId);
    List<ChapterProgress> GetProgressForSeries(int userId, int seriesId);
    ChapterProgress? GetChapterProgress(int userId, int chapterId);
    void SaveProgress(ChapterProgress progress);
    void ResetProgress(int userId, int seriesId);
    void MarkAllRead(int userId, int seriesId);

    // Popularity per series, counted over ALL users: seriesId -> (readers, favorites, chapter reads)
    Dictionary<int, (int Readers, int Favorites, int Reads)> GetPopularityStats();

    // What every reader (admins excluded) did with every series they touched, for "readers like you".
    List<CommunityRead> GetCommunityReads();
}

public record CommunityRead(int UserId, int SeriesId, string? ReadingStatus, bool IsFavorite, int ReadChapters, bool Started);

public record CommentWithContext(Comment Comment, User Author, string SeriesTitle, int? ChapterNumber);

public interface ICommentRepository
{
    // Comments joined with their author, newest first
    List<(Comment Comment, User Author)> GetForSeries(int seriesId);    // series-level comments only
    List<(Comment Comment, User Author)> GetForChapter(int chapterId);
    List<CommentWithContext> GetRecent(int limit);                     // whole site, for admins
    Dictionary<int, int> CountBySeries();
    Dictionary<int, int> CountByUser();
    int Count();
    Comment? GetById(int id);
    Comment Add(Comment comment);
    bool Delete(int id);
}

public interface IUserRepository
{
    bool Any();
    List<User> GetAll();
    List<User> Search(string? text);
    User? GetById(int id);
    User? GetByUsername(string username);
    User Add(User user);
    void Update(User user);
    bool Delete(int id);

    UserAvatar? GetAvatar(int userId);
    void SaveAvatar(UserAvatar avatar);
    void DeleteAvatar(int userId);
}
