$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
docker compose up --build -d
Write-Host "App running at http://localhost:8000"
Write-Host "Health check: http://localhost:8000/api/health"
