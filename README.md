# MangaOne

MangaOne is a full-stack manga reading platform built with Next.js, React, ASP.NET Core, Entity Framework Core, SQLite, and a local Ollama AI.

Readers can discover and read manga, track their progress, save favorites and comments, receive recommendations, and use Manga Buddy for catalog-aware chat. Publishers manage series and chapters. Administrators approve content and manage users and comments.

## Demo accounts

| Role | Username | Password |
|---|---|---|
| Reader | `reader` | `reader123` |
| Publisher | `publisher` | `publisher123` |
| Admin | `admin` | `admin123` |

## Technology

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend | C# .NET 10, ASP.NET Core minimal API |
| Business logic | Core services, repository interfaces, domain models |
| Database | Entity Framework Core and SQLite |
| Authentication | Cookie authentication, role authorization and TOTP 2FA |
| Local AI | Ollama with `qwen2.5:3b` and `nomic-embed-text` |

## Quick start

### Windows

Double-click `start.bat`. It starts the API and website and opens the application at `http://localhost:3000`. Double-click `stop.bat` to stop the processes.

### Docker

```powershell
docker compose up --build
```

Open `http://localhost:3000`. Stop with `docker compose down`. Docker stores the database and login keys in the `mangaone-data` volume.

| Container | Purpose | Port |
|---|---|---|
| `web` | Next.js frontend and `/api` reverse proxy | 3000 |
| `api` | ASP.NET Core API, EF Core and SQLite | 5050 |

### Development without Docker

```powershell
dotnet run --project MangaOne.Api --no-launch-profile --urls http://localhost:5050

cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## Project presentation

The 9-slide project presentation is available at:

```text
http://localhost:3000/presentation
```

Use the navigation bar, the Previous/Next buttons, the left/right arrow keys, or the Space key to move between slides.

The presentation covers:

1. Project purpose and roles
2. Frontend, API, service and database architecture
3. Core domain, service and repository classes
4. SQLite entity relationships
5. Mermaid workflow for the complete application
6. Reading-progress sequence flow and HTTP/EF Core code
7. Local Ollama AI models and fallback behavior
8. Automated tests and validation
9. Closing thank-you slide

Workflow and UML diagrams are rendered from the presentation and SVG files in `frontend/public/diagrams/`. The main workflow slide uses Mermaid to keep nodes and arrows aligned and readable.

## Local AI

Ollama should run at `http://localhost:11434`. Download the models with:

```powershell
ollama pull qwen2.5:3b
ollama pull nomic-embed-text
```

To run Ollama inside Docker instead:

```powershell
docker compose -f docker-compose.yml -f docker-compose.ai.yml up --build
```

The application still works without Ollama. Chat reports that the AI is offline, and recommendations fall back to reading history and genre rules instead of embeddings.

## API documentation

When the API is running:

- Swagger UI: `http://localhost:5050/swagger`
- OpenAPI JSON: `http://localhost:5050/openapi/v1.json`
- The Postman collection: `MangaOne.postman_collection.json`

## Tests

```powershell
dotnet test
```

The unit tests cover recommendation ranking, community taste, title matching, chat intent, language detection and fallback behavior.

## Project structure

```text
frontend/                 Next.js website and presentation
MangaOne.Api/             ASP.NET Core endpoints and startup configuration
MangaOne.Core/            Domain models, services and SQLite repositories
MangaOne.Console/         Console project
MangaOne.Tests/           xUnit tests
mangaone.db               Local SQLite database
```
