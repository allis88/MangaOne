namespace MangaOne.Core;

public record CommentItem(
    int Id, int UserId, string Username, string DisplayName, string Role, string? AvatarUrl,
    string Body, DateTime CreatedAt, bool CanDelete);

public class CommentService
{
    private readonly ICommentRepository comments;
    private readonly IMangaRepository manga;

    public CommentService(ICommentRepository comments, IMangaRepository manga)
    {
        this.comments = comments;
        this.manga = manga;
    }

    // null = the series/chapter doesn't exist or isn't visible to you (-> 404)
    public List<CommentItem>? GetForSeries(int seriesId, int viewerId, string viewerRole)
        => Visible(seriesId, viewerId, viewerRole) is null
            ? null
            : comments.GetForSeries(seriesId).Select(x => ToItem(x.Comment, x.Author, viewerId, viewerRole)).ToList();

    public List<CommentItem>? GetForChapter(int chapterId, int viewerId, string viewerRole)
    {
        var chapter = manga.GetChapter(chapterId);
        if (chapter is null || Visible(chapter.MangaSeriesId, viewerId, viewerRole) is null) return null;
        return comments.GetForChapter(chapterId).Select(x => ToItem(x.Comment, x.Author, viewerId, viewerRole)).ToList();
    }

    public CommentItem? AddToSeries(int seriesId, User author, string? body)
    {
        if (Visible(seriesId, author.Id, author.Role) is null) return null;
        var comment = comments.Add(new Comment(author.Id, seriesId, null, body ?? ""));
        return ToItem(comment, author, author.Id, author.Role);
    }

    public CommentItem? AddToChapter(int chapterId, User author, string? body)
    {
        var chapter = manga.GetChapter(chapterId);
        if (chapter is null || Visible(chapter.MangaSeriesId, author.Id, author.Role) is null) return null;
        var comment = comments.Add(new Comment(author.Id, chapter.MangaSeriesId, chapterId, body ?? ""));
        return ToItem(comment, author, author.Id, author.Role);
    }

    public enum DeleteResult { Deleted, NotFound, Forbidden }

    // Rule: you can delete your own comments. Admins can delete any comment (moderation).
    public DeleteResult Delete(int commentId, int userId, string role)
    {
        var comment = comments.GetById(commentId);
        if (comment is null) return DeleteResult.NotFound;
        if (!CanDelete(comment.UserId, userId, role)) return DeleteResult.Forbidden;
        comments.Delete(commentId);
        return DeleteResult.Deleted;
    }

    private MangaSeries? Visible(int seriesId, int userId, string role)
    {
        var series = manga.GetSeries(seriesId);
        return series is not null && Access.CanView(series, userId, role) ? series : null;
    }

    private static bool CanDelete(int authorId, int userId, string role) => authorId == userId || role == Roles.Admin;

    private static CommentItem ToItem(Comment c, User author, int viewerId, string viewerRole) =>
        new(c.Id, author.Id, author.Username, author.DisplayName, author.Role, AuthService.AvatarUrl(author),
            c.Body, c.CreatedAt, CanDelete(c.UserId, viewerId, viewerRole));
}
