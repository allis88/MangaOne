namespace MangaOne.Core;

// ---------- Shapes returned to the API/frontend ----------

public record LibraryItem(
    int Id, string Title, string Author, string Genre, string? CoverImageUrl, string Status,
    int ChapterCount, int ReadChapters, int ReadPercent,
    string? ReadingStatus, bool IsFavorite, int? ContinueChapterId,
    int Popularity, DateTime CreatedAt);

public record PopularItem(
    int Rank, int Id, string Title, string Author, string Genre, string? CoverImageUrl,
    int Readers, int Favorites, int Popularity);

public record ContinueItem(
    int SeriesId, string SeriesTitle, string Genre, string? CoverImageUrl,
    int ChapterId, int ChapterNumber, string ChapterTitle, int Page, int PageCount, int ReadPercent);

public record ChapterItem(int Id, int ChapterNumber, string Title, int PageCount, bool IsRead, int LastReadPage);

public record NextChapter(int Id, int ChapterNumber, string Title, int LastReadPage);

public record SeriesDetail(
    int Id, string Title, string Author, string Genre, string Description, string? CoverImageUrl, string Status,
    int ChapterCount, int ReadChapters, int ReadPercent,
    string? ReadingStatus, bool IsFavorite, NextChapter? ContinueReading, List<ChapterItem> Chapters,
    string ApprovalStatus, string? ReviewNote, bool CanManage);

public record ReadingProgress(
    int SeriesId, int TotalChapters, int ReadChapters, int ReadPercent,
    NextChapter? ContinueReading, bool AllRead);

public record HistoryItem(
    int ChapterId, int ChapterNumber, string ChapterTitle, int SeriesId, string SeriesTitle, string Genre,
    string? CoverImageUrl, int Page, int PageCount, bool IsRead, DateTime LastReadAt);

public record LibraryState(int SeriesId, string? ReadingStatus, bool IsFavorite);

public record ChapterView(
    int Id, int MangaSeriesId, string SeriesTitle, int ChapterNumber, string Title,
    List<string> PageUrls, bool IsRead, int LastReadPage,
    int? PreviousChapterId, int? NextChapterId);

// Everything a logged-in reader does: library, progress, shelves, favorites.
public class ReadingService
{
    private readonly IMangaRepository manga;
    private readonly IReadingRepository reading;

    public ReadingService(IMangaRepository manga, IReadingRepository reading)
    {
        this.manga = manga;
        this.reading = reading;
    }

    // ---------- Library ----------

    public List<LibraryItem> GetLibrary(int userId, string? readingStatus = null,
                                        string? search = null, bool favoritesOnly = false)
    {
        var entries = reading.GetEntries(userId).ToDictionary(e => e.MangaSeriesId);
        var readIds = ReadChapterIds(reading.GetAllProgress(userId));
        var popularity = reading.GetPopularityStats();

        var series = manga.GetAllSeries().Where(s => s.IsApproved);   // readers only see approved series
        if (!string.IsNullOrWhiteSpace(search))
            series = series.Where(s =>
                s.Title.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                s.Author.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                s.Genre.Contains(search, StringComparison.OrdinalIgnoreCase));

        var items = series.Select(s =>
        {
            entries.TryGetValue(s.Id, out var entry);
            var chapters = s.Chapters.OrderBy(c => c.ChapterNumber).ToList();
            var read = chapters.Count(c => readIds.Contains(c.Id));
            var continueId = chapters.FirstOrDefault(c => !readIds.Contains(c.Id))?.Id
                             ?? chapters.FirstOrDefault()?.Id;   // all read -> "Read again" from chapter 1

            return new LibraryItem(s.Id, s.Title, s.Author, s.Genre, s.CoverImageUrl, s.Status,
                chapters.Count, read, ReadPercent(read, chapters.Count),
                entry?.ReadingStatus, entry?.IsFavorite ?? false, continueId,
                Score(popularity, s.Id), s.CreatedAt);
        });

        if (!string.IsNullOrWhiteSpace(readingStatus))
            items = items.Where(i => i.ReadingStatus == readingStatus);
        if (favoritesOnly)
            items = items.Where(i => i.IsFavorite);

        return items.OrderBy(i => i.Title).ToList();
    }

    // ---------- Popular ----------

    // Ranked by what all readers do: each reader on a shelf = 3 points, each favorite = 2, each chapter read = 1.
    // Ties: newest series first.
    public List<PopularItem> GetPopular(int limit = 12)
    {
        var stats = reading.GetPopularityStats();
        return manga.GetAllSeries()
            .Where(s => s.IsApproved)
            .OrderByDescending(s => Score(stats, s.Id))
            .ThenByDescending(s => s.CreatedAt)
            .Take(Math.Clamp(limit, 1, 50))
            .Select((s, index) =>
            {
                var (readers, favorites, _) = stats.GetValueOrDefault(s.Id);
                return new PopularItem(index + 1, s.Id, s.Title, s.Author, s.Genre, s.CoverImageUrl,
                    readers, favorites, Score(stats, s.Id));
            })
            .ToList();
    }

    private static int Score(Dictionary<int, (int Readers, int Favorites, int Reads)> stats, int seriesId)
    {
        var (readers, favorites, reads) = stats.GetValueOrDefault(seriesId);
        return readers * 3 + favorites * 2 + reads;
    }

    // ---------- Continue reading ----------

    // The chapter the user touched most recently. If they finished it, the next unread chapter in that series.
    public ContinueItem? GetContinueReading(int userId)
    {
        foreach (var progress in reading.GetAllProgress(userId).OrderByDescending(p => p.LastReadAt))
        {
            var chapter = manga.GetChapter(progress.ChapterId);
            if (chapter is null) continue;

            var detail = GetSeries(userId, Roles.Reader, chapter.MangaSeriesId);   // approved series only
            if (detail is null) continue;
            var target = progress.IsRead
                ? detail.Chapters.FirstOrDefault(c => !c.IsRead)
                : detail.Chapters.FirstOrDefault(c => c.Id == chapter.Id);
            if (target is null) continue;   // whole series finished -> look at the next most recent

            return new ContinueItem(detail.Id, detail.Title, detail.Genre, detail.CoverImageUrl,
                target.Id, target.ChapterNumber, target.Title, target.LastReadPage, target.PageCount, detail.ReadPercent);
        }
        return null;
    }

    // ---------- Reading history ----------

    // Every chapter you opened, newest first (one row per chapter, with where you stopped)
    public List<HistoryItem> GetHistory(int userId, int limit = 100)
    {
        var series = manga.GetAllSeries().Where(s => s.IsApproved).ToList();
        var chapters = series
            .SelectMany(s => s.Chapters.Select(c => (Series: s, Chapter: c)))
            .ToDictionary(x => x.Chapter.Id);

        return reading.GetAllProgress(userId)
            .Where(p => chapters.ContainsKey(p.ChapterId))
            .OrderByDescending(p => p.LastReadAt)
            .Take(Math.Clamp(limit, 1, 500))
            .Select(p =>
            {
                var (s, c) = chapters[p.ChapterId];
                return new HistoryItem(c.Id, c.ChapterNumber, c.Title, s.Id, s.Title, s.Genre, s.CoverImageUrl,
                    p.LastReadPage, c.PageUrls.Count, p.IsRead, p.LastReadAt);
            })
            .ToList();
    }

    // null = doesn't exist, or it's pending/rejected and you're not its publisher or an admin (-> 404)
    public SeriesDetail? GetSeries(int userId, string role, int seriesId)
    {
        var series = manga.GetSeries(seriesId);
        if (series is null || !Access.CanView(series, userId, role)) return null;

        var entry = reading.GetEntry(userId, seriesId);
        var progress = reading.GetProgressForSeries(userId, seriesId).ToDictionary(p => p.ChapterId);

        var chapters = series.Chapters
            .OrderBy(c => c.ChapterNumber)
            .Select(c =>
            {
                progress.TryGetValue(c.Id, out var p);
                return new ChapterItem(c.Id, c.ChapterNumber, c.Title, c.PageUrls.Count,
                    p?.IsRead ?? false, p?.LastReadPage ?? 1);
            })
            .ToList();

        var read = chapters.Count(c => c.IsRead);
        return new SeriesDetail(series.Id, series.Title, series.Author, series.Genre, series.Description,
            series.CoverImageUrl, series.Status, chapters.Count, read, ReadPercent(read, chapters.Count),
            entry?.ReadingStatus, entry?.IsFavorite ?? false, FindNext(chapters), chapters,
            series.ApprovalStatus, series.ReviewNote, Access.CanManage(series, userId, role));
    }

    // "Continue reading" = lowest chapter number that the user hasn't read
    public ReadingProgress? GetProgress(int userId, string role, int seriesId)
    {
        var detail = GetSeries(userId, role, seriesId);
        if (detail is null) return null;

        var next = FindNext(detail.Chapters);
        return new ReadingProgress(seriesId, detail.ChapterCount, detail.ReadChapters, detail.ReadPercent,
            next, AllRead: detail.ChapterCount > 0 && next is null);
    }

    // Shelf + favorite. Rules: "plan_to_read" resets progress, "completed" marks every chapter as read.
    public LibraryState? SetLibraryState(int userId, string role, int seriesId, string? readingStatus, bool isFavorite)
    {
        if (VisibleSeries(userId, role, seriesId) is null) return null;

        var entry = reading.GetEntry(userId, seriesId) ?? new LibraryEntry(userId, seriesId);
        entry.SetReadingStatus(string.IsNullOrWhiteSpace(readingStatus) ? null : readingStatus);
        entry.SetFavorite(isFavorite);
        reading.SaveEntry(entry);

        if (entry.ReadingStatus == "plan_to_read") reading.ResetProgress(userId, seriesId);
        if (entry.ReadingStatus == "completed") reading.MarkAllRead(userId, seriesId);

        return new LibraryState(seriesId, entry.ReadingStatus, entry.IsFavorite);
    }

    // ---------- Reader ----------

    public ChapterView? GetChapter(int userId, string role, int chapterId)
    {
        var chapter = manga.GetChapter(chapterId);
        if (chapter is null) return null;

        var series = VisibleSeries(userId, role, chapter.MangaSeriesId);
        if (series is null) return null;
        var ordered = series.Chapters.OrderBy(c => c.ChapterNumber).ToList();
        var index = ordered.FindIndex(c => c.Id == chapterId);
        var progress = reading.GetChapterProgress(userId, chapterId);

        return new ChapterView(
            chapter.Id, series.Id, series.Title, chapter.ChapterNumber, chapter.Title, chapter.PageUrls,
            progress?.IsRead ?? false, progress?.LastReadPage ?? 1,
            index > 0 ? ordered[index - 1].Id : null,
            index < ordered.Count - 1 ? ordered[index + 1].Id : null);
    }

    public ChapterItem? SetRead(int userId, string role, int chapterId, bool isRead)
    {
        var chapter = manga.GetChapter(chapterId);
        if (chapter is null || VisibleSeries(userId, role, chapter.MangaSeriesId) is null) return null;

        var progress = reading.GetChapterProgress(userId, chapterId) ?? new ChapterProgress(userId, chapterId);
        progress.SetRead(isRead);
        reading.SaveProgress(progress);
        UpdateShelfAfterReading(userId, chapter.MangaSeriesId);

        return new ChapterItem(chapter.Id, chapter.ChapterNumber, chapter.Title, chapter.PageUrls.Count,
            progress.IsRead, progress.LastReadPage);
    }

    public ChapterItem? SavePage(int userId, string role, int chapterId, int page)
    {
        var chapter = manga.GetChapter(chapterId);
        if (chapter is null || VisibleSeries(userId, role, chapter.MangaSeriesId) is null) return null;

        var progress = reading.GetChapterProgress(userId, chapterId) ?? new ChapterProgress(userId, chapterId);
        progress.SetPage(page, chapter.PageUrls.Count);
        reading.SaveProgress(progress);

        // Opening a chapter puts the series on the "reading" shelf if it isn't on one yet
        var entry = reading.GetEntry(userId, chapter.MangaSeriesId) ?? new LibraryEntry(userId, chapter.MangaSeriesId);
        if (entry.ReadingStatus is null or "plan_to_read")
        {
            entry.SetReadingStatus("reading");
            reading.SaveEntry(entry);
        }

        return new ChapterItem(chapter.Id, chapter.ChapterNumber, chapter.Title, chapter.PageUrls.Count,
            progress.IsRead, progress.LastReadPage);
    }

    private MangaSeries? VisibleSeries(int userId, string role, int seriesId)
    {
        var series = manga.GetSeries(seriesId);
        return series is not null && Access.CanView(series, userId, role) ? series : null;
    }

    // ---------- Calculations ----------

    // Read percent = read chapters / total chapters * 100 (0 % when there are no chapters)
    public static int ReadPercent(int read, int total)
        => total == 0 ? 0 : (int)Math.Round(read * 100.0 / total);

    private static NextChapter? FindNext(List<ChapterItem> chapters)
        => chapters
            .Where(c => !c.IsRead)
            .OrderBy(c => c.ChapterNumber)
            .Select(c => new NextChapter(c.Id, c.ChapterNumber, c.Title, c.LastReadPage))
            .FirstOrDefault();

    private static HashSet<int> ReadChapterIds(IEnumerable<ChapterProgress> progress)
        => progress.Where(p => p.IsRead).Select(p => p.ChapterId).ToHashSet();

    // Keeps the shelf in sync: everything read -> completed, something read -> reading
    private void UpdateShelfAfterReading(int userId, int seriesId)
    {
        var series = manga.GetSeries(seriesId)!;
        var readIds = ReadChapterIds(reading.GetProgressForSeries(userId, seriesId));
        var entry = reading.GetEntry(userId, seriesId) ?? new LibraryEntry(userId, seriesId);

        var allRead = series.Chapters.Count > 0 && series.Chapters.All(c => readIds.Contains(c.Id));
        if (allRead)
            entry.SetReadingStatus("completed");
        else if (readIds.Count > 0 && entry.ReadingStatus is null or "plan_to_read" or "completed")
            entry.SetReadingStatus("reading");
        else
            return;

        reading.SaveEntry(entry);
    }
}
