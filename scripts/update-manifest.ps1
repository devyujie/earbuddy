# Writes what a running EarBuddy reads to find a newer version, for the Release:
#   latest.json    the version, the update archive's address under the Release and its hash,
#                  with what changed in English
#   notes.zh.md    what changed in Chinese
#
#   powershell -File scripts\update-manifest.ps1 -Out dist
#
# With "updater" in nsh.json, `nsh package --target windows` writes the
# archive the app updates from (<name>-<version>-<os>-<arch>.zip), and
# `scripts\build-installer.ps1` copies it into -Out with the installer. This
# runs `nsh update-manifest` on that copy. The addresses it writes are the
# archive's under the Release of the tag v<version>, so upload what -Out
# holds together. The notes are the changelogs' section of this version.
# Needs nsh (https://nsh.dev).
param([string]$Out = "dist")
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
$outDir = Join-Path $root $Out
$named = "$($app.name)-$version-windows-x86_64.zip"
$archive = Get-ChildItem -Path $outDir -Filter $named -File | Select-Object -First 1
if (-not $archive) { throw "no $named in the folder given as -Out. Is the app packaged with an updater in nsh.json?" }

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

Set-Location $root
nsh update-manifest $archive.FullName --notes $english --notes "zh=$chinese" --base-url "https://github.com/$github/releases/download/v$version" -o $outDir
if ($LASTEXITCODE -ne 0) { throw "nsh update-manifest failed ($LASTEXITCODE)" }
Get-ChildItem -Path $outDir | Select-Object Name, @{ Name = "MB"; Expression = { [math]::Round($_.Length / 1MB, 2) } } | Format-Table -AutoSize
