$ErrorActionPreference = "Stop"
$root = Join-Path $PSScriptRoot ".."
Set-Location (Join-Path $root "frontend")
npm run build
$static = Join-Path $root "backend\static"
Get-ChildItem $static -Exclude ".gitkeep" | Remove-Item -Recurse -Force
Copy-Item -Path "out\*" -Destination $static -Recurse -Force
Write-Host "Copied frontend/out to backend/static"
