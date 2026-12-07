# Writes what a running EarBuddy reads to find an update, for a Release:
#   latest.json      the version and what carries it: the update archive's address under the
#                    Release and its hash, and where a package of the code alone is (an OTA update)
#   latest.json.sig  the manifest's signature, made with the key of nsh.json's updater.publicKey
#   notes.zh.md      what changed in Chinese
#
#   powershell -File scripts\update-manifest.ps1 -Out dist -Key keys\update.secret -Package dist\EarBuddy-3.nshpkg
#   powershell -File scripts\update-manifest.ps1 -Out dist -Key keys\update.secret -Package dist\EarBuddy-4.nshpkg -PackageOnly -Tag ota-v1.2.1-4
#
# With "updater" in nsh.json, `nsh package --target windows` writes the
# archive the app updates from (<name>-<version>-<os>-<arch>.zip), and
# `scripts\build-installer.ps1` copies it into -Out with the installer.
# `-Package` is what `nsh publish` signed (<id>-<build>.nshpkg): an app that
# trusts the root key in nsh.json runs it without a new app. `-PackageOnly`
# is a release of the code alone: nothing of the whole app is in it, so no
# archive is looked for. `-Tag` is the Release the files go under: v<version>
# by default. The notes are the changelogs' section of this version.
# Needs nsh (https://nsh.dev).
param(
  [string]$Out = "dist",
  [string]$Key = "",
  [string]$Package = "",
  [switch]$PackageOnly,
  [string]$Tag = ""
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$app = Get-Content (Join-Path $root "nsh.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$github = $app.updater.github
if (-not $github) {
  # The app is built without its update (src/lib/features.ts can take it out), and its package says so: a Release has nothing to carry for it.
  Write-Host "nsh.json has no updater.github: the app does not update itself, so the Release carries no manifest."
  exit 0
}
$version = $app.version
# A folder given from the root of the repository, or anywhere else.
$outDir = if ([IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $root $Out }
# An app that trusts a key refuses a manifest that is not signed with it; a Release's always is.
if ($app.updater.publicKey -and -not $Key) {
  throw "nsh.json has updater.publicKey, so the manifest has to be signed: give -Key, the .secret of that key."
}
$arguments = @()
if (-not $PackageOnly) {
  $named = "$($app.name)-$version-windows-x86_64.zip"
  $archive = Get-ChildItem -Path $outDir -Filter $named -File | Select-Object -First 1
  if (-not $archive) { throw "no $named in the folder given as -Out. Is the app packaged with an updater in nsh.json?" }
  $arguments += $archive.FullName
}
if ($Package) {
  if (-not (Test-Path $Package -PathType Leaf)) { throw "no package at $Package (nsh publish writes one)." }
  $arguments += @("--package", (Resolve-Path $Package).Path)
}
if ($Key) {
  if (-not (Test-Path $Key -PathType Leaf)) { throw "no key at $Key." }
  $arguments += @("--key", (Resolve-Path $Key).Path)
}
if (-not $Tag) { $Tag = "v$version" }

# A changelog's section of this version: what stands under its heading, up to the next version's.
function Read-Notes([string]$File) {
  $notes = New-Object System.Collections.Generic.List[string]
  $inside = $false
  $found = $false
  foreach ($line in (Get-Content (Join-Path $root $File) -Encoding UTF8)) {
    if ($line -match '^## \[(.+)\]') {
      if ($inside) { break }
      $inside = $Matches[1] -eq $version
      if ($inside) { $found = $true }
      continue
    }
    if ($inside) { $notes.Add($line) }
  }
  if (-not $found) { throw "$File has no section for $version" }
  return ($notes -join "`n").Trim() + "`n"
}

# The two notes are written among the build's own files, not among what is published.
$utf8 = New-Object System.Text.UTF8Encoding($false)
$scratch = Join-Path $root ".nsh\out"
New-Item -ItemType Directory -Force -Path $scratch | Out-Null
$english = Join-Path $scratch "notes.en.md"
$chinese = Join-Path $scratch "notes.zh.md"
[System.IO.File]::WriteAllText($english, (Read-Notes "CHANGELOG.en.md"), $utf8)
[System.IO.File]::WriteAllText($chinese, (Read-Notes "CHANGELOG.md"), $utf8)

$arguments += @("--notes", $english, "--notes", "zh=$chinese", "--base-url", "https://github.com/$github/releases/download/$Tag", "-o", $outDir)
Set-Location $root
nsh update-manifest @arguments
if ($LASTEXITCODE -ne 0) { throw "nsh update-manifest failed ($LASTEXITCODE)" }
Get-ChildItem -Path $outDir | Select-Object Name, @{ Name = "MB"; Expression = { [math]::Round($_.Length / 1MB, 2) } } | Format-Table -AutoSize
