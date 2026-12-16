@echo off
setlocal
title MangaReader - starting
cd /d "%~dp0"

echo.
echo   ============================================
echo     MangaReader - starting everything...
echo   ============================================
echo.

rem ---- Are the tools installed? ----
where dotnet >nul 2>nul || (echo   [!] The .NET SDK is missing. Install it from https://dotnet.microsoft.com & pause & exit /b 1)
where npm >nul 2>nul || (echo   [!] Node.js is missing. Install it from https://nodejs.org & pause & exit /b 1)

rem ---- Already running? Then just open it ----
curl -s -o nul http://localhost:3000/login && curl -s -o nul http://localhost:5050/openapi/v1.json && (
    echo   MangaReader is already running. Opening it...
    start "" http://localhost:3000
    timeout /t 3 >nul
    exit /b 0
)

rem ---- 1. The AI (optional: the site works without it) ----
curl -s -o nul http://localhost:11434/api/tags
if errorlevel 1 (
    if exist "%LOCALAPPDATA%\Programs\Ollama\ollama app.exe" (
        echo   [1/3] Starting the AI ^(Ollama^)...
        start "" "%LOCALAPPDATA%\Programs\Ollama\ollama app.exe"
    ) else (
        echo   [1/3] Ollama is not installed. The site works, the AI chat will just say it is offline.
    )
) else (
    echo   [1/3] The AI ^(Ollama^) is already running.
)

rem ---- 2. The C# API ----
echo   [2/3] Starting the API on http://localhost:5050 ...
start "MangaReader API" cmd /k "dotnet run --project MangaOne.Api --no-launch-profile --urls http://localhost:5050"

rem ---- 3. The website ----
if not exist "frontend\node_modules" (
    echo         First time: installing the website packages. This takes a minute...
    pushd frontend
    call npm install
    popd
)
echo   [3/3] Starting the website on http://localhost:3000 ...
start "MangaReader Website" cmd /k "cd /d frontend && npm run dev"

rem ---- Wait until both answer, then open the browser ----
echo.
echo   Waiting until everything is ready...
set tries=0
:wait
set /a tries+=1
if %tries% gtr 120 goto failed
ping -n 3 127.0.0.1 >nul   & rem wait 2 seconds (works even without a console window)
curl -s -o nul http://localhost:5050/openapi/v1.json || goto wait
curl -s -o nul http://localhost:3000/login || goto wait

start "" http://localhost:3000
echo.
echo   Ready!
echo     Website:  http://localhost:3000
echo     Swagger:  http://localhost:5050/swagger
echo.
echo   To stop everything: double-click stop.bat
echo   (or close the "MangaReader API" and "MangaReader Website" windows)
echo.
timeout /t 20
exit /b 0

:failed
echo.
echo   [!] It did not start within 4 minutes. Look at the "MangaReader API" and
echo       "MangaReader Website" windows for the error message.
pause
exit /b 1
