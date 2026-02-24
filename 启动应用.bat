@echo off
chcp 65001 >nul
title Trae建设 - AI技能平台
cls
echo.
echo ╔════════════════════════════════════════════════════╗
echo ║   🚀 Trae建设 AI技能平台 启动中...                ║
echo ╚════════════════════════════════════════════════════╝
echo.

REM 检查 Node.js 是否安装
node -v >nul 2>&1
if errorlevel 1 (
    echo ❌ 错误: 未检测到 Node.js
    echo 请先安装 Node.js: https://nodejs.org/
    pause
    exit /b 1
)

echo ✅ Node.js 已安装
echo.

REM 检查是否已安装依赖
if not exist "node_modules" (
    echo 📦 安装项目依赖...
    call npm install
    echo.
)

REM 编译项目
echo 🔨 编译项目...
call npm run build
if errorlevel 1 (
    echo ❌ 编译失败
    pause
    exit /b 1
)
echo ✅ 编译成功
echo.

REM 杀死占用端口的进程（可选）
echo 🔄 检查端口 7788...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :7788') do (
    taskkill /PID %%a /F 2>nul
)
echo.

REM 启动服务器
echo 🌐 启动服务器 (端口 7788)...
echo.
timeout /t 2 /nobreak

REM 在新窗口启动服务器，保持本窗口打开
start "Trae建设 - 服务器" cmd /k "cd /d %~dp0 && node packages/server/dist/index.js"

REM 等待服务器启动
timeout /t 3 /nobreak

REM 打开 Web 仪表板
echo 📱 正在打开 Web 仪表板...
echo.
start "" "file:///e:/Trae建设/skill-dashboard.html"

echo.
echo ╔════════════════════════════════════════════════════╗
echo ║  ✅ 启动完成！                                      ║
echo ║                                                    ║
echo ║  🌐 Web 仪表板: file:///e:/Trae建设/skill-dashboard.html
echo ║  🔗 API 地址: http://localhost:7788/skills        ║
echo ║                                                    ║
echo ║  📊 24 个技能已就绪                                 ║
echo ║  💡 选择技能并输入参数即可测试                      ║
echo ║                                                    ║
echo ║  按任意键关闭此窗口...                              ║
echo ╚════════════════════════════════════════════════════╝
echo.
pause
