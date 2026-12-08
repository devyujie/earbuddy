# Puts what the OTA badge's files say now (.github/badges) on main, as the Actions do after a Release or a
# package: a commit of those files alone, made over the main of the moment, whoever moved it since the run began.
# Nothing is committed where the badge says what it said.
param([Parameter(Mandatory = $true)][string]$Message)
git add .github/badges
if ($LASTEXITCODE -ne 0) { throw "The badge's files could not be added ($LASTEXITCODE)" }
git diff --cached --quiet
if ($LASTEXITCODE -eq 0) {
  Write-Host "The badge says what it said: nothing to put on main."
  exit 0
}
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git commit -m $Message
if ($LASTEXITCODE -ne 0) { throw "The badge's files could not be committed ($LASTEXITCODE)" }
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw "main could not be fetched ($LASTEXITCODE)" }
git rebase origin/main
if ($LASTEXITCODE -ne 0) { throw "The commit could not be put over main ($LASTEXITCODE)" }
git push origin "HEAD:refs/heads/main"
if ($LASTEXITCODE -ne 0) { throw "The commit could not be pushed ($LASTEXITCODE)" }
