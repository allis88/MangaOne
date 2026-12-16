@echo off
title MangaReader - stopping
echo.
echo   Stopping MangaReader...

rem Close the two windows start.bat opened (and everything running inside them)
taskkill /fi "WINDOWTITLE eq MangaReader API*" /t /f >nul 2>nul
taskkill /fi "WINDOWTITLE eq MangaReader Website*" /t /f >nul 2>nul

rem Anything still using the ports (for example started another way)
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":5050 " ^| findstr LISTENING') do taskkill /pid %%p /t /f >nul 2>nul
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":3000 " ^| findstr LISTENING') do taskkill /pid %%p /t /f >nul 2>nul

echo   Done. (The AI, Ollama, keeps running in the tray. It uses no CPU when nobody asks it anything.)
echo.
timeout /t 4 >nul
