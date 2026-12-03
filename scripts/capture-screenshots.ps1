# Captures the README screenshots from shots.html (made-up sample data only).
# 1. npm run dev         (serves http://localhost:1420)
# 2. powershell -File scripts/capture-screenshots.ps1
# Writes PNGs to docs/screenshots/. Needs Microsoft Edge (built into Windows 11).
#
# Optional local pictures in docs/screenshots/source/ (not in git):
#   wallpaper.jpg  the desktop wallpaper (any size; cropped to fill each shot).
#                  The README's is "Mount Fuji" by Clay Banks on Unsplash.
#   icons/         Windows' own File Explorer icon for the taskbar, saved by
#                  windows-icons.ps1 (run below)
# Without them the shots use the drawn sample wallpaper and a drawn folder.
# Every shot is at 12:05 AM on October 19, 2026 (src/preview/fakeNow.ts).
param(
  [string]$Base = "http://localhost:1420/shots.html",
  [string]$Out = (Join-Path $PSScriptRoot "..\docs\screenshots"),
  [string[]]$Only = @()
)

$edge = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw "Microsoft Edge wasn't found." }
New-Item -ItemType Directory -Force $Out | Out-Null
$Out = (Resolve-Path $Out).Path
& (Join-Path $PSScriptRoot "windows-icons.ps1") | Out-Null

# name, width, height, dark mode
$shots = @(
  @("hero", 1920, 1080, $false),
  @("gallery", 1600, 760, $false),
  @("themes", 1600, 620, $false),
  @("cute", 1600, 640, $false),
  @("more-themes", 1600, 820, $false),
  @("social", 1280, 640, $false),
  @("combos", 1600, 640, $false),
  @("details", 1100, 620, $false),
  @("settings-calendars", 1160, 780, $true),
  @("settings-widgets", 1160, 780, $true),
  @("settings-appearance", 1160, 780, $true)
)

# A throwaway browser profile, so nothing touches the user's own Edge profile.
$tempProfile = Join-Path ([IO.Path]::GetTempPath()) "stephscal-shots-profile"

foreach ($s in $shots) {
  $name, $w, $h, $dark = $s
  if ($Only.Count -and $Only -notcontains $name) { continue }
  $file = Join-Path $Out "$name.png"
  $flags = @(
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
    "--user-data-dir=`"$tempProfile`"", "--window-size=$w,$h", "--force-device-scale-factor=1",
    "--virtual-time-budget=6000", "--screenshot=`"$file`""
  )
  # Reports "dark" to prefers-color-scheme (doesn't recolor the page).
  if ($dark) { $flags += "--force-dark-mode" }
  $flags += "$Base`?shot=$name"
  Start-Process $edge -ArgumentList $flags -Wait -WindowStyle Hidden
  if (Test-Path $file) { "{0,-22} {1}x{2}  {3:N0} KB" -f $name, $w, $h, ((Get-Item $file).Length / 1KB) } else { "$name FAILED" }
}
Remove-Item $tempProfile -Recurse -Force -ErrorAction SilentlyContinue

# Smaller files for the README (lossless), if Python with Pillow is installed.
$py = Get-Command python -ErrorAction SilentlyContinue
if ($py) {
  python -c "import sys,glob,os`nfrom PIL import Image`nfor f in glob.glob(os.path.join(sys.argv[1],'*.png')):`n  Image.open(f).convert('RGB').save(f, optimize=True)" $Out 2>$null
  if ($LASTEXITCODE -eq 0) { "optimized" }
}
