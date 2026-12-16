namespace MangaOne.Core;

// Catalog management: creating and changing series and chapters.
// actorId/actorRole = who is doing it. Publishers may only touch their own series; admins anything.
public class MangaService
{
    private readonly IMangaRepository repository;
    private readonly Dictionary<string, string> statusLabels = new()
    {
        ["ongoing"] = "Ongoing",
        ["completed"] = "Completed",
        ["hiatus"] = "On hiatus"
    };

    public MangaService(IMangaRepository repository)
    {
        this.repository = repository;
    }

    public List<MangaSeries> GetAllSeries()
        => repository.GetAllSeries().OrderBy(s => s.Title).ToList();

    // Publisher -> "pending" (waits for an admin). Admin -> approved right away.
    public MangaSeries CreateSeries(int actorId, string actorRole, string title, string author, string genre,
                                    string description, string? coverImageUrl = null, string status = "ongoing")
    {
        var series = new MangaSeries(title, author, genre, description, coverImageUrl, status);
        series.Submit(actorId, autoApprove: Access.IsAdmin(actorRole));
        return repository.AddSeries(series);
    }

    public MangaSeries? UpdateSeries(int actorId, string actorRole, int id, string title, string author, string genre,
                                     string description, string? coverImageUrl, string status)
    {
        var series = repository.GetSeries(id);
        if (series is null) return null;
        Access.RequireManage(series, actorId, actorRole);

        series.Update(title, author, genre, description, coverImageUrl, status);
        if (!Access.IsAdmin(actorRole)) series.Resubmit();   // fixing a rejected series sends it back for review
        repository.UpdateSeries(series);
        return series;
    }

    public bool DeleteSeries(int actorId, string actorRole, int id)
    {
        var series = repository.GetSeries(id);
        if (series is null) return false;
        Access.RequireManage(series, actorId, actorRole);
        return repository.DeleteSeries(id);
    }

    public Chapter? AddChapter(int actorId, string actorRole, int seriesId, int chapterNumber, string title,
                               IEnumerable<string>? pageUrls)
    {
        var series = repository.GetSeries(seriesId);
        if (series is null) return null;
        Access.RequireManage(series, actorId, actorRole);

        // Rule: two chapters in the same series can't have the same number
        if (series.Chapters.Any(c => c.ChapterNumber == chapterNumber))
            throw new ArgumentException($"Chapter {chapterNumber} already exists in this series.");

        // Rule: at least one valid page link (checked inside Chapter / Guard.PageUrls)
        return repository.AddChapter(new Chapter(seriesId, chapterNumber, title, pageUrls));
    }

    public Chapter? UpdateChapter(int actorId, string actorRole, int id, int chapterNumber, string title,
                                  IEnumerable<string>? pageUrls)
    {
        var chapter = repository.GetChapter(id);
        if (chapter is null) return null;

        var series = repository.GetSeries(chapter.MangaSeriesId)!;
        Access.RequireManage(series, actorId, actorRole);
        if (series.Chapters.Any(c => c.ChapterNumber == chapterNumber && c.Id != id))
            throw new ArgumentException($"Chapter {chapterNumber} already exists in this series.");

        chapter.Update(chapterNumber, title, pageUrls);
        repository.UpdateChapter(chapter);
        return chapter;
    }

    public bool DeleteChapter(int actorId, string actorRole, int id)
    {
        var chapter = repository.GetChapter(id);
        if (chapter is null) return false;
        Access.RequireManage(repository.GetSeries(chapter.MangaSeriesId)!, actorId, actorRole);
        return repository.DeleteChapter(id);
    }

    public string GetStatusLabel(string status)
        => statusLabels.TryGetValue(status, out var label) ? label : status;
}
