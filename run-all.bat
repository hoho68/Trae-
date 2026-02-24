@echo off
cd /d "%~dp0"

echo.
echo ========================================
echo  Trae AI Skills Platform
echo ========================================
echo.

echo Compiling...
call npm run build
if errorlevel 1 (
  echo Build failed!
  pause
  exit /b 1
)

echo.
echo Starting API Server (port 7788)...
start "API Server" cmd /k "node packages/server/dist/index.js"

echo Waiting 2 seconds...
timeout /t 2 /nobreak

echo.
echo Starting Dashboard (port 8080)...
start "Dashboard Server" cmd /k "node dashboard-server.js"

echo.
echo ========================================
echo  All servers started!
echo  Dashboard: http://localhost:8080
echo  API: http://localhost:7788
echo ========================================
echo.
pause
