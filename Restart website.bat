@echo off
rem Restarts the website so it picks up new code. Windows may ask for permission: choose Yes.
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
echo Restarting the website...
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\" | Where-Object { $_.CommandLine -like '*dist/server/index.js*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
timeout /t 12 /nobreak >nul
powershell -NoProfile -Command "try { $h = Invoke-RestMethod http://127.0.0.1:8787/api/health; Write-Host ('Website is running. Started ' + $h.uptimeSeconds + ' seconds ago.') } catch { Write-Host 'Website is not answering yet. Wait a minute and run this again.' }"
pause
