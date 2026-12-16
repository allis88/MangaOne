namespace MangaOne.Core;

// Shared validation helpers used by the model classes.
public static class Guard
{
    public static string Required(string? value, string field, int min = 2, int max = 200)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Trim().Length < min)
            throw new ArgumentException($"{field} must be at least {min} characters.");
        if (value.Trim().Length > max)
            throw new ArgumentException($"{field} can be at most {max} characters.");
        return value.Trim();
    }

    public static string OptionalText(string? value, string field, int max = 2000)
    {
        var text = (value ?? "").Trim();
        if (text.Length > max)
            throw new ArgumentException($"{field} can be at most {max} characters.");
        return text;
    }

    public static bool IsHttpUrl(string? url)
        => Uri.TryCreate(url?.Trim(), UriKind.Absolute, out var uri)
           && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

    public static string? OptionalUrl(string? url, string field)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        if (!IsHttpUrl(url))
            throw new ArgumentException($"{field} must start with http:// or https://.");
        return url.Trim();
    }

    // Rule: a chapter needs at least one page, and every page link must be valid.
    public static List<string> PageUrls(IEnumerable<string>? urls)
    {
        var list = (urls ?? Enumerable.Empty<string>())
            .Where(u => !string.IsNullOrWhiteSpace(u))
            .Select(u => u.Trim())
            .ToList();

        if (list.Count == 0)
            throw new ArgumentException("A chapter must have at least one page image link.");

        for (var i = 0; i < list.Count; i++)
        {
            if (!IsHttpUrl(list[i]))
                throw new ArgumentException(
                    $"Page {i + 1} has an invalid link. Links must start with http:// or https://.");
        }

        return list;
    }
}
