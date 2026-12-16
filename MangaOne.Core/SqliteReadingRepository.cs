using Microsoft.EntityFrameworkCore;

namespace MangaOne.Core;

public class SqliteReadingRepository : IReadingRepository
{
    public List<LibraryEntry> GetEntries(int userId)
    {
        using var db = new MangaOneDb();
        return db.LibraryEntries.AsNoTracking().Where(e => e.UserId == userId).ToList();
    }

    public LibraryEntry? GetEntry(int userId, int seriesId)
    {
        using var db = new MangaOneDb();
        return db.LibraryEntries.AsNoTracking()
            .FirstOrDefault(e => e.UserId == userId && e.MangaSeriesId == seriesId);
    }

    public void SaveEntry(LibraryEntry entry)
    {
        using var db = new MangaOneDb();
        if (entry.Id == 0) db.LibraryEntries.Add(entry);
        else db.LibraryEntries.Update(entry);
        db.SaveChanges();
    }

    public List<ChapterProgress> GetAllProgress(int userId)
    {
        using var db = new MangaOneDb();
        return db.Progress.AsNoTracking().Where(p => p.UserId == userId).ToList();
    }

    // LINQ join: progress rows for this user whose chapter belongs to the series
    public List<ChapterProgress> GetProgressForSeries(int userId, int seriesId)
    {
        using var db = new MangaOneDb();
        return (from p in db.Progress.AsNoTracking()
                join c in db.Chapters on p.ChapterId equals c.Id
                where p.UserId == userId && c.MangaSeriesId == seriesId
                select p).ToList();
    }

    public ChapterProgress? GetChapterProgress(int userId, int chapterId)
    {
        using var db = new MangaOneDb();
        return db.Progress.AsNoTracking()
            .FirstOrDefault(p => p.UserId == userId && p.ChapterId == chapterId);
    }

    public void SaveProgress(ChapterProgress progress)
    {
        using var db = new MangaOneDb();
        if (progress.Id == 0) db.Progress.Add(progress);
        else db.Progress.Update(progress);
        db.SaveChanges();
    }

    public void ResetProgress(int userId, int seriesId)
    {
        using var db = new MangaOneDb();
        db.Progress
            .Where(p => p.UserId == userId &&
                        db.Chapters.Any(c => c.Id == p.ChapterId && c.MangaSeriesId == seriesId))
            .ExecuteDelete();
    }

    public void MarkAllRead(int userId, int seriesId)
    {
        using var db = new MangaOneDb();
        var chapterIds = db.Chapters
            .Where(c => c.MangaSeriesId == seriesId)
            .Select(c => c.Id)
            .ToList();

        var existing = db.Progress
            .Where(p => p.UserId == userId && chapterIds.Contains(p.ChapterId))
            .ToDictionary(p => p.ChapterId);

        foreach (var chapterId in chapterIds)
        {
            if (!existing.TryGetValue(chapterId, out var progress))
            {
                progress = new ChapterProgress(userId, chapterId);
                db.Progress.Add(progress);
            }
            progress.SetRead(true);
        }

        db.SaveChanges();
    }

    // LINQ GroupBy -> SQL GROUP BY. Equivalent SQL:
    //   SELECT MangaSeriesId, COUNT(*) FROM LibraryEntries WHERE ReadingStatus IS NOT NULL GROUP BY MangaSeriesId;
    //   SELECT c.MangaSeriesId, COUNT(*) FROM ChapterProgress p JOIN Chapters c ON c.Id = p.ChapterId
    //   WHERE p.IsRead = 1 GROUP BY c.MangaSeriesId;
    public List<CommunityRead> GetCommunityReads()
    {
        using var db = new MangaOneDb();
        // Admins open everything while testing/managing, which would say nothing about taste
        var readers = db.Users.Where(u => u.Role != Roles.Admin).Select(u => u.Id).ToHashSet();

        var entries = db.LibraryEntries.AsNoTracking()
            .Select(e => new { e.UserId, e.MangaSeriesId, e.ReadingStatus, e.IsFavorite })
            .ToList()
            .Where(e => readers.Contains(e.UserId))
            .ToDictionary(e => (e.UserId, e.MangaSeriesId));

        var progress = (from p in db.Progress
                        join c in db.Chapters on p.ChapterId equals c.Id
                        group p by new { p.UserId, c.MangaSeriesId } into g
                        select new { g.Key.UserId, g.Key.MangaSeriesId, Read = g.Count(p => p.IsRead) })
            .ToList()
            .Where(p => readers.Contains(p.UserId))
            .ToDictionary(p => (p.UserId, p.MangaSeriesId));

        return entries.Keys.Union(progress.Keys).Select(key =>
        {
            entries.TryGetValue(key, out var entry);
            progress.TryGetValue(key, out var read);
            return new CommunityRead(key.UserId, key.MangaSeriesId, entry?.ReadingStatus, entry?.IsFavorite ?? false,
                read?.Read ?? 0, read is not null);
        }).ToList();
    }

    public Dictionary<int, (int Readers, int Favorites, int Reads)> GetPopularityStats()
    {
        using var db = new MangaOneDb();

        var readers = db.LibraryEntries
            .Where(e => e.ReadingStatus != null)
            .GroupBy(e => e.MangaSeriesId)
            .Select(g => new { SeriesId = g.Key, Count = g.Count() })
            .ToDictionary(x => x.SeriesId, x => x.Count);

        var favorites = db.LibraryEntries
            .Where(e => e.IsFavorite)
            .GroupBy(e => e.MangaSeriesId)
            .Select(g => new { SeriesId = g.Key, Count = g.Count() })
            .ToDictionary(x => x.SeriesId, x => x.Count);

        var reads = (from p in db.Progress
                     join c in db.Chapters on p.ChapterId equals c.Id
                     where p.IsRead
                     group p by c.MangaSeriesId into g
                     select new { SeriesId = g.Key, Count = g.Count() })
            .ToDictionary(x => x.SeriesId, x => x.Count);

        return readers.Keys.Union(favorites.Keys).Union(reads.Keys).ToDictionary(
            id => id,
            id => (readers.GetValueOrDefault(id), favorites.GetValueOrDefault(id), reads.GetValueOrDefault(id)));
    }
}
