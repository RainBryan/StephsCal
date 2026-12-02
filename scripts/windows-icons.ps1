# Saves this PC's own File Explorer icon (24 px, the taskbar size) as a PNG for
# the README screenshots' taskbar: docs/screenshots/source/icons/. It's
# Windows' artwork, so it stays local (the source folder is in .gitignore);
# only the finished screenshots are committed. capture-screenshots.ps1 runs this first.
param([string]$Out = (Join-Path $PSScriptRoot "..\docs\screenshots\source\icons"), [int]$Size = 24)

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class FileIcons {
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHDefExtractIconW(string file, int index, uint flags, out IntPtr large, out IntPtr small, uint size);
  [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr h);
  public static IntPtr Get(string file, int index, int size) {
    IntPtr large, small;
    return SHDefExtractIconW(file, index, 0, out large, out small, (uint)size) == 0 ? large : IntPtr.Zero;
  }
}
"@

New-Item -ItemType Directory -Force $Out | Out-Null
function Save-Icon([string]$Name, [string]$File, [int]$Index) {
  $h = [FileIcons]::Get($File, $Index, $Size)
  if ($h -eq [IntPtr]::Zero) { "$Name FAILED"; return }
  $bmp = [System.Drawing.Icon]::FromHandle($h).ToBitmap()
  $bmp.Save((Join-Path $Out "$Name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  [FileIcons]::DestroyIcon($h) | Out-Null
  "icon $Name"
}

Save-Icon "file-explorer" "$env:windir\explorer.exe" 0
