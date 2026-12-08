# Writes what a GitHub Release says of a version: the version's part of the changelog, in Chinese first and in
# English after, as CHANGELOG.md has it.
#
#   powershell -File scripts\release-notes.ps1 -Version 1.2.0 -Out dist
#
# The file is dist\release-notes.md. For a release of a package of the code alone (an OTA update), a first
# line says so: -PackageOnly.
param(
  [Parameter(Mandatory = $true)][string]$Version,
  [string]$Out = "dist",
  [switch]$PackageOnly
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$notes = New-Object System.Collections.Generic.List[string]
$inside = $false
$found = $false
foreach ($line in (Get-Content (Join-Path $root "CHANGELOG.md") -Encoding UTF8)) {
  if ($line -match '^## \[(.+)\]') {
    if ($inside) { break }
    $inside = ($Matches[1] -eq $Version)
    if ($inside) { $found = $true }
    continue
  }
  # The marks of the languages are for whoever reads the file; the "New Features"-like headings are kept.
  if ($inside -and $line -notmatch '^<!-- (zh|en) -->$') { $notes.Add($line) }
}
if (-not $found) { throw "CHANGELOG.md has no section for $Version" }
if ($PackageOnly) {
  # Said in Chinese and in English, as the changelog says everything.
  $notes.Insert(0, "> Only the app's code changed in this build: an installed EarBuddy takes it from its next start, with no installer. The installer here is the one of the version that is out.")
  $notes.Insert(0, "> 这一版只改了应用的代码：装着的 EarBuddy 下次启动就运行它，不用重装。这里的安装包是已经发布的那个版本的。")
  $notes.Insert(2, "")
}
$outDir = if ([IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $root $Out }
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$file = Join-Path $outDir "release-notes.md"
[System.IO.File]::WriteAllText($file, (($notes -join "`n").Trim() + "`n"), (New-Object System.Text.UTF8Encoding($false)))
"$file"
