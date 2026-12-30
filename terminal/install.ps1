$ErrorActionPreference = "Stop"
$RepoZip = "https://github.com/yathgamingh-lang/NOT3METQ/archive/refs/heads/main.zip"
$Root = Join-Path $env:LOCALAPPDATA "NOT3METQ"
$Zip = Join-Path $env:TEMP "not3metq-main.zip"
Write-Host "NOT3METQ Terminal installer" -ForegroundColor Yellow
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js 20 or newer is required. Install it from https://nodejs.org/ and retry." }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw "npm was not found. Repair Node.js and retry." }
Invoke-WebRequest -Uri $RepoZip -OutFile $Zip
if (Test-Path $Root) { Remove-Item $Root -Recurse -Force }
New-Item -ItemType Directory -Path $Root -Force | Out-Null
Expand-Archive -Path $Zip -DestinationPath $Root -Force
$Source = Get-ChildItem $Root -Directory | Select-Object -First 1
$Package = Join-Path $Source.FullName "terminal-cli"
if (-not (Test-Path (Join-Path $Package "package.json"))) { throw "Terminal package missing from downloaded repository." }
Push-Location $Package
try { npm install --omit=dev; if ($LASTEXITCODE -ne 0) { throw "npm install failed" }; npm link; if ($LASTEXITCODE -ne 0) { throw "npm link failed" } } finally { Pop-Location }
Write-Host "Installed. Open CMD and run: not3 setup" -ForegroundColor Green
Write-Host "Then run: not3"
