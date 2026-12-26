# Pull the latest code, rebuild, back up the database and restart the site.
$ErrorActionPreference = "Stop"
$repo = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $repo
git pull --ff-only
npm ci
npm run check
npm run backup
Stop-ScheduledTask -TaskName "PortfolioWebsite"
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
    Where-Object { $_.CommandLine -like "*dist/server/index.js*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Start-ScheduledTask -TaskName "PortfolioWebsite"
Write-Host "Updated and restarted."
