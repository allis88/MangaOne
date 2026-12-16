# The C# API. Built from the project root (it needs MangaOne.Core too):
#   docker build -f MangaOne.Api/Dockerfile .

# ---------- 1. Build with the full .NET SDK ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore packages first: this layer is cached until a .csproj changes, so rebuilds are fast
COPY MangaOne.Core/MangaOne.Core.csproj MangaOne.Core/
COPY MangaOne.Api/MangaOne.Api.csproj MangaOne.Api/
RUN dotnet restore MangaOne.Api/MangaOne.Api.csproj

COPY MangaOne.Core/ MangaOne.Core/
COPY MangaOne.Api/ MangaOne.Api/
RUN dotnet publish MangaOne.Api/MangaOne.Api.csproj -c Release -o /app --no-restore

# ---------- 2. Run on the small ASP.NET runtime image ----------
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .

# Database + login keys go to /data, which docker-compose keeps in a volume (survives restarts)
ENV ASPNETCORE_HTTP_PORTS=8080 \
    MANGAONE_DB_PATH=/data/mangaone.db \
    DataProtection__KeysPath=/data/keys
RUN mkdir -p /data/keys && chown -R app:app /data

USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "MangaOne.Api.dll"]
