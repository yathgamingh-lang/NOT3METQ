$ErrorActionPreference = "Stop"

Write-Host "NOT3METQ Terminal - guided setup" -ForegroundColor Cyan
if (-not (Get-Command not3 -ErrorAction SilentlyContinue)) {
  throw "not3 command was not found. Install or update NOT3METQ Terminal first."
}

Write-Host ""
Write-Host "[1/6] Checking official portal and database readiness..." -ForegroundColor Yellow
not3 domain

Write-Host ""
Write-Host "[2/6] Pairing this terminal with your signed-in portal account..." -ForegroundColor Yellow
not3 pair

Write-Host ""
Write-Host "[3/6] Configuring the local Gemini API key..." -ForegroundColor Yellow
not3 setup

Write-Host ""
Write-Host "[4/6] Showing available safe local diagnostics..." -ForegroundColor Yellow
not3 commands

Write-Host ""
Write-Host "[5/6] Showing AI-connected tools..." -ForegroundColor Yellow
not3 tools

Write-Host ""
Write-Host "[6/6] Checking terminal configuration and pairing..." -ForegroundColor Yellow
not3 status
not3 doctor

Write-Host ""
Write-Host "Setup flow finished. Start the assistant with: not3" -ForegroundColor Green
