using System.Net.Http.Json;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace MangaOne.Core;

// Settings from appsettings.json -> "Ai"
public class AiOptions
{
    public string BaseUrl { get; set; } = "http://localhost:11434";
    public string ChatModel { get; set; } = "qwen2.5:3b";
    public string EmbedModel { get; set; } = "nomic-embed-text";
}

public record ChatTurn(string Role, string Content);   // role: "system" | "user" | "assistant"

public record AiStatus(bool Online, bool ChatReady, bool EmbedReady, string ChatModel, string EmbedModel);

// Thrown when Ollama isn't running or the model isn't downloaded. The API turns it into a 503.
public class AiUnavailableException(string message) : Exception(message);

// Talks to Ollama (https://ollama.com), which runs the AI models locally on this computer.
public class OllamaClient(HttpClient http, AiOptions options)
{
    public AiOptions Options => options;

    // Which models are downloaded? Short timeout so a stopped Ollama never makes the site slow.
    public async Task<AiStatus> GetStatusAsync(CancellationToken ct = default)
    {
        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(5));
            var tags = await http.GetFromJsonAsync<TagsResponse>("api/tags", timeout.Token);
            var names = tags?.Models?.Select(m => m.Name).ToList() ?? [];
            return new AiStatus(true, HasModel(names, options.ChatModel), HasModel(names, options.EmbedModel),
                options.ChatModel, options.EmbedModel);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException)
        {
            return new AiStatus(false, false, false, options.ChatModel, options.EmbedModel);
        }
    }

    // "nomic-embed-text" is saved as "nomic-embed-text:latest"
    private static bool HasModel(List<string> names, string model) =>
        names.Any(n => n == model || n == model + ":latest");

    // Turns texts into vectors; similar meaning = similar vectors.
    public async Task<List<float[]>> EmbedAsync(IReadOnlyList<string> texts, CancellationToken ct = default)
    {
        if (texts.Count == 0) return [];
        var response = await Send(options.EmbedModel, () => http.PostAsJsonAsync("api/embed",
            new { model = options.EmbedModel, input = texts, keep_alive = "30m" }, ct));
        var body = await response.Content.ReadFromJsonAsync<EmbedResponse>(ct);
        return body?.Embeddings ?? throw new AiUnavailableException("The AI returned no embeddings.");
    }

    // Streams the answer piece by piece, so the user sees it being written.
    public async IAsyncEnumerable<string> ChatStreamAsync(IEnumerable<ChatTurn> messages, double temperature = 0.6,
        int maxTokens = 400, [EnumeratorCancellation] CancellationToken ct = default)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "api/chat")
        {
            Content = JsonContent.Create(new
            {
                model = options.ChatModel,
                messages = messages.Select(m => new { role = m.Role, content = m.Content }),
                stream = true,
                keep_alive = "30m",
                options = new { temperature, num_predict = maxTokens, num_ctx = 6144 },
            }),
        };
        var response = await Send(options.ChatModel, () => http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct));

        using var stream = await response.Content.ReadAsStreamAsync(ct);
        using var reader = new StreamReader(stream);
        while (await reader.ReadLineAsync(ct) is { } line)
        {
            if (line.Length == 0) continue;
            var chunk = JsonSerializer.Deserialize<ChatChunk>(line);
            if (chunk?.Error is { } error) throw new AiUnavailableException(error);
            if (chunk?.Message?.Content is { Length: > 0 } text) yield return text;
            if (chunk?.Done == true) yield break;
        }
    }

    public async Task<string> ChatAsync(IEnumerable<ChatTurn> messages, double temperature = 0.6, int maxTokens = 400,
        CancellationToken ct = default)
    {
        var text = new System.Text.StringBuilder();
        await foreach (var piece in ChatStreamAsync(messages, temperature, maxTokens, ct)) text.Append(piece);
        return text.ToString().Trim();
    }

    private static async Task<HttpResponseMessage> Send(string model, Func<Task<HttpResponseMessage>> send)
    {
        HttpResponseMessage response;
        try
        {
            response = await send();
        }
        catch (HttpRequestException)
        {
            throw new AiUnavailableException("The AI is offline right now. Start Ollama and try again.");
        }
        if (response.IsSuccessStatusCode) return response;

        var detail = await response.Content.ReadAsStringAsync();
        response.Dispose();
        throw new AiUnavailableException(detail.Contains("not found")
            ? "The AI model isn't downloaded yet. Run: ollama pull " + model
            : "The AI couldn't answer right now. Try again in a moment.");
    }

    private record TagsResponse([property: JsonPropertyName("models")] List<TagModel>? Models);
    private record TagModel([property: JsonPropertyName("name")] string Name);
    private record EmbedResponse([property: JsonPropertyName("embeddings")] List<float[]>? Embeddings);
    private record ChatChunk(
        [property: JsonPropertyName("message")] ChatChunkMessage? Message,
        [property: JsonPropertyName("done")] bool Done,
        [property: JsonPropertyName("error")] string? Error);
    private record ChatChunkMessage([property: JsonPropertyName("content")] string? Content);
}
