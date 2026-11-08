@echo off
title VIDUIT Launcher - Starting...
cd /d "%~dp0"
if exist "dist\VIDUIT_LAUNCHER-win32-x64\VIDUIT_LAUNCHER.exe" (
    start "" "dist\VIDUIT_LAUNCHER-win32-x64\VIDUIT_LAUNCHER.exe"
) else if exist "dist\VIDUIT_LAUUUUNCHER-win32-x64\VIDUIT_LAUUUUNCHER.exe" (
    start "" "dist\VIDUIT_LAUUUUNCHER-win32-x64\VIDUIT_LAUUUUNCHER.exe"
) else (
    npm start
)
exit
