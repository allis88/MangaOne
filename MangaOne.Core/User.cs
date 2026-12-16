using System.Text.RegularExpressions;

namespace MangaOne.Core;

public static class Roles
{
    public const string Reader = "reader";
    public const string Publisher = "publisher";
    public const string Admin = "admin";

    public static readonly string[] All = { Reader, Publisher, Admin };
}

public class User
{
    public int Id { get; set; }
    public string Username { get; private set; }
    public string DisplayName { get; private set; }
    public string Bio { get; private set; } = "";
    public string PasswordHash { get; private set; }
    public string Role { get; private set; }
    public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;

    // Profile picture: the image itself is in the UserAvatars table. This number changes every
    // time a new picture is uploaded, so browsers don't keep showing the old one. null = no picture.
    public long? AvatarVersion { get; private set; }

    // Moderation
    public bool IsBanned { get; private set; }
    public string? BanReason { get; private set; }
    public DateTime? BannedAt { get; private set; }

    // Two-factor authentication (authenticator app)
    public string? TotpSecret { get; private set; }      // null = no 2FA set up
    public bool TwoFactorEnabled { get; private set; }   // true once the first code was confirmed
    public long LastTotpStep { get; private set; }       // stops the same code from being used twice

    public User(string username, string displayName, string passwordHash, string role)
    {
        if (!Roles.All.Contains(role))
            throw new ArgumentException("Role must be reader, publisher or admin.");

        var name = Guard.Required(username, "Username", min: 3, max: 30).ToLowerInvariant();
        if (!Regex.IsMatch(name, "^[a-z0-9_.-]+$"))
            throw new ArgumentException("Username can only contain letters, numbers, dots, dashes and underscores.");

        Username = name;
        DisplayName = Guard.Required(displayName, "Display name", max: 50);
        PasswordHash = passwordHash;
        Role = role;
    }

    // ---------- Profile ----------
    public void UpdateProfile(string displayName, string? bio)
    {
        var newName = Guard.Required(displayName, "Display name", max: 50);
        var newBio = Guard.OptionalText(bio, "Bio", max: 300);
        DisplayName = newName;
        Bio = newBio;
    }

    public void SetPasswordHash(string hash) => PasswordHash = hash;
    public void SetAvatarVersion(long? version) => AvatarVersion = version;

    // ---------- Admin ----------
    public void SetRole(string role)
    {
        if (!Roles.All.Contains(role))
            throw new ArgumentException("Role must be reader, publisher or admin.");
        Role = role;
    }

    public void Ban(string reason)
    {
        BanReason = Guard.Required(reason, "Ban reason", min: 3, max: 300);
        IsBanned = true;
        BannedAt = DateTime.UtcNow;
    }

    public void Unban()
    {
        IsBanned = false;
        BanReason = null;
        BannedAt = null;
    }

    // ---------- 2FA ----------
    public void StartTwoFactorSetup(string secret)
    {
        if (TwoFactorEnabled)
            throw new InvalidOperationException("Two-factor authentication is already enabled.");
        TotpSecret = secret;
    }

    public void ConfirmTwoFactor(long step)
    {
        TwoFactorEnabled = true;
        LastTotpStep = step;
    }

    public void MarkCodeUsed(long step) => LastTotpStep = step;
}

// The uploaded profile picture (kept out of Users so normal user lookups stay small)
public class UserAvatar
{
    public const int MaxBytes = 2 * 1024 * 1024;   // 2 MB

    public int UserId { get; set; }
    public string ContentType { get; set; } = "";
    public byte[] Data { get; set; } = Array.Empty<byte>();
}

// Checks the first bytes of a file to see what kind of image it really is (don't trust the file name).
public static class ImageValidator
{
    public static string? DetectContentType(byte[] data)
    {
        if (data.Length < 12) return null;
        if (data[0] == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47) return "image/png";
        if (data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF) return "image/jpeg";
        if (data[0] == 0x47 && data[1] == 0x49 && data[2] == 0x46 && data[3] == 0x38) return "image/gif";
        if (data[0] == 0x52 && data[1] == 0x49 && data[2] == 0x46 && data[3] == 0x46 &&
            data[8] == 0x57 && data[9] == 0x45 && data[10] == 0x42 && data[11] == 0x50) return "image/webp";
        return null;
    }
}
