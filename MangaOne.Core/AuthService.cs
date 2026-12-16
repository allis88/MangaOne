namespace MangaOne.Core;

public record UserInfo(
    int Id, string Username, string DisplayName, string Role, bool TwoFactorEnabled,
    string Bio, string? AvatarUrl, DateTime CreatedAt);

public class AuthService
{
    private readonly IUserRepository users;

    public AuthService(IUserRepository users)
    {
        this.users = users;
    }

    // ---------- Sign up ----------

    // New accounts are always readers. They must finish 2FA setup before they can log in.
    public User Register(string? username, string? displayName, string? password)
    {
        ValidatePassword(password);
        if (!string.IsNullOrWhiteSpace(username) && users.GetByUsername(username) is not null)
            throw new ArgumentException("That username is already taken.");

        var user = new User(username ?? "", displayName ?? "", PasswordHasher.Hash(password!), Roles.Reader);
        user.StartTwoFactorSetup(Totp.GenerateSecret());
        return users.Add(user);
    }

    public static void ValidatePassword(string? password)
    {
        if (string.IsNullOrEmpty(password) || password.Length < 8)
            throw new ArgumentException("Password must be at least 8 characters.");
        if (password.Length > 128)
            throw new ArgumentException("Password can be at most 128 characters.");
        if (!password.Any(char.IsLetter) || !password.Any(char.IsDigit))
            throw new ArgumentException("Password must contain both letters and numbers.");
    }

    // ---------- Log in ----------

    // Step 1: username + password. Returns the user if they match, otherwise null.
    public User? CheckPassword(string? username, string? password)
    {
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(password))
            return null;

        var user = users.GetByUsername(username);
        return user is not null && PasswordHasher.Verify(password, user.PasswordHash) ? user : null;
    }

    // Step 2: the 6-digit code from the authenticator app.
    // When confirming setup, a correct code also turns 2FA on.
    public bool VerifyCode(User user, string? code, bool confirmingSetup)
    {
        if (user.TotpSecret is null) return false;
        if (confirmingSetup == user.TwoFactorEnabled) return false;   // wrong flow for this account

        var step = Totp.Verify(user.TotpSecret, code, DateTimeOffset.UtcNow, user.LastTotpStep);
        if (step is null) return false;

        if (confirmingSetup) user.ConfirmTwoFactor(step.Value);
        else user.MarkCodeUsed(step.Value);
        users.Update(user);
        return true;
    }

    public static bool NeedsTwoFactorSetup(User user) => user.TotpSecret is not null && !user.TwoFactorEnabled;

    // ---------- Your own profile ----------

    public User? UpdateProfile(int userId, string? displayName, string? bio)
    {
        var user = users.GetById(userId);
        if (user is null) return null;
        user.UpdateProfile(displayName ?? "", bio);
        users.Update(user);
        return user;
    }

    public User? ChangePassword(int userId, string? currentPassword, string? newPassword)
    {
        var user = users.GetById(userId);
        if (user is null) return null;
        if (string.IsNullOrEmpty(currentPassword) || !PasswordHasher.Verify(currentPassword, user.PasswordHash))
            throw new ArgumentException("Your current password is wrong.");
        ValidatePassword(newPassword);
        if (currentPassword == newPassword)
            throw new ArgumentException("The new password must be different from the old one.");

        user.SetPasswordHash(PasswordHasher.Hash(newPassword!));
        users.Update(user);
        return user;
    }

    // Rule: max 2 MB, and the file must really be a PNG, JPEG, GIF or WebP image (checked by its bytes).
    public User? SetAvatar(int userId, byte[] data)
    {
        var user = users.GetById(userId);
        if (user is null) return null;
        if (data.Length == 0) throw new ArgumentException("Choose an image to upload.");
        if (data.Length > UserAvatar.MaxBytes) throw new ArgumentException("The picture can be at most 2 MB.");
        var contentType = ImageValidator.DetectContentType(data)
            ?? throw new ArgumentException("Only PNG, JPG, GIF or WebP images are allowed.");

        users.SaveAvatar(new UserAvatar { UserId = userId, ContentType = contentType, Data = data });
        user.SetAvatarVersion(DateTime.UtcNow.Ticks);
        users.Update(user);
        return user;
    }

    public User? RemoveAvatar(int userId)
    {
        var user = users.GetById(userId);
        if (user is null) return null;
        users.DeleteAvatar(userId);
        user.SetAvatarVersion(null);
        users.Update(user);
        return user;
    }

    public UserAvatar? GetAvatar(int userId) => users.GetAvatar(userId);

    // ---------- Other ----------

    public User? GetById(int id) => users.GetById(id);

    public static string? AvatarUrl(User user)
        => user.AvatarVersion is { } v ? $"/api/users/{user.Id}/avatar?v={v}" : null;

    public static UserInfo ToInfo(User user) =>
        new(user.Id, user.Username, user.DisplayName, user.Role, user.TwoFactorEnabled,
            user.Bio, AvatarUrl(user), user.CreatedAt);

    // Creates one demo account per role the first time the app starts (no 2FA, for easy testing).
    public void SeedDemoUsers()
    {
        if (users.Any()) return;

        users.Add(new User("reader", "Alex Kim", PasswordHasher.Hash("reader123"), Roles.Reader));
        users.Add(new User("publisher", "Pat Lee", PasswordHasher.Hash("publisher123"), Roles.Publisher));
        users.Add(new User("admin", "Sam Admin", PasswordHasher.Hash("admin123"), Roles.Admin));
    }
}
