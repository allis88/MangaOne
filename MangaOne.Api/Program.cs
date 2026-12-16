using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using MangaOne.Core;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;

var builder = WebApplication.CreateBuilder(args);

// ---------- Services ----------
builder.Services.AddScoped<IMangaRepository, SqliteMangaRepository>();
builder.Services.AddScoped<IReadingRepository, SqliteReadingRepository>();
builder.Services.AddScoped<IUserRepository, SqliteUserRepository>();
builder.Services.AddScoped<ICommentRepository, SqliteCommentRepository>();
builder.Services.AddScoped<CommentService>();
builder.Services.AddScoped<MangaService>();
builder.Services.AddScoped<ReadingService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<ManagementService>();

// AI: Ollama runs the models on this computer. Models + address are in appsettings.json -> "Ai".
var aiOptions = builder.Configuration.GetSection("Ai").Get<AiOptions>() ?? new AiOptions();
builder.Services.AddSingleton(aiOptions);
builder.Services.AddSingleton<AiCache>();
builder.Services.AddHttpClient<OllamaClient>(client =>
{
    client.BaseAddress = new Uri(aiOptions.BaseUrl.TrimEnd('/') + "/");
    client.Timeout = TimeSpan.FromMinutes(5);   // a small model on a laptop CPU can take a while
});
builder.Services.AddScoped<RecommendationService>();
builder.Services.AddScoped<AssistantService>();

// Swagger: the API describes all its endpoints (OpenAPI), and /swagger shows them as a page you can test from
builder.Services.AddOpenApi(options => options.AddDocumentTransformer((document, _, _) =>
{
    document.Info.Title = "MangaReader API";
    document.Info.Version = "v1";
    document.Info.Description =
        "The backend of MangaReader. Log in first with POST /api/auth/login (try reader / reader123, " +
        "publisher / publisher123 or admin / admin123): the browser keeps the login cookie and sends it with every request here.";
    return Task.CompletedTask;
}));

// The frontend runs on another port, so the browser needs CORS + credentials for the login cookie.
// (In Docker the website forwards /api to this API itself, so the browser never needs CORS there.)
builder.Services.AddCors(options => options.AddPolicy("frontend", policy =>
    policy.WithOrigins("http://localhost:3000").AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

// The keys that encrypt login cookies and 2FA tickets. In Docker they're saved in a volume,
// otherwise everyone would be logged out each time the container restarts.
if (builder.Configuration["DataProtection:KeysPath"] is { Length: > 0 } keysPath)
    builder.Services.AddDataProtection().SetApplicationName("MangaReader").PersistKeysToFileSystem(new DirectoryInfo(keysPath));

// Login = an encrypted, HttpOnly cookie. JavaScript can't read it; the browser sends it automatically.
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "mangareader.auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.ExpireTimeSpan = TimeSpan.FromDays(7);
        options.SlidingExpiration = true;
        // An API should answer 401/403, not redirect to a login page.
        options.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = 401; return Task.CompletedTask; };
        options.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = 403; return Task.CompletedTask; };

        // On every request: is this account still allowed in? Deleted or banned -> logged out right away.
        // If an admin changed the role, the cookie is updated with the new role.
        options.Events.OnValidatePrincipal = async ctx =>
        {
            var auth = ctx.HttpContext.RequestServices.GetRequiredService<AuthService>();
            var id = ctx.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
            var user = int.TryParse(id, out var userId) ? auth.GetById(userId) : null;

            if (user is null || user.IsBanned)
            {
                ctx.RejectPrincipal();
                await ctx.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                return;
            }
            if (ctx.Principal!.FindFirstValue(ClaimTypes.Role) != user.Role)
            {
                ctx.ReplacePrincipal(CreatePrincipal(user));
                ctx.ShouldRenew = true;
            }
        };
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("CanPublish", p => p.RequireRole(Roles.Publisher, Roles.Admin));
    options.AddPolicy("AdminOnly", p => p.RequireRole(Roles.Admin));
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.OnRejected = async (context, token) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsync(
            "{\"error\":\"Too many attempts. Wait a minute and try again.\"}", token);
    };
    // Max 20 login/sign-up/code attempts per minute per IP, so nobody can guess passwords or 2FA codes.
    options.AddPolicy("auth", http => RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
    // Max 10 new comments per minute per user (stops spam)
    options.AddPolicy("comments", http => RateLimitPartition.GetFixedWindowLimiter(
        http.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
    // Max 15 chat messages per minute per user: the AI runs on one computer and has to be shared
    options.AddPolicy("ai", http => RateLimitPartition.GetFixedWindowLimiter(
        http.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 15, Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();
app.UseCors("frontend");
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();   // after authentication, so the comment limit can be per user

app.MapOpenApi();          // the description: /openapi/v1.json
app.UseSwaggerUI(options => // the page: http://localhost:5050/swagger
{
    options.SwaggerEndpoint("/openapi/v1.json", "MangaReader API v1");
    options.DocumentTitle = "MangaReader API";
    options.ConfigObject.AdditionalItems["tagsSorter"] = "alpha";   // groups in order 1-7
});

bool databaseCreated;
using (var db = new MangaOneDb())
{
    databaseCreated = db.Database.EnsureCreated();
}
using (var scope = app.Services.CreateScope())
{
    var auth = scope.ServiceProvider.GetRequiredService<AuthService>();
    auth.SeedDemoUsers();
    // The starter catalog belongs to the site (the admin account), not to any publisher
    var owner = scope.ServiceProvider.GetRequiredService<IUserRepository>().GetByUsername("admin");
    if (databaseCreated && owner is not null)   // only the very first time, so deleted series don't come back
        StarterCatalog.Seed(scope.ServiceProvider.GetRequiredService<MangaService>(), owner.Id);
}

// Load the AI models in the background right after start-up (the site works while this runs)
app.Lifetime.ApplicationStarted.Register(() => _ = Task.Run(async () =>
{
    try
    {
        using var scope = app.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<RecommendationService>().WarmUpAsync(app.Lifetime.ApplicationStopping);
        app.Logger.LogInformation("AI warm-up finished.");
    }
    catch (Exception ex) when (ex is not OperationCanceledException)
    {
        app.Logger.LogWarning("AI warm-up skipped: {Message}", ex.Message);
    }
}));

// Between "password correct" and "2FA code correct" the browser holds a short-lived, encrypted
// ticket (pendingToken) instead of a login cookie. It expires after 10 minutes.
var twoFactorTickets = app.Services.GetRequiredService<IDataProtectionProvider>()
    .CreateProtector("MangaReader.TwoFactor")
    .ToTimeLimitedDataProtector();

string CreateTicket(string purpose, int userId) =>
    twoFactorTickets.Protect($"{purpose}:{userId}", TimeSpan.FromMinutes(10));

(string Purpose, int UserId)? ReadTicket(string? ticket)
{
    if (string.IsNullOrEmpty(ticket)) return null;
    try
    {
        var parts = twoFactorTickets.Unprotect(ticket).Split(':');
        return (parts[0], int.Parse(parts[1]));
    }
    catch (CryptographicException)
    {
        return null;   // tampered with or expired
    }
}

static LoginResponse SetupResponse(User user, string ticket) => new(
    "2fa_setup", PendingToken: ticket, Secret: user.TotpSecret,
    OtpauthUri: Totp.OtpAuthUri(user.TotpSecret!, user.Username));

static ClaimsPrincipal CreatePrincipal(User user)
{
    var claims = new List<Claim>
    {
        new(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new(ClaimTypes.Name, user.Username),
        new(ClaimTypes.Role, user.Role),
    };
    return new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
}

static Task SignIn(HttpContext http, User user) =>
    http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, CreatePrincipal(user));

static IResult Banned(User user) => Results.Json(
    new { error = $"This account has been banned. Reason: {user.BanReason}" }, statusCode: 403);

// ---------- Helpers ----------

// Runs an action and turns broken rules into the right HTTP answer:
// ArgumentException -> 400, not allowed -> 403, missing -> 404.
static IResult Handle(Func<IResult> action)
{
    try
    {
        return action();
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
    catch (UnauthorizedAccessException ex)
    {
        return Results.Json(new { error = ex.Message }, statusCode: 403);
    }
    catch (KeyNotFoundException ex)
    {
        return Results.NotFound(new { error = ex.Message });
    }
}

static int UserId(ClaimsPrincipal user) => int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
static string UserRole(ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.Role) ?? Roles.Reader;

var seriesNotFound = Results.NotFound(new { error = "Series not found." });
var chapterNotFound = Results.NotFound(new { error = "Chapter not found." });
var userNotFound = Results.NotFound(new { error = "User not found." });

// ---------- Auth (open) ----------

var authApi = app.MapGroup("/api").WithTags("1. Login & accounts");

// Sign up -> account is created, then the user must scan the QR code and confirm one code.
authApi.MapPost("/auth/register", (RegisterRequest request, AuthService auth) => Handle(() =>
{
    var user = auth.Register(request.Username, request.DisplayName, request.Password);
    return Results.Ok(SetupResponse(user, CreateTicket("setup", user.Id)));
})).RequireRateLimiting("auth");

// Log in, step 1: username + password.
authApi.MapPost("/auth/login", async (LoginRequest request, AuthService auth, HttpContext http) =>
{
    var user = auth.CheckPassword(request.Username, request.Password);
    if (user is null)
        return Results.Json(new { error = "Wrong username or password." }, statusCode: 401);
    if (user.IsBanned)
        return Banned(user);

    if (user.TwoFactorEnabled)                       // has 2FA -> ask for the code
        return Results.Ok(new LoginResponse("2fa_required", PendingToken: CreateTicket("login", user.Id)));

    if (AuthService.NeedsTwoFactorSetup(user))       // signed up but never finished 2FA setup
        return Results.Ok(SetupResponse(user, CreateTicket("setup", user.Id)));

    await SignIn(http, user);                        // demo accounts without 2FA
    return Results.Ok(new LoginResponse("ok", User: AuthService.ToInfo(user)));
}).RequireRateLimiting("auth");

// Log in, step 2 (or finishing sign-up): the 6-digit code from the authenticator app.
authApi.MapPost("/auth/2fa/verify", async (VerifyRequest request, AuthService auth, HttpContext http) =>
{
    var ticket = ReadTicket(request.PendingToken);
    var user = ticket is null ? null : auth.GetById(ticket.Value.UserId);
    if (user is null)
        return Results.Json(new { error = "This login attempt expired. Please log in again." }, statusCode: 401);
    if (user.IsBanned)
        return Banned(user);

    if (!auth.VerifyCode(user, request.Code, confirmingSetup: ticket!.Value.Purpose == "setup"))
        return Results.BadRequest(new { error = "That code isn't right. Check your authenticator app and try again." });

    await SignIn(http, user);
    return Results.Ok(new LoginResponse("ok", User: AuthService.ToInfo(user)));
}).RequireRateLimiting("auth");

authApi.MapPost("/auth/logout", async (HttpContext http) =>
{
    await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    return Results.NoContent();
});

authApi.MapGet("/auth/me", (ClaimsPrincipal user, AuthService auth) =>
    auth.GetById(UserId(user)) is { } found
        ? Results.Ok(AuthService.ToInfo(found))
        : Results.Unauthorized())
    .RequireAuthorization();

// Profile pictures are public (like on any site), and the URL changes when the picture changes,
// so browsers may cache them for a long time.
authApi.MapGet("/users/{id:int}/avatar", (int id, AuthService auth, HttpContext http) =>
{
    var avatar = auth.GetAvatar(id);
    if (avatar is null) return Results.NotFound();
    http.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
    http.Response.Headers.XContentTypeOptions = "nosniff";
    return Results.File(avatar.Data, avatar.ContentType);
});

// ---------- Your own profile (any logged-in user) ----------

var me = app.MapGroup("/api/me").RequireAuthorization().WithTags("2. My profile");

me.MapPut("/profile", (ProfileRequest request, ClaimsPrincipal user, AuthService auth) => Handle(() =>
    auth.UpdateProfile(UserId(user), request.DisplayName, request.Bio) is { } updated
        ? Results.Ok(AuthService.ToInfo(updated))
        : userNotFound));

me.MapPut("/password", (PasswordRequest request, ClaimsPrincipal user, AuthService auth) => Handle(() =>
    auth.ChangePassword(UserId(user), request.CurrentPassword, request.NewPassword) is not null
        ? Results.NoContent()
        : userNotFound)).RequireRateLimiting("auth");

// Upload as multipart/form-data with a field called "file"
me.MapPost("/avatar", async (HttpRequest request, ClaimsPrincipal user, AuthService auth) =>
{
    if (!request.HasFormContentType)
        return Results.BadRequest(new { error = "Send the picture as a file upload." });
    var form = await request.ReadFormAsync();
    var file = form.Files["file"];
    if (file is null || file.Length == 0)
        return Results.BadRequest(new { error = "Choose an image to upload." });
    if (file.Length > UserAvatar.MaxBytes)
        return Results.BadRequest(new { error = "The picture can be at most 2 MB." });

    using var memory = new MemoryStream();
    await file.CopyToAsync(memory);
    return Handle(() => auth.SetAvatar(UserId(user), memory.ToArray()) is { } updated
        ? Results.Ok(AuthService.ToInfo(updated))
        : userNotFound);
});

me.MapDelete("/avatar", (ClaimsPrincipal user, AuthService auth) =>
    auth.RemoveAvatar(UserId(user)) is { } updated ? Results.Ok(AuthService.ToInfo(updated)) : userNotFound);

// ---------- Reader (any logged-in user) ----------

var reader = app.MapGroup("/api").RequireAuthorization();
var reading = reader.MapGroup("").WithTags("3. Reading");
var commentsApi = reader.MapGroup("").WithTags("4. Comments");
var historyAi = reader.MapGroup("").WithTags("5. History & AI");

reading.MapGet("/library", (string? readingStatus, string? search, bool? favorites,
                           ClaimsPrincipal user, ReadingService service) =>
    Results.Ok(service.GetLibrary(UserId(user), readingStatus, search, favorites ?? false)));

reading.MapGet("/library/continue", (ClaimsPrincipal user, ReadingService service) =>
    service.GetContinueReading(UserId(user)) is { } item ? Results.Ok(item) : Results.NoContent());

reading.MapGet("/popular", (int? limit, ReadingService service) =>
    Results.Ok(service.GetPopular(limit ?? 12)));

reading.MapGet("/series/{id:int}", (int id, ClaimsPrincipal user, ReadingService service) =>
    service.GetSeries(UserId(user), UserRole(user), id) is { } series ? Results.Ok(series) : seriesNotFound);

reading.MapGet("/series/{id:int}/progress", (int id, ClaimsPrincipal user, ReadingService service) =>
    service.GetProgress(UserId(user), UserRole(user), id) is { } progress ? Results.Ok(progress) : seriesNotFound);

reading.MapPut("/series/{id:int}/library", (int id, LibraryRequest request, ClaimsPrincipal user,
                                          ReadingService service) => Handle(() =>
    service.SetLibraryState(UserId(user), UserRole(user), id, request.ReadingStatus, request.IsFavorite) is { } state
        ? Results.Ok(state)
        : seriesNotFound));

reading.MapGet("/chapters/{id:int}", (int id, ClaimsPrincipal user, ReadingService service) =>
    service.GetChapter(UserId(user), UserRole(user), id) is { } chapter ? Results.Ok(chapter) : chapterNotFound);

reading.MapPatch("/chapters/{id:int}/read", (int id, ReadStatusRequest request, ClaimsPrincipal user,
                                           ReadingService service) =>
    service.SetRead(UserId(user), UserRole(user), id, request.IsRead) is { } chapter ? Results.Ok(chapter) : chapterNotFound);

reading.MapPatch("/chapters/{id:int}/progress", (int id, ProgressRequest request, ClaimsPrincipal user,
                                               ReadingService service) => Handle(() =>
    service.SavePage(UserId(user), UserRole(user), id, request.LastReadPage) is { } chapter ? Results.Ok(chapter) : chapterNotFound));

// ---------- Comments (any logged-in user) ----------

commentsApi.MapGet("/series/{id:int}/comments", (int id, ClaimsPrincipal user, CommentService service) =>
    service.GetForSeries(id, UserId(user), UserRole(user)) is { } list ? Results.Ok(list) : seriesNotFound);

commentsApi.MapGet("/chapters/{id:int}/comments", (int id, ClaimsPrincipal user, CommentService service) =>
    service.GetForChapter(id, UserId(user), UserRole(user)) is { } list ? Results.Ok(list) : chapterNotFound);

commentsApi.MapPost("/series/{id:int}/comments", (int id, CommentRequest request, ClaimsPrincipal user,
                                            CommentService service, AuthService auth) => Handle(() =>
{
    var author = auth.GetById(UserId(user));
    if (author is null) return Results.Unauthorized();
    var comment = service.AddToSeries(id, author, request.Body);
    return comment is null ? seriesNotFound : Results.Created($"/api/comments/{comment.Id}", comment);
})).RequireRateLimiting("comments");

commentsApi.MapPost("/chapters/{id:int}/comments", (int id, CommentRequest request, ClaimsPrincipal user,
                                              CommentService service, AuthService auth) => Handle(() =>
{
    var author = auth.GetById(UserId(user));
    if (author is null) return Results.Unauthorized();
    var comment = service.AddToChapter(id, author, request.Body);
    return comment is null ? chapterNotFound : Results.Created($"/api/comments/{comment.Id}", comment);
})).RequireRateLimiting("comments");

commentsApi.MapDelete("/comments/{id:int}", (int id, ClaimsPrincipal user, CommentService service) =>
    service.Delete(id, UserId(user), UserRole(user)) switch
    {
        CommentService.DeleteResult.Deleted => Results.NoContent(),
        CommentService.DeleteResult.Forbidden => Results.Json(new { error = "You can only delete your own comments." }, statusCode: 403),
        _ => Results.NotFound(new { error = "Comment not found." }),
    });

// ---------- Reading history + AI (any logged-in user) ----------

historyAi.MapGet("/history", (int? limit, ClaimsPrincipal user, ReadingService service) =>
    Results.Ok(service.GetHistory(UserId(user), limit ?? 100)));

historyAi.MapGet("/recommendations", async (int? limit, ClaimsPrincipal user, RecommendationService service, CancellationToken ct) =>
    Results.Ok(await service.GetRecommendationsAsync(UserId(user), Math.Clamp(limit ?? 8, 1, 20), ct)));

// The AI's short analysis of your taste (cached until your history changes)
historyAi.MapGet("/recommendations/insight", async (ClaimsPrincipal user, RecommendationService service, CancellationToken ct) =>
    Results.Ok(await service.GetInsightAsync(UserId(user), ct)));

historyAi.MapGet("/ai/status", async (OllamaClient ai, CancellationToken ct) => Results.Ok(await ai.GetStatusAsync(ct)));

// The chat bubble. Answers stream back as NDJSON, one event per line:
//   {"type":"token","text":"..."}  piece of the answer
//   {"type":"cards","cards":[...]}  manga from our catalog the answer mentioned
//   {"type":"done"} or {"type":"error","message":"..."}
historyAi.MapPost("/ai/chat", async (ChatRequest request, ClaimsPrincipal user, AssistantService assistant,
                                  OllamaClient ai, HttpContext http, CancellationToken ct) =>
{
    var status = await ai.GetStatusAsync(ct);
    if (!status.Online)
        return Results.Json(new { error = "The AI is offline right now. Try again later." }, statusCode: 503);
    if (!status.ChatReady)
        return Results.Json(new { error = $"The AI model isn't downloaded yet (ollama pull {status.ChatModel})." }, statusCode: 503);

    ChatPlan plan;
    try
    {
        plan = await assistant.PrepareAsync(UserId(user), UserRole(user), request.Messages, request.SeriesId, request.ChapterId, ct);
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }

    http.Response.Headers.CacheControl = "no-cache";
    return Results.Stream(async body =>
    {
        async Task Send(object e)
        {
            await JsonSerializer.SerializeAsync(body, e, JsonSerializerOptions.Web, ct);
            await body.WriteAsync(Newline, ct);
            await body.FlushAsync(ct);
        }

        if (plan.FixedAnswer is { } fixedAnswer)   // always the same answer: no need to ask the AI
        {
            await Send(new { type = "token", text = fixedAnswer });
            var fixedCards = plan.FindMentioned(fixedAnswer);   // e.g. the similar manga we suggest instead
            if (fixedCards.Count > 0) await Send(new { type = "cards", cards = fixedCards });
            await Send(new { type = "done" });
            return;
        }

        var answer = new StringBuilder();
        try
        {
            await foreach (var piece in ai.ChatStreamAsync(plan.Messages, temperature: 0.1, ct: ct))   // low = sticks to the facts
            {
                answer.Append(piece);
                await Send(new { type = "token", text = piece });
            }
            var cards = plan.FindMentioned(answer.ToString());
            if (cards.Count > 0) await Send(new { type = "cards", cards });
            await Send(new { type = "done" });
        }
        catch (AiUnavailableException ex)
        {
            await Send(new { type = "error", message = ex.Message });
        }
    }, "application/x-ndjson");
}).RequireRateLimiting("ai");

// ---------- Publisher + Admin (manage the catalog; publishers only their own series) ----------

var publish = app.MapGroup("/api").RequireAuthorization("CanPublish").WithTags("6. Publisher");

publish.MapGet("/publisher/series", (ClaimsPrincipal user, ManagementService service) =>
    Results.Ok(service.GetSeries(ownerId: UserId(user))));

publish.MapGet("/publisher/overview", (ClaimsPrincipal user, ManagementService service) =>
    Results.Ok(service.GetPublisherOverview(UserId(user))));

publish.MapPost("/series", (SeriesRequest request, ClaimsPrincipal user, MangaService service) => Handle(() =>
{
    var series = service.CreateSeries(UserId(user), UserRole(user), request.Title, request.Author, request.Genre,
                                      request.Description, request.CoverImageUrl, request.Status ?? "ongoing");
    return Results.Created($"/api/series/{series.Id}",
        new { series.Id, series.Title, series.ApprovalStatus });
}));

publish.MapPut("/series/{id:int}", (int id, UpdateSeriesRequest request, ClaimsPrincipal user,
                                   MangaService service) => Handle(() =>
{
    var series = service.UpdateSeries(UserId(user), UserRole(user), id, request.Title, request.Author, request.Genre,
                                      request.Description, request.CoverImageUrl, request.Status);
    return series is null ? seriesNotFound : Results.Ok(new { series.Id, series.Title, series.ApprovalStatus });
}));

publish.MapDelete("/series/{id:int}", (int id, ClaimsPrincipal user, MangaService service) => Handle(() =>
    service.DeleteSeries(UserId(user), UserRole(user), id) ? Results.NoContent() : seriesNotFound));

publish.MapPost("/series/{id:int}/chapters", (int id, ChapterRequest request, ClaimsPrincipal user,
                                             MangaService service) => Handle(() =>
{
    var chapter = service.AddChapter(UserId(user), UserRole(user), id, request.ChapterNumber, request.Title, request.PageUrls);
    return chapter is null ? seriesNotFound : Results.Created($"/api/chapters/{chapter.Id}", chapter);
}));

publish.MapPut("/chapters/{id:int}", (int id, ChapterRequest request, ClaimsPrincipal user,
                                     MangaService service) => Handle(() =>
{
    var chapter = service.UpdateChapter(UserId(user), UserRole(user), id, request.ChapterNumber, request.Title, request.PageUrls);
    return chapter is null ? chapterNotFound : Results.Ok(chapter);
}));

publish.MapDelete("/chapters/{id:int}", (int id, ClaimsPrincipal user, MangaService service) => Handle(() =>
    service.DeleteChapter(UserId(user), UserRole(user), id) ? Results.NoContent() : chapterNotFound));

// ---------- Admin only ----------

var admin = app.MapGroup("/api/admin").RequireAuthorization("AdminOnly").WithTags("7. Admin");

admin.MapGet("/overview", (ManagementService service) => Results.Ok(service.GetOverview()));

// Series: ?status=pending|approved|rejected
admin.MapGet("/series", (string? status, ManagementService service) => Results.Ok(service.GetSeries(status)));

admin.MapPost("/series/{id:int}/approve", (int id, ManagementService service) =>
    service.Approve(id) is { } s ? Results.Ok(new { s.Id, s.ApprovalStatus }) : seriesNotFound);

admin.MapPost("/series/{id:int}/reject", (int id, RejectRequest request, ManagementService service) => Handle(() =>
    service.Reject(id, request.Reason) is { } s ? Results.Ok(new { s.Id, s.ApprovalStatus, s.ReviewNote }) : seriesNotFound));

admin.MapGet("/users", (string? search, ManagementService service) => Results.Ok(service.GetUsers(search)));

admin.MapPut("/users/{id:int}/role", (int id, RoleRequest request, ClaimsPrincipal user, ManagementService service) =>
    Handle(() => Results.Ok(AuthService.ToInfo(service.SetRole(UserId(user), id, request.Role)))));

admin.MapPost("/users/{id:int}/ban", (int id, BanRequest request, ClaimsPrincipal user, ManagementService service) =>
    Handle(() => Results.Ok(AuthService.ToInfo(service.Ban(UserId(user), id, request.Reason)))));

admin.MapPost("/users/{id:int}/unban", (int id, ClaimsPrincipal user, ManagementService service) =>
    Handle(() => Results.Ok(AuthService.ToInfo(service.Unban(UserId(user), id)))));

admin.MapDelete("/users/{id:int}", (int id, ClaimsPrincipal user, ManagementService service) => Handle(() =>
{
    service.DeleteUser(UserId(user), id);
    return Results.NoContent();
}));

admin.MapGet("/comments", (int? limit, ManagementService service) =>
    Results.Ok(service.GetRecentComments(limit ?? 100)));

app.Run();

// ---------- Request bodies ----------
record LoginRequest(string Username, string Password);
record RegisterRequest(string Username, string DisplayName, string Password);
record VerifyRequest(string PendingToken, string Code);
record LoginResponse(string Status, UserInfo? User = null, string? PendingToken = null,
                     string? Secret = null, string? OtpauthUri = null);
record ProfileRequest(string DisplayName, string? Bio);
record PasswordRequest(string CurrentPassword, string NewPassword);
record SeriesRequest(string Title, string Author, string Genre, string Description, string? CoverImageUrl, string? Status);
record UpdateSeriesRequest(string Title, string Author, string Genre, string Description, string? CoverImageUrl, string Status);
record ChapterRequest(int ChapterNumber, string Title, List<string>? PageUrls);
record LibraryRequest(string? ReadingStatus, bool IsFavorite);
record ReadStatusRequest(bool IsRead);
record CommentRequest(string Body);
record ProgressRequest(int LastReadPage);
record RejectRequest(string Reason);
record RoleRequest(string Role);
record BanRequest(string Reason);
partial class Program
{
    private static readonly byte[] Newline = "\n"u8.ToArray();
}

record ChatRequest(List<ChatTurn>? Messages, int? SeriesId, int? ChapterId);
