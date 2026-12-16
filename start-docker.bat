@echo off
setlocal
title MangaReader - Docker
cd /d "%~dp0"

echo.
echo   Starting MangaReader in Docker...
echo.

docker info >nul 2>nul
if errorlevel 1 (
    echo   [!] Docker is not running. Start Docker Desktop, wait until it says "Engine running", and try again.
    pause
    exit /b 1
)

docker compose up --build -d
if errorlevel 1 (
    echo   [!] Docker could not start the project. See the messages above.
    pause
    exit /b 1
)

echo.
echo   Waiting for the website...
set tries=0
:wait
set /a tries+=1
if %tries% gtr 60 goto open
ping -n 3 127.0.0.1 >nul   & rem wait 2 seconds (works even without a console window)
curl -s -o nul http://localhost:3000/login || goto wait

:open
start "" http://localhost:3000
echo.
echo   Ready!  Website: http://localhost:3000     Swagger: http://localhost:5050/swagger
echo   To stop:  docker compose down
echo.
timeout /t 20
