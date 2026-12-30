$ErrorActionPreference = "Stop"
$Base = Join-Path $env:LOCALAPPDATA "NOT3METQ"
$Package = Join-Path $Base "terminal-cli"
$Bin = Join-Path $Base "bin"
$Raw = "https://raw.githubusercontent.com/yathgamingh-lang/NOT3METQ/main/terminal-cli"
Write-Host "NOT3METQ Terminal installer" -ForegroundColor Yellow
$Node = Get-Command node -ErrorAction SilentlyContinue
if (-not $Node) { throw "Node.js 20 or newer is required. Install it from https://nodejs.org/ and retry." }
$NodeVersion = [int](node -p "Number(process.versions.node.split('.')[0])")
if ($NodeVersion -lt 20) { throw "Node.js 20 or newer is required." }
New-Item -ItemType Directory -Path (Join-Path $Package "bin") -Force | Out-Null
New-Item -ItemType Directory -Path $Bin -Force | Out-Null
Invoke-WebRequest -Uri "$Raw/package.json" -OutFile (Join-Path $Package "package.json")
Invoke-WebRequest -Uri "$Raw/bin/not3.js" -OutFile (Join-Path $Package "bin\not3.js")
$Shim = Join-Path $Bin "not3.cmd"
$Cli = Join-Path $Package "bin\not3.js"
$ShimText = '@echo off' + [Environment]::NewLine + 'node "' + $Cli + '" %*'
Set-Content -Path $Shim -Encoding ASCII -Value $ShimText
$UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
$PathItems = @()
if ($UserPath) { $PathItems = $UserPath -split ";" }
if ($PathItems -notcontains $Bin) {
  $NewPath = (($PathItems + $Bin) | Where-Object { $_ } | Select-Object -Unique) -join ";"
  [Environment]::SetEnvironmentVariable("Path", $NewPath, "User")
}
if (($env:Path -split ";") -notcontains $Bin) { $env:Path = "$env:Path;$Bin" }
Write-Host "Installed successfully." -ForegroundColor Green
Write-Host "Open a NEW CMD window and run: not3 setup"
Write-Host "Then run: not3"
