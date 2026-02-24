@echo off
cd /d %~dp0
npm run build
start "" node packages/server/dist/index.js
timeout /t 3 /nobreak
start "" "file:///e:/Trae建设/skill-dashboard.html"
echo.
echo App started! Opening dashboard...
echo.
pause
