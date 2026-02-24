Option Explicit
Dim objShell, strPath, objFSO

Set objShell = CreateObject("WScript.Shell")
Set objFSO = CreateObject("Scripting.FileSystemObject")

strPath = objFSO.GetParentFolderName(WScript.ScriptFullName)

' 编译项目
objShell.Run "cmd /c cd /d """ & strPath & """ && npm run build", 0, True

' 检查端口并杀死占用的进程
objShell.Run "cmd /c netstat -ano | findstr :7788 | for /f ""tokens=5"" %%a in ('findstr :7788') do taskkill /PID %%a /F 2>nul", 0, True

' 后台启动服务器
objShell.Run "cmd /c cd /d """ & strPath & """ && node packages/server/dist/index.js", 0

' 等待服务器启动
WScript.Sleep 3000

' 打开 Web 仪表板
objShell.Run "file:///e:/Trae建设/skill-dashboard.html"

' 显示启动完成提示
objShell.Popup "✅ 应用已启动！" & vbCrLf & vbCrLf & "🌐 Web 仪表板已在浏览器打开" & vbCrLf & "🔗 服务器: http://localhost:7788", 3, "Trae建设 - AI技能平台", 64
