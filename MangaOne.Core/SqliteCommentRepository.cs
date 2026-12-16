using Microsoft.EntityFrameworkCore;

namespace MangaOne.Core;

public class SqliteCommentRepository : ICommentRepository
{
    // LINQ join -> SQL:
    //   SELECT c.*, u.* FROM Comments c JOIN Users u ON u.Id = c.UserId
    //   WHERE c.MangaSeriesId = @id AND c.ChapterId IS NULL ORDER BY c.CreatedAt DESC
    public List<(Comment Comment, User Author)> GetForSeries(int seriesId)
    {
        using var db = new MangaOneDb();
        return (from c in db.Comments.AsNoTracking()
                join u in db.Users.AsNoTracking() on c.UserId equals u.Id
                where c.MangaSeriesId == seriesId && c.ChapterId == null
                orderby c.CreatedAt descending
                select new { c, u })
            .AsEnumerable()
            .Select(x => (x.c, x.u))
            .ToList();
    }

    public List<(Comment Comment, User Author)> GetForChapter(int chapterId)
    {
        using var db = new MangaOneDb();
        return (from c in db.Comments.AsNoTracking()
                join u in db.Users.AsNoTracking() on c.UserId equals u.Id
                where c.ChapterId == chapterId
                orderby c.CreatedAt descending
                select new { c, u })
            .AsEnumerable()
            .Select(x => (x.c, x.u))
            .ToList();
    }

    // Joins Comments + Users + MangaSeries, and LEFT JOIN Chapters (series comments have no chapter)
    public List<CommentWithContext> GetRecent(int limit)
    {
        using var db = new MangaOneDb();
        return (from c in db.Comments.AsNoTracking()
                join u in db.Users.AsNoTracking() on c.UserId equals u.Id
                join s in db.Series.AsNoTracking() on c.MangaSeriesId equals s.Id
                from ch in db.Chapters.AsNoTracking().Where(ch => ch.Id == c.ChapterId).DefaultIfEmpty()
                orderby c.CreatedAt descending
                select new { c, u, s.Title, Number = ch == null ? (int?)null : ch.ChapterNumber })
            .Take(limit)
            .AsEnumerable()
            .Select(x => new CommentWithContext(x.c, x.u, x.Title, x.Number))
            .ToList();
    }

    // SQL: SELECT MangaSeriesId, COUNT(*) FROM Comments GROUP BY MangaSeriesId
    public Dictionary<int, int> CountBySeries()
    {
        using var db = new MangaOneDb();
        return db.Comments.GroupBy(c => c.MangaSeriesId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionary(x => x.Key, x => x.Count);
    }

    public Dictionary<int, int> CountByUser()
    {
        using var db = new MangaOneDb();
        return db.Comments.GroupBy(c => c.UserId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionary(x => x.Key, x => x.Count);
    }

    public int Count()
    {
        using var db = new MangaOneDb();
        return db.Comments.Count();
    }

    public Comment? GetById(int id)
    {
        using var db = new MangaOneDb();
        return db.Comments.AsNoTracking().FirstOrDefault(c => c.Id == id);
    }

    public Comment Add(Comment comment)
    {
        using var db = new MangaOneDb();
        db.Comments.Add(comment);
        db.SaveChanges();
        return comment;
    }

    public bool Delete(int id)
    {
        using var db = new MangaOneDb();
        var comment = db.Comments.Find(id);
        if (comment is null) return false;
        db.Comments.Remove(comment);
        db.SaveChanges();
        return true;
    }
}
