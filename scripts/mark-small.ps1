# The app's icon as the window's title bar shows it: assets/icon.png at 72 by 72, written as
# assets/mark@4x.png (18 points at four steps a point), so that the mark beside the app's name is the
# picture the taskbar shows, and small enough to stay sharp.
#   powershell -File scripts\mark-small.ps1
# scripts\render-icon.ps1 runs this too, once it has drawn icon.png.
param([string]$Repo = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$from = Join-Path $Repo "assets\icon.png"
$to = Join-Path $Repo "assets\mark@4x.png"
$side = 72
$source = [System.Drawing.Bitmap]::FromFile($from)
$small = New-Object System.Drawing.Bitmap $side, $side, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($small)
try {
  $g.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.DrawImage($source, (New-Object System.Drawing.Rectangle 0, 0, $side, $side), 0, 0, $source.Width, $source.Height, [System.Drawing.GraphicsUnit]::Pixel)
} finally {
  $g.Dispose()
  $source.Dispose()
}
$small.Save($to, [System.Drawing.Imaging.ImageFormat]::Png)
$small.Dispose()
$check = [System.Drawing.Bitmap]::FromFile($to)
$corner = $check.GetPixel(0, 0)
$middle = $check.GetPixel([int]($side / 2), 3)
$size = "$($check.Width)x$($check.Height)"
$check.Dispose()
if ($size -ne "72x72" -or $corner.A -gt 40 -or $middle.B -lt 200) { throw "the small mark did not come out as drawn ($size, corner alpha $($corner.A), top blue $($middle.B))" }
"$to ($size); the corner's alpha is $($corner.A), the tile's top is rgb($($middle.R), $($middle.G), $($middle.B))"
