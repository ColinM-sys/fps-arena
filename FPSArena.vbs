Set WshShell = CreateObject("WScript.Shell")
WshShell.Run Chr(34) & Replace(WScript.ScriptFullName, "FPSArena.vbs", "launch.bat") & Chr(34), 0, False
