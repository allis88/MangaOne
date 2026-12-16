using Microsoft.EntityFrameworkCore;

namespace MangaOne.Core;

public class SqliteMangaRepository : IMangaRepository
{
    public List<MangaSeries> GetAllSeries()
    {
        using var db = new MangaOneDb();
        return db.Series.AsNoTracking()
            .Include(s => s.Chapters.OrderBy(c => c.ChapterNumber))
            .ToList();
    }

    public MangaSeries? GetSeries(int id)
    {
        using var db = new MangaOneDb();
        return db.Series.AsNoTracking()
            .Include(s => s.Chapters.OrderBy(c => c.ChapterNumber))
            .FirstOrDefault(s => s.Id == id);
    }

    public MangaSeries AddSeries(MangaSeries series)
    {
        using var db = new MangaOneDb();
        db.Series.Add(series);
        db.SaveChanges();
        return series;
    }

    public void UpdateSeries(MangaSeries series)
    {
        using var db = new MangaOneDb();
        db.Entry(series).State = EntityState.Modified; // only the series row, not its chapters
        db.SaveChanges();
    }

    public bool DeleteSeries(int id)
    {
        using var db = new MangaOneDb();
        var series = db.Series.Find(id);
        if (series is null) return false;
        db.Series.Remove(series); // chapters are removed by cascade delete
        db.SaveChanges();
        return true;
    }

    public Chapter? GetChapter(int id)
    {
        using var db = new MangaOneDb();
        return db.Chapters.AsNoTracking().FirstOrDefault(c => c.Id == id);
    }

    public Chapter AddChapter(Chapter chapter)
    {
        using var db = new MangaOneDb();
        db.Chapters.Add(chapter);
        db.SaveChanges();
        return chapter;
    }

    public void UpdateChapter(Chapter chapter)
    {
        using var db = new MangaOneDb();
        db.Entry(chapter).State = EntityState.Modified;
        db.SaveChanges();
    }

    public bool DeleteChapter(int id)
    {
        using var db = new MangaOneDb();
        var chapter = db.Chapters.Find(id);
        if (chapter is null) return false;
        db.Chapters.Remove(chapter);
        db.SaveChanges();
        return true;
    }
}
