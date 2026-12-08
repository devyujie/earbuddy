# Writes the four files behind the README's badge of the OTA (.github/badges/ota.<language>.json): what
# shields.io shows for an endpoint badge, one file for each language of the READMEs.
#
# The badge says which package of the code is out for the version that is installed
# (`ota-badge.ps1 -Version 1.2.0 -Build 4`), or that there is none yet (`-None`), as right after a Release:
# an app runs a package only when its build is higher than its own, and an app just released has the package
# of its own. Put on main afterwards (`badge-commit.ps1 -Message "..."`).
param(
  [string]$Version,
  [int]$Build,
  [switch]$None,
  [string]$Out = ".github/badges"
)
if (-not $None -and (-not $Version -or $Build -le 0)) { throw "Say the version and the build, or -None." }

# What the badge says, in the four languages of the READMEs: its name, the word for no package yet, and the word for a build.
$words = @{
  "zh" = @{ label = "热更新"; none = "暂无"; build = "构建" }
  "en" = @{ label = "OTA update"; none = "None"; build = "build" }
  "ja" = @{ label = "OTA 更新"; none = "なし"; build = "ビルド" }
  "ko" = @{ label = "OTA 업데이트"; none = "없음"; build = "빌드" }
}
# The folder is relative to where the script is run from (the root of the repository in a workflow), or a path of its own.
$folder = if ([IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path (Get-Location).ProviderPath $Out }
New-Item -ItemType Directory -Force -Path $folder | Out-Null
# UTF-8 without a byte order mark: shields.io reads these from the repository as they are.
$utf8 = New-Object Text.UTF8Encoding $false
$said = ""
foreach ($lang in "zh", "en", "ja", "ko") {
  $word = $words[$lang]
  $badge = [ordered]@{ schemaVersion = 1; label = $word.label; namedLogo = "github"; logoColor = "white" }
  if ($None) {
    $badge.message = $word.none
    $badge.color = "lightgrey"
  } else {
    $badge.message = "v$Version · $($word.build) $Build"
    $badge.color = "blue"
  }
  [IO.File]::WriteAllText((Join-Path $folder "ota.$lang.json"), ($badge | ConvertTo-Json) + [Environment]::NewLine, $utf8)
  $said += "$lang=$($badge.message); "
}
Write-Host "The OTA badge says ($folder): $said"
