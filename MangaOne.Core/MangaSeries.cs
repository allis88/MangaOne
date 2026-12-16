namespace MangaOne.Core;

public class MangaSeries
{
    public static readonly string[] AllowedStatuses = { "ongoing", "completed", "hiatus" };

    public int Id { get; set; }
    public string Title { get; private set; }
    public string Author { get; private set; }
    public string Genre { get; private set; }
    public string Description { get; private set; }
    public string? CoverImageUrl { get; private set; }
    public string Status { get; private set; } = "ongoing";
    public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;
    public List<Chapter> Chapters { get; private set; } = new();

    // ---------- Publishing / approval ----------
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";

    public string ApprovalStatus { get; private set; } = Approved;
    public int? SubmittedById { get; private set; }     // the publisher who owns it (null if their account was deleted)
    public string? ReviewNote { get; private set; }     // the admin's reason when rejected
    public DateTime? ReviewedAt { get; private set; }

    public bool IsApproved => ApprovalStatus == Approved;

    // Publishers' series wait for an admin. Admins' own series are approved right away.
    public void Submit(int userId, bool autoApprove)
    {
        SubmittedById = userId;
        ApprovalStatus = autoApprove ? Approved : Pending;
        ReviewNote = null;
        ReviewedAt = autoApprove ? DateTime.UtcNow : null;
    }

    public void Approve()
    {
        ApprovalStatus = Approved;
        ReviewNote = null;
        ReviewedAt = DateTime.UtcNow;
    }

    public void Reject(string reason)
    {
        ReviewNote = Guard.Required(reason, "Reason", min: 3, max: 500);
        ApprovalStatus = Rejected;
        ReviewedAt = DateTime.UtcNow;
    }

    // A publisher fixed a rejected series -> back in the queue
    public void Resubmit()
    {
        if (ApprovalStatus == Rejected) ApprovalStatus = Pending;
    }

    public MangaSeries(string title, string author, string genre, string description,
                       string? coverImageUrl = null, string status = "ongoing")
    {
        if (!AllowedStatuses.Contains(status))
            throw new ArgumentException("Status must be ongoing, completed or hiatus.");
        Status = status;
        Title = Guard.Required(title, "Title");
        Author = Guard.Required(author, "Author");
        Genre = Guard.Required(genre, "Genre", max: 50);
        Description = Guard.OptionalText(description, "Description");
        CoverImageUrl = Guard.OptionalUrl(coverImageUrl, "Cover image URL");
    }

    public void Update(string title, string author, string genre, string description,
                       string? coverImageUrl, string status)
    {
        // Validate everything first so a failed update doesn't change half the object.
        var newTitle = Guard.Required(title, "Title");
        var newAuthor = Guard.Required(author, "Author");
        var newGenre = Guard.Required(genre, "Genre", max: 50);
        var newDescription = Guard.OptionalText(description, "Description");
        var newCover = Guard.OptionalUrl(coverImageUrl, "Cover image URL");
        if (!AllowedStatuses.Contains(status))
            throw new ArgumentException("Status must be ongoing, completed or hiatus.");

        Title = newTitle;
        Author = newAuthor;
        Genre = newGenre;
        Description = newDescription;
        CoverImageUrl = newCover;
        Status = status;
    }
}
