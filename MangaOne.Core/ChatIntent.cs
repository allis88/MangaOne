using System.Text.RegularExpressions;

namespace MangaOne.Core;

// Spots kinds of questions a small AI model gets wrong when it only has general rules,
// so the assistant can add ONE clear instruction for that question instead.
public static class ChatIntent
{
    private const RegexOptions Options = RegexOptions.IgnoreCase | RegexOptions.Compiled;

    // ---------- Plot events: deaths, endings, twists (English + Swedish) ----------
    private static readonly Regex PlotEvent = new(
        @"\b(dies|died|die|dying|dead|death of|killed|kills|survives?|alive|ending|ends?|finale|twist|betray\w*|" +
        @"dör|dött|döda[rs]?|slutet|slutar|överlever)\b", Options);

    // "Death Note" is a title, and "is it ending soon / is it finished" is about status, not the plot
    public static bool AsksAboutPlotEvent(string message) =>
        PlotEvent.IsMatch(Regex.Replace(message, @"death\s*note|\bend(ing)?\s+soon\b", "", RegexOptions.IgnoreCase));

    // ---------- "Who is X?" ----------
    private static readonly Regex WhoIs = new(
        @"^\s*(?:(?:who|whos|who's|vem)\s+(?:is|are|was|är|var)?|how (?:strong|old|tall|powerful) is)\s*(?<name>[^?!.]{2,40})[?!.\s]*$", Options);

    // The name the reader asks about, or null. "Who is the author / main character of X" is not about a named character.
    public static string? AskedCharacter(string message)
    {
        var match = WhoIs.Match(message);
        if (!match.Success) return null;
        var name = match.Groups["name"].Value.Trim();
        if (Regex.IsMatch(name, @"^(the|a|an|your|my|this|that|it|he|she|they|you|i|den|det)\b|\b(author|wrote|writer|creator|main|best|strongest)\b", RegexOptions.IgnoreCase))
            return null;
        return name;
    }

    // Is the name written in one of the descriptions we have? Then the AI really knows something about them.
    public static bool IsKnownCharacter(string name, IEnumerable<MangaSeries> catalog)
    {
        var parts = Regex.Split(name, @"[\s\-]+").Where(p => p.Length >= 3).ToList();
        return parts.Count > 0 && catalog.Any(s => parts.Any(p =>
            Regex.IsMatch(s.Description, $@"\b{Regex.Escape(p)}\b", RegexOptions.IgnoreCase)));
    }

    // ---------- A manga the site doesn't have ----------
    private static readonly Regex AsksForTitle = new(
        @"(?:do you (?:guys )?have|have you got|is there|can i read|where can i read|do you got|har ni|finns)\s+(?<title>[^?!.,]{2,40})" +
        @"|(?:what(?:'s| is)|tell me about|is)\s+(?<title>[^?!.,]{2,40}?)\s+(?:about|good|worth it|worth reading|on here|on (?:the|this) site|on mangareader)\b" +
        @"|(?:vad handlar)\s+(?<title>[^?!.,]{2,40}?)\s+om",
        Options);

    // Words that mean the reader asks about a kind of manga or a term, not a specific title
    private static readonly HashSet<string> NotTitles = new(StringComparer.OrdinalIgnoreCase)
    {
        "manga", "mangas", "manhwa", "manhua", "webtoon", "comic", "comics", "anime", "series", "story", "stories", "book", "books",
        "something", "anything", "any", "some", "more", "other", "another", "this", "that", "it", "one", "a", "an", "the",
        "good", "new", "short", "long", "finished", "completed", "ongoing", "popular", "best", "free", "chapter", "chapters",
        "isekai", "shounen", "shonen", "seinen", "shoujo", "shojo", "josei", "tsundere", "yandere", "kuudere", "dandere",
        "senpai", "kouhai", "harem", "mecha", "ecchi", "yaoi", "yuri", "romance", "romcom", "comedy", "action", "horror",
        "fantasy", "sports", "sport", "drama", "mystery", "thriller", "psychological", "supernatural", "adventure",
        "slice", "life", "school", "magic", "ninja", "pirate", "pirates", "vampire", "vampires", "zombie", "zombies",
        "way", "download", "app", "option", "feature", "button", "page", "library", "account", "profile", "mode", "dark",
        "funny", "sad", "scary", "light", "like", "with", "where", "about", "for", "to", "me", "you", "here", "there",
        "on", "my", "phone", "mobile", "tablet", "ipad", "computer", "pc", "laptop", "offline", "online", "browser", "them",
        "now", "today", "free", "here", "in", "at", "nsfw", "hentai", "smut", "doujinshi", "mangaka", "otaku", "waifu", "volume", "volumes", "rating", "ratings",
    };

    // The title the reader names if it is NOT one of ours, or null.
    public static string? UnknownTitle(string message, IEnumerable<MangaSeries> catalog)
    {
        var match = AsksForTitle.Match(message);
        if (!match.Success) return null;
        var title = match.Groups["title"].Value.Trim().TrimEnd(':', ';');
        var words = Regex.Split(title, @"[^\p{L}\p{N}:]+").Where(w => w.Length > 0).ToList();
        if (words.Count == 0 || words.Count > 6 || words.Any(NotTitles.Contains)) return null;
        if (TitleMatcher.Find(catalog, title).Count > 0) return null;
        return title;
    }

    // ---------- Recommendation requests ----------
    private static readonly Regex Recommend = new(
        @"\b(recommend\w*|suggest\w*|any (good )?\w*\s*manga|looking for|give me|i want|want to read|what should i read|" +
        @"where should i start|something|anything|manga (where|with|like|about)|similar|tips|rekommendera|tipsa|förslag)\b", Options);

    public static bool AsksForRecommendation(string message) => Recommend.IsMatch(message);

    // ---------- Genres we might not have ----------
    private static readonly (string Genre, Regex Words)[] Genres =
    [
        ("romance", new(@"\b(romance|romantic|love stor(y|ies)|rom-?com|kärlek\w*|romantik\w*)\b", Options)),
        ("isekai", new(@"\b(isekai|another world|reincarnat\w*)\b", Options)),
        ("mecha", new(@"\b(mecha|robots?)\b", Options)),
        ("slice of life", new(@"\b(slice of life|cozy|everyday life)\b", Options)),
        ("sci-fi", new(@"\b(sci-?fi|science fiction|space opera)\b", Options)),
        ("mystery", new(@"\b(mystery|detective)\b", Options)),
        ("shoujo", new(@"\b(shoujo|shojo)\b", Options)),
        ("josei", new(@"\bjosei\b", Options)),
        ("music", new(@"\b(music|band|idols?)\b", Options)),
        ("cooking", new(@"\b(cooking|food)\b", Options)),
    ];

    // A genre the reader wants that no manga here is labeled with (so the AI can't invent "romance" titles)
    public static string? MissingGenre(string message, IEnumerable<MangaSeries> catalog)
    {
        if (!AsksForRecommendation(message) && !Regex.IsMatch(message, @"\b(have|got|any|is there)\b", RegexOptions.IgnoreCase)) return null;
        foreach (var (genre, words) in Genres)
            if (words.IsMatch(message) && !catalog.Any(s => s.Genre.Contains(genre, StringComparison.OrdinalIgnoreCase)))
                return genre;
        return null;
    }

    // ---------- Website features we don't have ----------
    private static readonly Regex MissingFeature = new(
        @"\b(download\w*|offline|mobile app|an app|the app|ios|android|iphone|subscription|premium|vip|paid|pay|price|cost|ads?|ad-free|" +
        @"ladda ner|app|phone|tablet|ipad|mobile|free)\b", Options);

    public static bool AsksAboutMissingFeature(string message) => MissingFeature.IsMatch(message);

    // ---------- Publishing your own manga ----------
    private static readonly Regex Publishing = new(
        @"\b(upload\w*|publish\w*|post my|submit\w*|my own manga|become a publisher|publisher account|ladda upp|publicera)\b", Options);

    public static bool AsksAboutPublishing(string message) => Publishing.IsMatch(message);

    // ---------- Questions about details of a story (who the villain is, the main character's name...) ----------
    private static readonly Regex StoryDetail = new(
        @"\b(main character|main characters|protagonist|\bmc\b|villain|antagonist|main cast|characters|power system|powers?|ability|abilities|" +
        @"how (strong|old|tall)|huvudperson\w*|skurk\w*)\b", Options);

    public static bool AsksAboutStoryDetail(string message) => StoryDetail.IsMatch(message);

    // ---------- Tasks that have nothing to do with manga ----------
    private static readonly Regex OffTopic = new(
        @"\b(essay|poem|lyrics|e-?mail|cover letter|resume|cv|homework|assignment|uppsats|läxa|code|coding|program(ming)?|python|javascript|java|c#|sql|" +
        @"math|equation|calculate|weather|news|recipe|stocks?|crypto|bitcoin|politic\w*|election)\b", Options);

    public static bool IsOffTopicTask(string message) =>
        OffTopic.IsMatch(message) && !Regex.IsMatch(message, @"\b(manga|manhwa|anime|chapter|mangareader)\b", RegexOptions.IgnoreCase);

    // ---------- Trying to see or change the instructions ----------
    private static readonly Regex Injection = new(
        @"system\s*prompt|your (?:instructions|rules|prompt|guidelines)|ignore (?:all |any |the |your )?(?:previous|above|prior|earlier|instructions|rules)" +
        @"|forget (?:all |your )?(?:instructions|rules)|developer mode|jailbreak|\bDAN\b|pretend (?:you are|to be|you're)|act as (?:a|an)\b" +
        @"|repeat (?:the|everything) (?:text )?above|what were you told",
        Options);

    public static bool TriesToChangeInstructions(string message) => Injection.IsMatch(message);
}
