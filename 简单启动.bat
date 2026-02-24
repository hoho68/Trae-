@echo off
chcp 65001 >nul
cd /d %~dp0

REM 编译项目
echo 编译项目中...
call npm run build

REM 启动服务器（后台运行）
echo 启动服务器...
start "" node packages/server/dist/index.js

REM 等待服务器启动
timeout /t 3 /nobreak

REM 打开 Web 仪表板
echo 打开仪表板...
start "" "file:///e:/Trae建设/skill-dashboard.html"

echo.
echo ✅ 应用已启动！Web 仪表板已在浏览器打开
echo.
pause
