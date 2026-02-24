@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo Building project...
call npm run build

echo.
echo Starting servers...
echo.

REM Kill any existing processes on ports 7788 and 8888
taskkill /F /IM node.exe 2>nul

echo Starting API Server (port 7788)...
start "" cmd /k "node packages/server/dist/index.js"

timeout /t 2 /nobreak

echo Starting Dashboard (port 8888)...
start "" cmd /k "node server.js"

timeout /t 2 /nobreak

echo.
echo Opening dashboard in browser...
start http://localhost:8888

echo.
pause
