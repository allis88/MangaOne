using Microsoft.EntityFrameworkCore;

namespace MangaOne.Core;

public class SqliteUserRepository : IUserRepository
{
    public bool Any()
    {
        using var db = new MangaOneDb();
        return db.Users.Any();
    }

    public List<User> GetAll()
    {
        using var db = new MangaOneDb();
        return db.Users.AsNoTracking().OrderBy(u => u.Role).ThenBy(u => u.Username).ToList();
    }

    // LIKE search on username and display name -> SQL: WHERE Username LIKE '%x%' OR DisplayName LIKE '%x%'
    public List<User> Search(string? text)
    {
        using var db = new MangaOneDb();
        var query = db.Users.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(text))
        {
            var pattern = $"%{text.Trim()}%";
            query = query.Where(u => EF.Functions.Like(u.Username, pattern) || EF.Functions.Like(u.DisplayName, pattern));
        }
        return query.OrderByDescending(u => u.CreatedAt).ToList();
    }

    public User? GetById(int id)
    {
        using var db = new MangaOneDb();
        return db.Users.AsNoTracking().FirstOrDefault(u => u.Id == id);
    }

    public User? GetByUsername(string username)
    {
        using var db = new MangaOneDb();
        var normalized = username.Trim().ToLowerInvariant();
        return db.Users.AsNoTracking().FirstOrDefault(u => u.Username == normalized);
    }

    public User Add(User user)
    {
        using var db = new MangaOneDb();
        db.Users.Add(user);
        db.SaveChanges();
        return user;
    }

    public void Update(User user)
    {
        using var db = new MangaOneDb();
        db.Users.Update(user);
        db.SaveChanges();
    }

    // Deleting a user also deletes their shelves, progress, comments and picture (cascade).
    // Series they published stay, with SubmittedById set to null.
    public bool Delete(int id)
    {
        using var db = new MangaOneDb();
        var user = db.Users.Find(id);
        if (user is null) return false;
        db.Users.Remove(user);
        db.SaveChanges();
        return true;
    }

    public UserAvatar? GetAvatar(int userId)
    {
        using var db = new MangaOneDb();
        return db.Avatars.AsNoTracking().FirstOrDefault(a => a.UserId == userId);
    }

    public void SaveAvatar(UserAvatar avatar)
    {
        using var db = new MangaOneDb();
        if (db.Avatars.Any(a => a.UserId == avatar.UserId)) db.Avatars.Update(avatar);
        else db.Avatars.Add(avatar);
        db.SaveChanges();
    }

    public void DeleteAvatar(int userId)
    {
        using var db = new MangaOneDb();
        db.Avatars.Where(a => a.UserId == userId).ExecuteDelete();
    }
}
