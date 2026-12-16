namespace MangaOne.Core;

// ---------- Shapes for the publisher and admin dashboards ----------

public record SeriesAdminItem(
    int Id, string Title, string Author, string Genre, string Description, string? CoverImageUrl, string Status,
    string ApprovalStatus, string? ReviewNote, DateTime CreatedAt, DateTime? ReviewedAt,
    int? SubmittedById, string? SubmittedBy, int ChapterCount, int Readers, int Favorites, int Comments);

public record AdminUserItem(
    int Id, string Username, string DisplayName, string Role, string? AvatarUrl, string Bio,
    bool IsBanned, string? BanReason, DateTime? BannedAt, bool TwoFactorEnabled, DateTime CreatedAt,
    int SeriesCount, int CommentCount);

public record AdminCommentItem(
    int Id, string Body, DateTime CreatedAt, int UserId, string Username, string DisplayName, string? AvatarUrl,
    int SeriesId, string SeriesTitle, int? ChapterId, int? ChapterNumber);

public record PlatformOverview(
    int Users, int Readers, int Publishers, int Admins, int Banned,
    int Series, int PendingSeries, int RejectedSeries, int Chapters, int Comments);

public record PublisherOverview(int Series, int Approved, int Pending, int Rejected, int Chapters, int Readers, int Favorites, int Comments);

public class ManagementService
{
    private readonly IMangaRepository manga;
    private readonly IUserRepository users;
    private readonly ICommentRepository comments;
    private readonly IReadingRepository reading;

    public ManagementService(IMangaRepository manga, IUserRepository users, ICommentRepository comments, IReadingRepository reading)
    {
        this.manga = manga;
        this.users = users;
        this.comments = comments;
        this.reading = reading;
    }

    // ---------- Series lists (admin: all, publisher: their own) ----------

    public List<SeriesAdminItem> GetSeries(string? approvalStatus = null, int? ownerId = null)
    {
        var stats = reading.GetPopularityStats();
        var commentCounts = comments.CountBySeries();
        var names = users.GetAll().ToDictionary(u => u.Id, u => u.DisplayName);

        return manga.GetAllSeries()
            .Where(s => approvalStatus is null || s.ApprovalStatus == approvalStatus)
            .Where(s => ownerId is null || s.SubmittedById == ownerId)
            .OrderBy(s => s.ApprovalStatus == MangaSeries.Pending ? 0 : s.ApprovalStatus == MangaSeries.Rejected ? 1 : 2)
            .ThenByDescending(s => s.CreatedAt)
            .Select(s =>
            {
                var (readers, favorites, _) = stats.GetValueOrDefault(s.Id);
                return new SeriesAdminItem(s.Id, s.Title, s.Author, s.Genre, s.Description, s.CoverImageUrl, s.Status,
                    s.ApprovalStatus, s.ReviewNote, s.CreatedAt, s.ReviewedAt,
                    s.SubmittedById, s.SubmittedById is { } id ? names.GetValueOrDefault(id) : null,
                    s.Chapters.Count, readers, favorites, commentCounts.GetValueOrDefault(s.Id));
            })
            .ToList();
    }

    public PublisherOverview GetPublisherOverview(int publisherId)
    {
        var mine = GetSeries(ownerId: publisherId);
        return new PublisherOverview(mine.Count,
            mine.Count(s => s.ApprovalStatus == MangaSeries.Approved),
            mine.Count(s => s.ApprovalStatus == MangaSeries.Pending),
            mine.Count(s => s.ApprovalStatus == MangaSeries.Rejected),
            mine.Sum(s => s.ChapterCount), mine.Sum(s => s.Readers), mine.Sum(s => s.Favorites), mine.Sum(s => s.Comments));
    }

    // ---------- Approvals (admin) ----------

    public MangaSeries? Approve(int seriesId)
    {
        var series = manga.GetSeries(seriesId);
        if (series is null) return null;
        series.Approve();
        manga.UpdateSeries(series);
        return series;
    }

    public MangaSeries? Reject(int seriesId, string? reason)
    {
        var series = manga.GetSeries(seriesId);
        if (series is null) return null;
        series.Reject(reason ?? "");
        manga.UpdateSeries(series);
        return series;
    }

    // ---------- Users (admin) ----------

    public List<AdminUserItem> GetUsers(string? search)
    {
        var seriesCounts = manga.GetAllSeries()
            .Where(s => s.SubmittedById != null)
            .GroupBy(s => s.SubmittedById!.Value)
            .ToDictionary(g => g.Key, g => g.Count());
        var commentCounts = comments.CountByUser();

        return users.Search(search)
            .Select(u => new AdminUserItem(u.Id, u.Username, u.DisplayName, u.Role, AuthService.AvatarUrl(u), u.Bio,
                u.IsBanned, u.BanReason, u.BannedAt, u.TwoFactorEnabled, u.CreatedAt,
                seriesCounts.GetValueOrDefault(u.Id), commentCounts.GetValueOrDefault(u.Id)))
            .ToList();
    }

    // Safety rule for all of these: an admin can't use them on their own account
    // (so there is always at least one admin left who can undo mistakes).
    private User Target(int adminId, int userId)
    {
        if (adminId == userId)
            throw new ArgumentException("You can't do that to your own account.");
        return users.GetById(userId) ?? throw new KeyNotFoundException("User not found.");
    }

    public User SetRole(int adminId, int userId, string? role)
    {
        var user = Target(adminId, userId);
        user.SetRole(role ?? "");
        users.Update(user);
        return user;
    }

    public User Ban(int adminId, int userId, string? reason)
    {
        var user = Target(adminId, userId);
        user.Ban(reason ?? "");
        users.Update(user);
        return user;
    }

    public User Unban(int adminId, int userId)
    {
        var user = Target(adminId, userId);
        user.Unban();
        users.Update(user);
        return user;
    }

    public void DeleteUser(int adminId, int userId)
    {
        Target(adminId, userId);
        users.Delete(userId);
    }

    // ---------- Comments + overview (admin) ----------

    public List<AdminCommentItem> GetRecentComments(int limit = 100)
        => comments.GetRecent(Math.Clamp(limit, 1, 500))
            .Select(x => new AdminCommentItem(x.Comment.Id, x.Comment.Body, x.Comment.CreatedAt,
                x.Author.Id, x.Author.Username, x.Author.DisplayName, AuthService.AvatarUrl(x.Author),
                x.Comment.MangaSeriesId, x.SeriesTitle, x.Comment.ChapterId, x.ChapterNumber))
            .ToList();

    public PlatformOverview GetOverview()
    {
        var all = users.GetAll();
        var series = manga.GetAllSeries();
        return new PlatformOverview(
            all.Count,
            all.Count(u => u.Role == Roles.Reader),
            all.Count(u => u.Role == Roles.Publisher),
            all.Count(u => u.Role == Roles.Admin),
            all.Count(u => u.IsBanned),
            series.Count,
            series.Count(s => s.ApprovalStatus == MangaSeries.Pending),
            series.Count(s => s.ApprovalStatus == MangaSeries.Rejected),
            series.Sum(s => s.Chapters.Count),
            comments.Count());
    }
}
