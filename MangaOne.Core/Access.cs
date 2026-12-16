namespace MangaOne.Core;

// Who may see and change what. Used by every service so the rules live in one place.
public static class Access
{
    public static bool IsAdmin(string role) => role == Roles.Admin;

    // Admins manage everything; publishers only their own series.
    public static bool CanManage(MangaSeries series, int userId, string role)
        => role == Roles.Admin || (role == Roles.Publisher && series.SubmittedById == userId);

    // Everyone sees approved series. Pending/rejected ones only the owner and admins.
    public static bool CanView(MangaSeries series, int userId, string role)
        => series.IsApproved || CanManage(series, userId, role);

    public static void RequireManage(MangaSeries series, int userId, string role)
    {
        if (!CanManage(series, userId, role))
            throw new UnauthorizedAccessException("You can only change your own series.");
    }
}
