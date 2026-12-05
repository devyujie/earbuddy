# Runs a command, and runs it again when it failed because a registry could not be reached, and only then.
#   ./scripts/with-retry.ps1 -Command "nsh check"
#   ./scripts/with-retry.ps1 -Command "nsh test"
#   ./scripts/with-retry.ps1 -Command "./scripts/build-installer.ps1 -Out dist"
# crates.io's index now and then answers 503 for a minute, and cargo gives up on it within
# milliseconds. A failure of any other kind is reported at once: broken code is not compiled five times.
param(
  [int]$Tries = 5,
  [int]$WaitSeconds = 120,
  [Parameter(Mandatory = $true)][string]$Command
)
# What cargo (and curl under it) prints when the registry did not answer.
$unreachable = "spurious network error|failed to get successful HTTP response|failed to download|unable to update registry|error sending request"

for ($attempt = 1; ; $attempt++) {
  $seen = @()
  Invoke-Expression "$Command 2>&1" | Tee-Object -Variable seen | ForEach-Object { "$_" }
  $code = $LASTEXITCODE
  if ($null -eq $code) { $code = 1 }
  if ($code -eq 0) { exit 0 }
  $text = ($seen | ForEach-Object { "$_" }) -join "`n"
  if ($text -notmatch $unreachable -or $attempt -ge $Tries) { exit $code }
  Write-Host "A registry could not be reached (attempt $attempt of $Tries): trying again in $WaitSeconds seconds."
  Start-Sleep -Seconds $WaitSeconds
}
