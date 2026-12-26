# One-time setup (Administrator PowerShell): daily database backup at 3am.
$repo = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$action = New-ScheduledTaskAction -Execute "npm.cmd" -Argument "run backup" -WorkingDirectory $repo
$trigger = New-ScheduledTaskTrigger -Daily -At 3am
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount
Register-ScheduledTask -TaskName "PortfolioWebsiteBackup" -Action $action -Trigger $trigger -Principal $principal -Force | Out-Null
Write-Host "Daily backup task registered."
