@echo off
title FPS Arena Server
cd /d "%~dp0server"

:: Kill any existing server on port 3000
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 " ^| findstr "LISTENING"') do (
    taskkill /PID %%a /F >nul 2>&1
)

:: Start server and open browser
start "" http://localhost:3000
node server.js
