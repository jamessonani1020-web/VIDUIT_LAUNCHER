@echo off
title VIDUIT Launcher - Starting...
cd /d "%~dp0"
if exist "dist\VIDUIT_LAUNCHER-win32-x64\VIDUIT_LAUNCHER.exe" (
    echo Starting VIDUIT Launcher standalone executable...
    start "" "dist\VIDUIT_LAUNCHER-win32-x64\VIDUIT_LAUNCHER.exe"
) else (
    echo Starting VIDUIT Launcher dev mode...
    npm start
)
exit
