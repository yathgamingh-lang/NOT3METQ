$ErrorActionPreference = "Stop"
$RepoZip = "https://github.com/yathgamingh-lang/NOT3METQ/archive/refs/heads/main.zip"
$Work = Join-Path $env:TEMP ("not3metq-install-" + [guid]::NewGuid().ToString("N"))
$Zip = Join-Path $Work "source.zip"
$Root = Join-Path $env:LOCALAPPDATA "NOT3METQ"
$Package = Join-Path $Root "terminal-cli"
Write-Host "NOT3METQ Terminal installer" -ForegroundColor Yellow
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js 20 or newer is required. Install it from https://nodejs.org/ and retry." }
$NodeVersion = (node -p "Number(process.versions.node.split('.')[0])")
if ([int]$NodeVersion -lt 20) { throw "Node.js 20 or newer is required." }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw "npm was not found. Repair Node.js and retry." }
New-Item -ItemType Directory -Path $Work -Force | Out-Null
try {
  Invoke-WebRequest -Uri $RepoZip -OutFile $Zip
  Expand-Archive -Path $Zip -DestinationPath $Work -Force
  $Source = Get-ChildItem $Work -Directory | Select-Object -First 1
  $DownloadedPackage = Join-Path $Source.FullName "terminal-cli"
  if (-not (Test-Path (Join-Path $DownloadedPackage "package.json"))) { throw "Terminal package missing from downloaded repository." }
  New-Item -ItemType Directory -Path $Root -Force | Out-Null
  if (Test-Path $Package) { Remove-Item $Package -Recurse -Force }
  Copy-Item $DownloadedPackage -Destination $Package -Recurse -Force
  Push-Location $Package
  try {
    npm install --omit=dev
    if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
    npm link
    if ($LASTEXITCODE -ne 0) { throw "npm link failed. Try running PowerShell as your normal user and check npm's global prefix permissions." }
  } finally { Pop-Location }
  Write-Host "Installed. Open CMD and run: not3 setup" -ForegroundColor Green
  Write-Host "Then run: not3"
} finally {
  if (Test-Path $Work) { Remove-Item $Work -Recurse -Force }
}
