using Microsoft.EntityFrameworkCore;

namespace MangaOne.Core;

public class MangaOneDb : DbContext
{
    public DbSet<MangaSeries> Series => Set<MangaSeries>();
    public DbSet<Chapter> Chapters => Set<Chapter>();
    public DbSet<User> Users => Set<User>();
    public DbSet<LibraryEntry> LibraryEntries => Set<LibraryEntry>();
    public DbSet<ChapterProgress> Progress => Set<ChapterProgress>();
    public DbSet<Comment> Comments => Set<Comment>();
    public DbSet<UserAvatar> Avatars => Set<UserAvatar>();

    protected override void OnConfiguring(DbContextOptionsBuilder options)
        => options.UseSqlite($"Data Source={DatabasePath}");

    // The console and API run from different folders, so instead of a relative path we
    // walk up from the program's folder to the one containing MangaOne.slnx.
    // That way both programs always use the same mangaone.db in the project root.
    public static readonly string DatabasePath = FindDatabasePath();

    private static string FindDatabasePath()
    {
        // In Docker the database lives in a volume, e.g. MANGAONE_DB_PATH=/data/mangaone.db
        if (Environment.GetEnvironmentVariable("MANGAONE_DB_PATH") is { Length: > 0 } configured)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(configured))!);
            return configured;
        }

        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "MangaOne.slnx")))
            dir = dir.Parent;

        return Path.Combine(dir?.FullName ?? Directory.GetCurrentDirectory(), "mangaone.db");
    }

    // SQLite doesn't remember that a date is UTC. This marks every DateTime read from the
    // database as UTC, so the browser shows the right local time ("2 minutes ago").
    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    private class UtcDateTimeConverter()
        : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime, DateTime>(
            v => v.ToUniversalTime(),
            v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // ---------- MangaSeries ----------
        modelBuilder.Entity<MangaSeries>().ToTable("MangaSeries");
        modelBuilder.Entity<MangaSeries>().HasKey(s => s.Id);
        modelBuilder.Entity<MangaSeries>().Property(s => s.Title).IsRequired().HasMaxLength(200);
        modelBuilder.Entity<MangaSeries>().Property(s => s.Author).IsRequired().HasMaxLength(200);
        modelBuilder.Entity<MangaSeries>().Property(s => s.Genre).IsRequired().HasMaxLength(50);
        modelBuilder.Entity<MangaSeries>().Property(s => s.Description).IsRequired();
        modelBuilder.Entity<MangaSeries>().Property(s => s.Status).IsRequired();
        modelBuilder.Entity<MangaSeries>().Property(s => s.ApprovalStatus).IsRequired();
        modelBuilder.Entity<MangaSeries>().HasIndex(s => s.ApprovalStatus);
        // Who submitted it. If that account is deleted, the series stays (owner becomes null).
        modelBuilder.Entity<MangaSeries>()
            .HasOne<User>().WithMany().HasForeignKey(s => s.SubmittedById).OnDelete(DeleteBehavior.SetNull);

        // ---------- Chapters (1 series -> many chapters) ----------
        modelBuilder.Entity<Chapter>().ToTable("Chapters");
        modelBuilder.Entity<Chapter>().HasKey(c => c.Id);
        modelBuilder.Entity<Chapter>().Property(c => c.Title).IsRequired();
        modelBuilder.Entity<Chapter>()
            .PrimitiveCollection(c => c.PageUrls)   // List<string> saved as a JSON array
            .HasColumnName("PageUrlsJson")
            .IsRequired();

        modelBuilder.Entity<MangaSeries>()
            .HasMany(s => s.Chapters)
            .WithOne()
            .HasForeignKey(c => c.MangaSeriesId)
            .OnDelete(DeleteBehavior.Cascade);

        // The database also guarantees unique chapter numbers within a series
        modelBuilder.Entity<Chapter>()
            .HasIndex(c => new { c.MangaSeriesId, c.ChapterNumber })
            .IsUnique();

        // ---------- Users ----------
        modelBuilder.Entity<User>().ToTable("Users");
        modelBuilder.Entity<User>().HasKey(u => u.Id);
        modelBuilder.Entity<User>().Property(u => u.Username).IsRequired().HasMaxLength(50);
        modelBuilder.Entity<User>().Property(u => u.DisplayName).IsRequired().HasMaxLength(100);
        modelBuilder.Entity<User>().Property(u => u.PasswordHash).IsRequired();
        modelBuilder.Entity<User>().Property(u => u.Role).IsRequired();
        modelBuilder.Entity<User>().HasIndex(u => u.Username).IsUnique();
        modelBuilder.Entity<User>().Property(u => u.Bio).IsRequired().HasMaxLength(300);

        // ---------- UserAvatars (1 user -> 0 or 1 picture) ----------
        modelBuilder.Entity<UserAvatar>().ToTable("UserAvatars");
        modelBuilder.Entity<UserAvatar>().HasKey(a => a.UserId);
        modelBuilder.Entity<UserAvatar>().Property(a => a.ContentType).IsRequired();
        modelBuilder.Entity<UserAvatar>()
            .HasOne<User>().WithOne().HasForeignKey<UserAvatar>(a => a.UserId).OnDelete(DeleteBehavior.Cascade);

        // ---------- LibraryEntries (user <-> series) ----------
        modelBuilder.Entity<LibraryEntry>().ToTable("LibraryEntries");
        modelBuilder.Entity<LibraryEntry>().HasKey(e => e.Id);
        modelBuilder.Entity<LibraryEntry>()
            .HasOne<User>().WithMany().HasForeignKey(e => e.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<LibraryEntry>()
            .HasOne<MangaSeries>().WithMany().HasForeignKey(e => e.MangaSeriesId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<LibraryEntry>()
            .HasIndex(e => new { e.UserId, e.MangaSeriesId }).IsUnique();

        // ---------- ChapterProgress (user <-> chapter) ----------
        modelBuilder.Entity<ChapterProgress>().ToTable("ChapterProgress");
        modelBuilder.Entity<ChapterProgress>().HasKey(p => p.Id);
        modelBuilder.Entity<ChapterProgress>()
            .HasOne<User>().WithMany().HasForeignKey(p => p.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ChapterProgress>()
            .HasOne<Chapter>().WithMany().HasForeignKey(p => p.ChapterId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ChapterProgress>()
            .HasIndex(p => new { p.UserId, p.ChapterId }).IsUnique();

        // ---------- Comments (user -> series, optionally a chapter) ----------
        modelBuilder.Entity<Comment>().ToTable("Comments");
        modelBuilder.Entity<Comment>().HasKey(c => c.Id);
        modelBuilder.Entity<Comment>().Property(c => c.Body).IsRequired().HasMaxLength(Comment.MaxLength);
        modelBuilder.Entity<Comment>()
            .HasOne<User>().WithMany().HasForeignKey(c => c.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Comment>()
            .HasOne<MangaSeries>().WithMany().HasForeignKey(c => c.MangaSeriesId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Comment>()
            .HasOne<Chapter>().WithMany().HasForeignKey(c => c.ChapterId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Comment>().HasIndex(c => new { c.MangaSeriesId, c.ChapterId, c.CreatedAt });
    }
}
