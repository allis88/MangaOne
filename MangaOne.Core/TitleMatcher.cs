using System.Globalization;
using System.Text;

namespace MangaOne.Core;

// Finds which catalog manga a message names, even with typos ("one peice", "jujutsu kaizen")
// or without spaces/punctuation ("spy family", "dandadan"). Used so the chat knows exactly
// which manga the reader asks about, instead of guessing from "similar meaning".
public static class TitleMatcher
{
    public static List<MangaSeries> Find(IEnumerable<MangaSeries> catalog, string message, int max = 3)
    {
        var words = Words(message);
        if (words.Count == 0) return [];

        return catalog
            .Select(s => (Series: s, Score: Score(Words(s.Title), words)))
            .Where(x => x.Score >= 0.75)
            .OrderByDescending(x => x.Score)
            .Take(max)
            .Select(x => x.Series)
            .ToList();
    }

    // 1 = the title appears exactly; lower = more typos. Compares the title against every
    // run of words in the message with about the same length.
    private static double Score(List<string> title, List<string> message)
    {
        if (title.Count == 0) return 0;
        var target = string.Concat(title);
        if (target.Length < 3) return 0;
        var best = 0.0;
        for (var start = 0; start < message.Count; start++)
        {
            var joined = "";
            for (var end = start; end < message.Count && end < start + title.Count + 2; end++)
            {
                joined += message[end];
                if (joined.Length > target.Length + 3) break;
                best = Math.Max(best, Similarity(joined, target));
            }
        }
        // Short titles need to be (almost) exact, or every word would match something
        return target.Length <= 5 && best < 1 ? 0 : best;
    }

    private static double Similarity(string a, string b)
    {
        if (a == b) return 1;
        var distance = Levenshtein(a, b);
        var allowed = b.Length <= 7 ? 1 : b.Length <= 12 ? 2 : 3;
        return distance > allowed ? 0 : 1 - (double)distance / Math.Max(a.Length, b.Length);
    }

    private static int Levenshtein(string a, string b)
    {
        var previous = new int[b.Length + 1];
        var current = new int[b.Length + 1];
        for (var j = 0; j <= b.Length; j++) previous[j] = j;
        for (var i = 1; i <= a.Length; i++)
        {
            current[0] = i;
            for (var j = 1; j <= b.Length; j++)
                current[j] = Math.Min(Math.Min(current[j - 1] + 1, previous[j] + 1),
                    previous[j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1));
            (previous, current) = (current, previous);
        }
        return previous[b.Length];
    }

    // Lowercase words without accents or punctuation; "x" (as in Spy x Family) is dropped.
    private static List<string> Words(string text)
    {
        var plain = new StringBuilder();
        foreach (var c in text.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            plain.Append(char.IsLetterOrDigit(c) ? char.ToLowerInvariant(c) : ' ');
        }
        return plain.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries).Where(w => w != "x").ToList();
    }
}
