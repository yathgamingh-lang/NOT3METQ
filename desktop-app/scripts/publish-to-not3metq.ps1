$ErrorActionPreference = 'Stop'
$Repo = 'https://github.com/yathgamingh-lang/NOT3METQ.git'
$RepoName = 'NOT3METQ'
$SourceRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$WorkRoot = Join-Path $env:TEMP ('not3metq-publish-' + [guid]::NewGuid().ToString('N'))
$Checkout = Join-Path $WorkRoot $RepoName
$Destination = Join-Path $Checkout 'desktop-app'

function Require-GitCommand {
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        throw 'Git is required. Install Git for Windows and run this script again.'
    }
}

Require-GitCommand

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    $winget = Get-Command winget -ErrorAction SilentlyContinue
    if (-not $winget) { throw 'GitHub CLI (gh) is missing. Install it from https://cli.github.com/ and rerun this script.' }
    Write-Host 'Installing GitHub CLI...' -ForegroundColor Cyan
    winget install --id GitHub.cli -e --source winget --accept-package-agreements --accept-source-agreements
    $env:Path += ';' + (Join-Path $env:ProgramFiles 'GitHub CLI')
}

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    throw 'GitHub CLI was installed but is not on PATH. Close and reopen PowerShell, then run this script again.'
}

Write-Host 'Checking GitHub sign-in...' -ForegroundColor Cyan
& gh auth status 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host 'A browser sign-in is required. Complete the GitHub CLI login.' -ForegroundColor Yellow
    & gh auth login --hostname github.com --git-protocol https --web
    if ($LASTEXITCODE -ne 0) { throw 'GitHub sign-in did not complete.' }
}
& gh auth setup-git
if ($LASTEXITCODE -ne 0) { throw 'Could not configure Git to use GitHub CLI authentication.' }

$oversized = Get-ChildItem -LiteralPath $SourceRoot -File -Recurse -Force |
    Where-Object { $_.Length -ge 100MB -and $_.FullName -notmatch '[\\/](node_modules|target|dist|\.git)[\\/]' }
if ($oversized) {
    $names = ($oversized | ForEach-Object { "{0:N1} MB  {1}" -f ($_.Length / 1MB), $_.FullName }) -join "`n"
    throw "GitHub rejects individual files of 100 MB or larger. Remove or migrate these files to Git LFS before publishing:`n$names"
}

New-Item -ItemType Directory -Path $WorkRoot -Force | Out-Null
Write-Host 'Cloning your existing NOT3METQ repository...' -ForegroundColor Cyan
& git clone $Repo $Checkout
if ($LASTEXITCODE -ne 0) { throw 'Could not clone yathgamingh-lang/NOT3METQ.' }

New-Item -ItemType Directory -Path $Destination -Force | Out-Null
Write-Host 'Copying desktop source into desktop-app/ (existing website and API folders are preserved)...' -ForegroundColor Cyan
$excludeDirs = @('.git', 'node_modules', '.venv', '__pycache__', '.pytest_cache', '.mypy_cache', '.ruff_cache', 'target', 'dist', '.next', '.turbo')
$excludePaths = foreach ($name in $excludeDirs) { Join-Path $SourceRoot $name }
$robocopyArgs = @($SourceRoot, $Destination, '/E', '/COPY:DAT', '/DCOPY:DAT', '/R:2', '/W:2', '/NFL', '/NDL', '/NP')
foreach ($dir in $excludeDirs) { $robocopyArgs += @('/XD', $dir) }
$robocopyArgs += @('/XF', '.DS_Store', 'Thumbs.db')
& robocopy @robocopyArgs | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Source copy failed (robocopy exit code $LASTEXITCODE)." }

Set-Location $Checkout
& git add -- desktop-app
if ($LASTEXITCODE -ne 0) { throw 'Git could not stage the desktop source.' }
$staged = & git diff --cached --name-only
if (-not $staged) {
    Write-Host 'The desktop source is already up to date in the repository.' -ForegroundColor Green
    return
}

& git -c user.name='NOTEMETQ Source Publisher' -c user.email='notemetq-source@users.noreply.github.com' commit -m 'Add NOTEMETQ desktop application source'
if ($LASTEXITCODE -ne 0) { throw 'Git commit failed.' }
Write-Host 'Pushing source to the existing main branch...' -ForegroundColor Cyan
& git push origin HEAD:main
if ($LASTEXITCODE -ne 0) { throw 'Push failed. Check repository permission and GitHub output, then rerun.' }

Write-Host ''
Write-Host 'SUCCESS: desktop source is now in yathgamingh-lang/NOT3METQ/desktop-app.' -ForegroundColor Green
Write-Host 'The push triggers the Windows build automatically. Check GitHub → Actions → Windows desktop build.' -ForegroundColor Green
Write-Host 'If no run appears, select Run workflow manually.' -ForegroundColor Green
Write-Host 'This script does not publish a GitHub Release or upload an EXE.' -ForegroundColor Green
