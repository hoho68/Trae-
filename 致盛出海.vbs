Set ws = CreateObject("WScript.Shell")
ws.Run """" & Replace(WScript.ScriptFullName, WScript.ScriptName, "") & "启动致盛出海.bat""", 0, False
Set ws = Nothing
