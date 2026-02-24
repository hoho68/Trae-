@echo off
cd /d "%~dp0"

echo Stopping old node processes...
taskkill /f /im node.exe >nul 2>&1
timeout /t 1 /nobreak >nul

echo Starting Web Server on port 8888...
start /min "WebServer" node server.js

if exist "packages\server\dist\index.js" (
    echo Starting Skill API on port 7788...
    start /min "SkillAPI" node packages\server\dist\index.js
)

echo Waiting for servers to start...
timeout /t 2 /nobreak >nul

echo Opening browser...
start http://localhost:8888/projects

echo.
echo Done. Both servers are running in minimized windows.
timeout /t 3 /nobreak >nul
