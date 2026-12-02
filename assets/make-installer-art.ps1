# Draws the installer artwork (24-bit BMPs, the format the Windows installer needs):
#   installer-sidebar.bmp  164x314  Welcome and Finish pages
#   installer-header.bmp   150x57   top of the other pages
# Run from the project root:  powershell -File assets/make-installer-art.ps1
param([string]$Out = (Join-Path $PSScriptRoot ""))
Add-Type -AssemblyName System.Drawing

$icon = [System.Drawing.Image]::FromFile((Resolve-Path (Join-Path $PSScriptRoot "..\src-tauri\icons\icon.png")))
$blue = [System.Drawing.Color]::FromArgb(124, 201, 244)
$pink = [System.Drawing.Color]::FromArgb(247, 169, 196)
$ink = [System.Drawing.Color]::FromArgb(27, 31, 39)

function Save24($bmp, $path) {
  # Re-draw into a 24-bit bitmap: NSIS can't show 32-bit BMPs.
  $flat = New-Object System.Drawing.Bitmap $bmp.Width, $bmp.Height, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($flat)
  $g.DrawImage($bmp, 0, 0, $bmp.Width, $bmp.Height)
  $g.Dispose()
  $flat.Save($path, [System.Drawing.Imaging.ImageFormat]::Bmp)
  $flat.Dispose()
}

function Hq($g) {
  $g.SmoothingMode = "HighQuality"
  $g.InterpolationMode = "HighQualityBicubic"
  $g.TextRenderingHint = "AntiAliasGridFit"
}

# ---- Sidebar: baby blue to baby pink, icon, name, tagline ----
$w = 164; $h = 314
$side = New-Object System.Drawing.Bitmap $w, $h
$g = [System.Drawing.Graphics]::FromImage($side); Hq $g
$rect = New-Object System.Drawing.Rectangle 0, 0, $w, $h
$grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $blue, $pink, 90
$g.FillRectangle($grad, $rect)
# soft glow behind the icon
$glow = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(70, 255, 255, 255))
$g.FillEllipse($glow, 22, 34, 120, 120)
$g.DrawImage($icon, 34, 46, 96, 96)
$center = New-Object System.Drawing.StringFormat; $center.Alignment = "Center"
$title = New-Object System.Drawing.Font "Segoe UI Semibold", 17, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$sub = New-Object System.Drawing.Font "Segoe UI", 11, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
$white = [System.Drawing.Brushes]::White
$g.DrawString("StephsCal", $title, $white, (New-Object System.Drawing.RectangleF 0, 160, $w, 26), $center)
$g.DrawString("Calendar widgets`nfor your desktop", $sub, $white, (New-Object System.Drawing.RectangleF 8, 190, ($w - 16), 40), $center)
$g.DrawString("Made for Stephanie", $sub, $white, (New-Object System.Drawing.RectangleF 0, 282, $w, 18), $center)
$g.Dispose()
Save24 $side (Join-Path $Out "installer-sidebar.bmp")

# ---- Header: white with a pastel strip, icon and name ----
$w = 150; $h = 57
$head = New-Object System.Drawing.Bitmap $w, $h
$g = [System.Drawing.Graphics]::FromImage($head); Hq $g
$g.Clear([System.Drawing.Color]::White)
$strip = New-Object System.Drawing.Rectangle 0, ($h - 4), $w, 4
$g.FillRectangle((New-Object System.Drawing.Drawing2D.LinearGradientBrush $strip, $blue, $pink, 0), $strip)
$g.DrawImage($icon, 8, 8, 40, 40)
$name = New-Object System.Drawing.Font "Segoe UI Semibold", 15, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$g.DrawString("StephsCal", $name, (New-Object System.Drawing.SolidBrush $ink), 54, 17)
$g.Dispose()
Save24 $head (Join-Path $Out "installer-header.bmp")

$icon.Dispose()
"written: installer-sidebar.bmp, installer-header.bmp"
