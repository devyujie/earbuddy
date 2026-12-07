# Renders the app's icon: assets/mark.svg drawn as assets/icon.png (1024 by 1024, the
# corners transparent) with Edge in headless mode, then checks what came out. The
# packaged app and the installer take icon.png; mark.svg is its source. The window's
# title bar takes the same picture small, assets/mark@4x.png (scripts\mark-small.ps1).
#   powershell -File scripts\render-icon.ps1
param([string]$Repo = (Split-Path -Parent $PSScriptRoot))
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw "Microsoft Edge was not found; it draws the icon." }
$svg = Join-Path $Repo "assets/mark.svg"
$png = Join-Path $Repo "assets/icon.png"
$profile = Join-Path ([System.IO.Path]::GetTempPath()) ("earbuddy-icon-" + [guid]::NewGuid().ToString("N"))
$out = Join-Path ([System.IO.Path]::GetTempPath()) ("earbuddy-icon-" + [guid]::NewGuid().ToString("N") + ".png")
# The page is the drawing itself, at its own size, over nothing.
$page = Join-Path $profile "icon.html"
New-Item -ItemType Directory -Path $profile | Out-Null
[System.IO.File]::WriteAllText($page, '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent;overflow:hidden}img{display:block;width:1024px;height:1024px}</style><img src="' + ([System.Uri]::new($svg).AbsoluteUri) + '">')
# The default background color is transparent (00 alpha): the corners of the rounded square are nothing.
& $edge --headless=new --disable-gpu --hide-scrollbars --no-first-run --no-default-browser-check "--user-data-dir=$profile" --force-device-scale-factor=1 --window-size=1024,1024 --default-background-color=00000000 --virtual-time-budget=4000 "--screenshot=$out" ([System.Uri]::new($page).AbsoluteUri) 2>$null | Out-Null
$waited = 0
while (-not (Test-Path $out) -and $waited -lt 40) { Start-Sleep -Milliseconds 500; $waited += 500 }
if (-not (Test-Path $out)) { throw "Edge drew nothing in $out" }
Start-Sleep -Milliseconds 500
Copy-Item $out $png -Force
Remove-Item $profile -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $out -Force -ErrorAction SilentlyContinue
Add-Type -AssemblyName System.Drawing
$image = [System.Drawing.Bitmap]::FromFile($png)
$corner = $image.GetPixel(0, 0)
$middle = $image.GetPixel(512, 44)
$size = "$($image.Width)x$($image.Height)"
$image.Dispose()
"$png ($size); the corner is rgba($($corner.A), $($corner.R), $($corner.G), $($corner.B)), the tile's top is rgb($($middle.R), $($middle.G), $($middle.B))"
if ($size -ne "1024x1024" -or $corner.A -ne 0 -or $middle.B -lt 200) { throw "the icon did not come out as drawn" }
# The window's title bar shows the same picture, small: made from what was just drawn.
& (Join-Path $PSScriptRoot "mark-small.ps1") -Repo $Repo
