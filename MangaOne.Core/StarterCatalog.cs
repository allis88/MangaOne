namespace MangaOne.Core;

// The series that are added when the database is created for the first time.
// Covers and info are real; chapter pages are PLACEHOLDER images (real manga pages are copyrighted).
// Publishers can replace them with pages they have the rights to.
public static class StarterCatalog
{
    private const string Cdn = "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/";

    private record Entry(string Title, string Author, string Genre, string Status, string Cover,
                         string Color, int Chapters, string Description);

    private static readonly Entry[] Series =
    {
        new("One Piece", "Eiichiro Oda", "Adventure", "ongoing", "bx30013-BeslEMqiPhlk.jpg", "b45309", 5,
            "Monkey D. Luffy sets sail with a crew of misfits to find the legendary treasure and become King of the Pirates."),
        new("Monster", "Naoki Urasawa", "Seinen", "completed", "bx30001-Knby7l1jevE7.jpg", "1e3a8a", 3,
            "A brilliant surgeon saves a young boy's life — and years later has to hunt down the killer that boy became."),
        new("Jujutsu Kaisen", "Gege Akutami", "Action", "completed", "bx101517-H3TdM3g5ZUe9.jpg", "312e81", 4,
            "Yuji Itadori swallows a cursed finger to save his friends and is pulled into the hidden world of jujutsu sorcerers."),
        new("Chainsaw Man", "Tatsuki Fujimoto", "Action", "ongoing", "bx105778-euxXZEIfDY2u.png", "9a3412", 4,
            "Broke and desperate, Denji merges with his chainsaw devil dog and becomes a devil hunter for a mysterious agency."),
        new("Vinland Saga", "Makoto Yukimura", "Adventure", "completed", "bx30642-0mjRDkf4THpo.jpg", "7f1d1d", 3,
            "A young Viking raised among the men who killed his father searches for revenge — and later for a land without war."),
        new("Berserk", "Kentaro Miura", "Dark Fantasy", "ongoing", "bx30002-Cul4OeN7bYtn.jpg", "1c1917", 3,
            "Guts, the Black Swordsman, fights demons and his own past in a brutal medieval world."),
        new("Vagabond", "Takehiko Inoue", "Seinen", "hiatus", "bx30656-9mW113O7rDnA.png", "44403c", 3,
            "The story of Miyamoto Musashi's journey from wild young brawler to legendary swordsman."),
        new("Attack on Titan", "Hajime Isayama", "Dark Fantasy", "completed", "bx53390-1RsuABC34P9D.jpg", "57534e", 5,
            "Humanity lives behind giant walls to hide from man-eating Titans — until the day the wall is broken."),
        new("Demon Slayer", "Koyoharu Gotouge", "Action", "completed", "bx87216-c9bSNVD10UuD.png", "065f46", 4,
            "After demons attack his family, Tanjiro becomes a demon slayer to turn his sister back into a human."),
        new("Naruto", "Masashi Kishimoto", "Action", "completed", "nx30011-9yUF1dXWgDOx.jpg", "c2410c", 5,
            "An outcast ninja with a fox spirit sealed inside him dreams of becoming the leader of his village."),
        new("Death Note", "Tsugumi Ohba", "Psychological", "completed", "bx30021-FE6kmrfpuKyb.jpg", "18181b", 3,
            "A student finds a notebook that kills anyone whose name is written in it, and a genius detective sets out to stop him."),
        new("Fullmetal Alchemist", "Hiromu Arakawa", "Fantasy", "completed", "bx30025-mpPVpCKFTowt.png", "991b1b", 4,
            "Two brothers pay a terrible price for breaking alchemy's greatest taboo and search for a way to get their bodies back."),
        new("Spy x Family", "Tatsuya Endo", "Comedy", "ongoing", "bx108556-NHjkz0BNJhLx.jpg", "be185d", 4,
            "A spy, an assassin and a telepath pretend to be a normal family — and none of them knows the others' secrets."),
        new("Hunter x Hunter", "Yoshihiro Togashi", "Adventure", "hiatus", "bx30026-uCvXMudMzmwI.jpg", "15803d", 4,
            "Young Gon sets out to become a Hunter and find the father who left him to chase adventure."),
        new("Tokyo Ghoul", "Sui Ishida", "Horror", "completed", "bx63327-glC9cDxYBja9.png", "450a0a", 3,
            "After a deadly encounter, a college student becomes half-ghoul and must survive between two worlds."),
        new("Solo Leveling", "Chugong", "Manhwa", "completed", "bx105398-b673Vt5ZSuz3.jpg", "1e1b4b", 5,
            "The weakest hunter in the world gets a mysterious second chance — and starts levelling up alone."),
        new("Frieren", "Kanehito Yamada", "Fantasy", "ongoing", "bx118586-CXKgWikBFQgS.jpg", "0f766e", 4,
            "After the hero's party defeats the Demon King, the elf mage Frieren sets out to understand the humans she outlived."),
        new("Blue Lock", "Muneyuki Kaneshiro", "Sports", "ongoing", "bx106130-yPNeuSu75ey1.jpg", "1d4ed8", 4,
            "Three hundred young strikers compete in a ruthless training program to become Japan's best forward."),
        new("Dandadan", "Yukinobu Tatsu", "Supernatural", "ongoing", "bx132029-prGF4gePdSKv.jpg", "6d28d9", 3,
            "A girl who believes in ghosts and a boy who believes in aliens discover that both are very real."),
    };

    // Generic placeholder chapter names (not the real chapter titles)
    private static readonly string[] ChapterNames =
        { "Prologue", "First Steps", "Crossroads", "Rising Storm", "Turning Point" };

    // ownerId = the admin account: the starter catalog belongs to the site. Seeded as approved.
    public static void Seed(MangaService service, int ownerId)
    {
        if (service.GetAllSeries().Count > 0) return;

        foreach (var s in Series)
        {
            // Roles.Admin here = "approve immediately"
            var series = service.CreateSeries(ownerId, Roles.Admin, s.Title, s.Author, s.Genre, s.Description,
                Cdn + s.Cover, s.Status);

            for (var number = 1; number <= s.Chapters; number++)
            {
                var pageCount = 6 + (number * 3 + s.Title.Length) % 5;   // 6–10 pages
                service.AddChapter(ownerId, Roles.Admin, series.Id, number, ChapterNames[(number - 1) % ChapterNames.Length],
                    PlaceholderPages(s.Title, s.Color, number, pageCount));
            }
        }
    }

    private static List<string> PlaceholderPages(string title, string color, int chapter, int pages)
        => Enumerable.Range(1, pages)
            .Select(page =>
                $"https://placehold.co/800x1200/{color}/ffffff/png?font=montserrat&text=" +
                Uri.EscapeDataString($"{title}\\nChapter {chapter}\\nPage {page}"))
            .ToList();
}
