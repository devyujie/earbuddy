# Builds the Windows installer the way the releases are named:
#   EarBuddy-Setup-<version>.exe, with the project's author as its publisher.
#
#   powershell -File scripts\build-installer.ps1 [-Out dist]
#
# `nsh package --target windows` writes `.nsh/out/` (the app's folder, a zip,
# an Inno Setup script and the installer compiled from it; with "updater" in
# nsh.json also the zip the app updates from). This then names the
# installer after the app's version, fills in the publisher, compiles the
# script once more and copies what is worth publishing into `-Out`
# (`scripts\update-manifest.ps1` writes what the update reads beside it).
# Needs nsh (https://nsh.dev), a Rust toolchain (the app has a Rust crate) and
# Inno Setup 6 (`winget install JRSoftware.InnoSetup`).
param([string]$Out = "dist")
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$app = Get-Content (Join-Path $root "nsh.json") -Raw | ConvertFrom-Json
$package = Join-Path $root ".nsh\out"
$name = $app.name
$setup = "$name-Setup-$($app.version)"
# The publisher is the author's nickname, 0x5E (the one name everywhere, 2026-12-12); the repository is under the GitHub account it is the nickname of.
$publisher = "0x5E"
$repo = "https://github.com/devyujie/$($name.ToLower())"

Set-Location $root
nsh package --target windows
if ($LASTEXITCODE -ne 0) { throw "nsh package failed ($LASTEXITCODE)" }

# The same folder and zip that `nsh package` made: the script refers to them by relative paths.
$iss = Join-Path $package "$name.iss"
if (-not (Test-Path $iss)) { throw "no Inno Setup script was written ($iss): is Inno Setup 6 installed?" }
$lines = Get-Content $iss
$patched = foreach ($line in $lines) {
  if ($line -like "OutputBaseFilename=*") { "OutputBaseFilename=$setup"; continue }
  if ($line -like "AppPublisher=*") { continue }
  $line
  if ($line -like "AppVerName=*") {
    "AppPublisher=$publisher"
    "AppPublisherURL=$repo"
    "AppSupportURL=$repo/issues"
    "VersionInfoCompany=$publisher"
    "VersionInfoProductName=$name"
    # What the file's properties show as its versions: Windows' own numbers are 0 without these, whatever the name says.
    "VersionInfoTextVersion=$($app.version)"
    "VersionInfoProductTextVersion=$($app.version)"
    "VersionInfoVersion=$($app.version).0"
    "VersionInfoProductVersion=$($app.version)"
  }
}
Set-Content -Path $iss -Value $patched -Encoding Default

$compiler = @("$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 6\ISCC.exe", (Get-Command ISCC.exe -ErrorAction SilentlyContinue | ForEach-Object { $_.Source })) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $compiler) { throw "Inno Setup 6 was not found (ISCC.exe); install it with: winget install JRSoftware.InnoSetup" }
# Compiled where its relative paths resolve: the output folder. Inno Setup then writes the installer
# into an `Output` folder beside the script, unless the script says otherwise.
Push-Location $package
try {
  & $compiler /Q "$name.iss"
  if ($LASTEXITCODE -ne 0) { throw "ISCC failed ($LASTEXITCODE)" }
} finally { Pop-Location }
Get-ChildItem -Path $package -Filter "$name-setup.exe" -Recurse -File | Remove-Item -Force

New-Item -ItemType Directory -Force -Path (Join-Path $root $Out) | Out-Null
$installer = Get-ChildItem -Path $package -Filter "$setup.exe" -Recurse -File | Select-Object -First 1
if (-not $installer) { throw "$setup.exe was not built" }
Copy-Item $installer.FullName (Join-Path $root $Out) -Force
# The zip of `nsh package` is the app as a portable copy (no installer); a release names it with the version too.
$zip = Join-Path $package "$name.zip"
if (Test-Path $zip) { Copy-Item $zip (Join-Path (Join-Path $root $Out) "$name-$($app.version)-win-portable.zip") -Force }
# With "updater" in nsh.json, `nsh package` also wrote the archive the app updates from, named as its update asks.
$update = Join-Path $package "$name-$($app.version)-windows-x86_64.zip"
if (Test-Path $update) { Copy-Item $update (Join-Path $root $Out) -Force }
Get-ChildItem (Join-Path $root $Out) | Select-Object Name, @{ Name = "MB"; Expression = { [math]::Round($_.Length / 1MB, 2) } } | Format-Table -AutoSize
