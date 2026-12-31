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

$Temp = Join-Path $env:TEMP ("NOT3METQ-install-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $Temp -Force | Out-Null
try {
  $TempPackage = Join-Path $Temp "package.json"
  $TempCli = Join-Path $Temp "not3.js"
  Invoke-WebRequest -Uri "$Raw/package.json" -OutFile $TempPackage
  Invoke-WebRequest -Uri "$Raw/bin/not3.js" -OutFile $TempCli
  $Manifest = Get-Content -Raw -Path $TempPackage | ConvertFrom-Json
  if ($Manifest.name -ne "not3metq-terminal") { throw "Downloaded package identity check failed." }
  if ($Manifest.version -notmatch '^\\d+\\.\\d+\\.\\d+
  & node --check $TempCli
  if ($LASTEXITCODE -ne 0) { throw "Downloaded terminal JavaScript failed syntax validation. Existing installation was not changed." }

  New-Item -ItemType Directory -Path (Join-Path $Package "bin") -Force | Out-Null
  New-Item -ItemType Directory -Path $Bin -Force | Out-Null
  Copy-Item -Path $TempPackage -Destination (Join-Path $Package "package.json") -Force
  Copy-Item -Path $TempCli -Destination (Join-Path $Package "bin\not3.js") -Force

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
  Write-Host ("Installed NOT3METQ Terminal " + $Manifest.version) -ForegroundColor Green
  Write-Host "Open a NEW CMD window and run: not3 status"
  Write-Host "Then run: not3 commands"
  Write-Host "Your user configuration and locally stored API key were not changed."
}
finally {
  Remove-Item -LiteralPath $Temp -Recurse -Force -ErrorAction SilentlyContinue
}
) { throw "Downloaded package version is invalid." }
  if ($Manifest.version -ne "0.4.0") { throw "Installer expected the reviewed 0.4.0 package, but received $($Manifest.version). Existing installation was not changed." }
  & node --check $TempCli
  if ($LASTEXITCODE -ne 0) { throw "Downloaded terminal JavaScript failed syntax validation. Existing installation was not changed." }

  New-Item -ItemType Directory -Path (Join-Path $Package "bin") -Force | Out-Null
  New-Item -ItemType Directory -Path $Bin -Force | Out-Null
  Copy-Item -Path $TempPackage -Destination (Join-Path $Package "package.json") -Force
  Copy-Item -Path $TempCli -Destination (Join-Path $Package "bin\not3.js") -Force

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
  Write-Host ("Installed NOT3METQ Terminal " + $Manifest.version) -ForegroundColor Green
  Write-Host "Open a NEW CMD window and run: not3 status"
  Write-Host "Then run: not3 commands"
  Write-Host "Your user configuration and locally stored API key were not changed."
}
finally {
  Remove-Item -LiteralPath $Temp -Recurse -Force -ErrorAction SilentlyContinue
}
