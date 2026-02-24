@echo off
chcp 65001 >nul
cd /d %~dp0

echo.
echo ========================================
echo   致盛出海 - 启动 Web 服务器
echo ========================================
echo.

REM 检查 node 是否存在
where node >nul 2>&1
if errorlevel 1 (
  echo ❌ 未找到 Node.js！请先安装 Node.js
  echo    下载地址：https://nodejs.org
  pause
  exit /b 1
)

REM 检查 server.js 是否存在
if not exist "server.js" (
  echo ❌ 未找到 server.js！请确认在正确目录运行
  pause
  exit /b 1
)

echo 启动 Web 服务器（端口 8888）...
echo 关闭此窗口即可停止服务。
echo.

REM 先启动服务器（后台），再等待，再开浏览器
start "" /b node server.js

echo 等待服务器就绪...
timeout /t 2 /nobreak >nul

echo 打开浏览器...
start "" "http://localhost:8888/projects"

echo.
echo ✅ 已打开：http://localhost:8888/projects
echo.
echo 按任意键退出此窗口（服务器继续在后台运行）
pause >nul
