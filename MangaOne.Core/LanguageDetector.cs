using System.Text.RegularExpressions;

namespace MangaOne.Core;

// Guesses which language a chat message is written in, so we can tell the AI plainly
// "answer in Spanish". Small AI models otherwise drift into English (or even the wrong language).
// Returns null for English or when it can't tell; the AI then just follows the message.
public static class LanguageDetector
{
    // Languages with their own alphabet are easy: look at the letters
    private static readonly (string Language, Regex Letters)[] Scripts =
    [
        ("Japanese", new Regex(@"[\p{IsHiragana}\p{IsKatakana}]")),   // before Chinese: Japanese also uses Chinese characters
        ("Korean", new Regex(@"\p{IsHangulSyllables}")),
        ("Chinese", new Regex(@"\p{IsCJKUnifiedIdeographs}")),
        ("Arabic", new Regex(@"\p{IsArabic}")),
        ("Russian", new Regex(@"\p{IsCyrillic}")),
        ("Greek", new Regex(@"\p{IsGreekandCoptic}")),
        ("Hebrew", new Regex(@"\p{IsHebrew}")),
        ("Thai", new Regex(@"\p{IsThai}")),
        ("Hindi", new Regex(@"\p{IsDevanagari}")),
    ];

    // Languages written with a-z: count typical words and special letters, highest score wins
    private static readonly (string Language, string Letters, HashSet<string> Words)[] Latin =
    [
        ("English", "", ["what", "does", "mean", "the", "is", "a", "an", "recommend", "something", "me", "i", "you", "how", "with", "and", "about", "can", "this", "manga's", "want"]),
        ("Swedish", "å", ["vad", "är", "jag", "och", "betyder", "något", "nåt", "rekommendera", "vilken", "vilka", "kan", "du", "mig", "som", "läsa", "tips", "hej", "inte", "det", "med"]),
        ("Spanish", "¿¡ñ", ["qué", "significa", "es", "una", "el", "los", "las", "recomienda", "recomiéndame", "algo", "cómo", "quiero", "hola", "y", "con", "por", "para", "pero"]),
        ("Portuguese", "ãõ", ["o", "que", "significa", "é", "um", "uma", "você", "recomenda", "algo", "como", "quero", "olá", "não", "com", "para", "mangá"]),
        ("French", "çèêàù", ["que", "veut", "dire", "est", "une", "les", "recommande", "quelque", "chose", "comment", "je", "bonjour", "c'est", "avec", "pour"]),
        ("German", "ßü", ["was", "bedeutet", "ist", "ein", "eine", "der", "die", "das", "und", "ich", "empfehlen", "etwas", "wie", "hallo", "nicht", "mit"]),
        ("Italian", "", ["che", "cosa", "significa", "è", "uno", "il", "di", "consiglia", "consigliami", "qualcosa", "ciao", "voglio", "con", "per"]),
        ("Turkish", "ığş", ["ne", "demek", "nedir", "bir", "ve", "bu", "öner", "bana", "merhaba", "nasıl", "için", "mi"]),
        ("Dutch", "", ["wat", "betekent", "een", "het", "en", "ik", "aanraden", "iets", "hoe", "hallo", "niet", "met"]),
        ("Polish", "łąęż", ["co", "znaczy", "jest", "polecisz", "coś", "jak", "cześć", "nie", "mi", "z"]),
    ];

    public static string? Detect(string text)
    {
        foreach (var (language, letters) in Scripts)
            if (letters.IsMatch(text)) return language;

        var lower = text.ToLowerInvariant();
        var words = Regex.Split(lower, @"[^\p{L}']+").Where(w => w.Length > 0).ToList();

        var best = Latin
            .Select(l => (l.Language, Score: words.Count(l.Words.Contains) + 2 * lower.Count(c => l.Letters.Contains(c))))
            .OrderByDescending(x => x.Score)
            .First();

        // English, or too little to go on -> let the AI follow the message itself
        return best.Score >= 2 && best.Language != "English" ? best.Language : null;
    }
}
