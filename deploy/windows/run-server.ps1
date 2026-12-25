# Runs the website and restarts it if it ever stops. Started at boot by register-task.ps1.
# Logs go to <repo>\logs\server.log.
$ErrorActionPreference = "Stop"
$repo = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $repo
New-Item -ItemType Directory -Force -Path (Join-Path $repo "logs") | Out-Null
$log = Join-Path $repo "logs\server.log"

while ($true) {
    "[$(Get-Date -Format s)] starting server" | Out-File -Append -Encoding utf8 $log
    & node --disable-warning=ExperimentalWarning --env-file-if-exists=.env dist/server/index.js *>> $log
    "[$(Get-Date -Format s)] server exited with code $LASTEXITCODE, restarting in 5s" | Out-File -Append -Encoding utf8 $log
    Start-Sleep -Seconds 5
}
