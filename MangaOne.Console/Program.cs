using MangaOne.Core;
using Microsoft.EntityFrameworkCore;

// Console check: reads what's stored in SQLite (no test data is added here).
using (var db = new MangaOneDb())
{
    db.Database.EnsureCreated();
}
var service = new MangaService(new SqliteMangaRepository());

Console.WriteLine("--- Catalog ---");
var allSeries = service.GetAllSeries();
if (allSeries.Count == 0)
    Console.WriteLine("(empty - add series and chapters via the API or as publisher in the app)");

foreach (var s in allSeries)
{
    Console.WriteLine(
        $"{s.Id}: {s.Title} by {s.Author} | {s.Genre} | {s.Chapters.Count} chapters | " +
        service.GetStatusLabel(s.Status));
}

// LINQ that EF Core translates into SQL
Console.WriteLine();
Console.WriteLine("--- LINQ to SQL: chapters and readers per series ---");
using (var db = new MangaOneDb())
{
    var query = db.Series
        .AsNoTracking()
        .OrderBy(s => s.Title)
        .Select(s => new
        {
            s.Title,
            Chapters = s.Chapters.Count,
            Readers = db.LibraryEntries.Count(e => e.MangaSeriesId == s.Id && e.ReadingStatus == "reading")
        });

    Console.WriteLine(query.ToQueryString());
    Console.WriteLine();
    foreach (var row in query.ToList())
        Console.WriteLine($"{row.Title}: {row.Chapters} chapters, {row.Readers} currently reading");
}
