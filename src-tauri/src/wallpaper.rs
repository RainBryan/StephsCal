//! Reads the monitor list and each monitor's wallpaper through the
//! `IDesktopWallpaper` COM API.
//!
//! In embedded mode the canvas window covers the real wallpaper, so the canvas
//! draws a copy of it underneath the widgets. The image bytes are served to the
//! webview through the `wallpaper` URI scheme (see `lib.rs`).

#![cfg(windows)]

use serde::Serialize;
use windows::Win32::System::Com::{
    CLSCTX_ALL, COINIT_APARTMENTTHREADED, CoCreateInstance, CoInitializeEx, CoTaskMemFree,
};
use windows::Win32::UI::Shell::{
    DWPOS_CENTER, DWPOS_FIT, DWPOS_SPAN, DWPOS_STRETCH, DWPOS_TILE, DesktopWallpaper,
    IDesktopWallpaper,
};
use windows::core::{PCWSTR, PWSTR};

use crate::desktop::PxRect;

/// One connected monitor, as Explorer sees it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Monitor {
    /// Stable device path, used as the monitor's id in settings.
    pub id: String,
    pub rect: PxRect,
    pub primary: bool,
}

/// How the wallpaper image is fitted, plus the fill color behind it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WallpaperInfo {
    /// Current image path, or `None` for a solid color.
    pub path: Option<String>,
    /// One of `center`, `tile`, `stretch`, `fit`, `fill`, `span`.
    pub position: &'static str,
    /// `#rrggbb`
    pub color: String,
    /// A live-wallpaper app (Wallpaper Engine, Lively) is drawing the desktop,
    /// so `path` isn't what's on screen. Liquid glass falls back to classic.
    pub live: bool,
    /// Changes whenever the image file or settings change; used to bust caches.
    pub version: u64,
}

fn api() -> Option<IDesktopWallpaper> {
    unsafe {
        // S_FALSE / RPC_E_CHANGED_MODE are fine: COM is usable on this thread either way.
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        CoCreateInstance(&DesktopWallpaper, None, CLSCTX_ALL).ok()
    }
}

/// Copies and frees a COM-allocated string.
unsafe fn take_pwstr(p: PWSTR) -> Option<String> {
    if p.is_null() {
        return None;
    }
    let s = unsafe { p.to_string() }.ok();
    unsafe { CoTaskMemFree(Some(p.0 as *const _)) };
    s
}

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Lists monitors that are currently attached, in Explorer's order.
pub fn monitors() -> Vec<Monitor> {
    use windows::Win32::Graphics::Gdi::{GetMonitorInfoW, MONITORINFO, MonitorFromPoint, MONITOR_DEFAULTTONULL};
    use windows::Win32::Foundation::POINT;

    let Some(dw) = api() else { return Vec::new() };
    let mut out = Vec::new();
    unsafe {
        let count = dw.GetMonitorDevicePathCount().unwrap_or(0);
        for i in 0..count {
            let Ok(p) = dw.GetMonitorDevicePathAt(i) else { continue };
            let Some(id) = take_pwstr(p) else { continue };
            let w = wide(&id);
            // Detached monitors stay in the list but have no rectangle.
            let Ok(r) = dw.GetMonitorRECT(PCWSTR(w.as_ptr())) else { continue };
            let rect = PxRect::from(r);
            if rect.width <= 0 || rect.height <= 0 {
                continue;
            }
            let hmon = MonitorFromPoint(POINT { x: rect.x + 1, y: rect.y + 1 }, MONITOR_DEFAULTTONULL);
            let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
            let primary = !hmon.is_invalid()
                && GetMonitorInfoW(hmon, &mut info).as_bool()
                && (info.dwFlags & 1) != 0; // MONITORINFOF_PRIMARY
            out.push(Monitor { id, rect, primary });
        }
    }
    if !out.is_empty() && !out.iter().any(|m| m.primary) {
        out[0].primary = true;
    }
    out
}

/// Wallpaper details for one monitor.
pub fn info(monitor_id: &str) -> WallpaperInfo {
    let mut result = WallpaperInfo { path: None, position: "fill", color: "#000000".into(), live: live_wallpaper_running(), version: 0 };
    let Some(dw) = api() else {
        result.version = version_of(&result);
        return result;
    };
    unsafe {
        let w = wide(monitor_id);
        if let Ok(p) = dw.GetWallpaper(PCWSTR(w.as_ptr())) {
            result.path = take_pwstr(p).filter(|s| !s.is_empty());
        }
        if let Ok(pos) = dw.GetPosition() {
            result.position = match pos {
                DWPOS_CENTER => "center",
                DWPOS_TILE => "tile",
                DWPOS_STRETCH => "stretch",
                DWPOS_FIT => "fit",
                DWPOS_SPAN => "span",
                _ => "fill", // DWPOS_FILL and anything newer
            };
        }
        if let Ok(c) = dw.GetBackgroundColor() {
            let c = c.0; // 0x00BBGGRR
            result.color = format!("#{:02x}{:02x}{:02x}", c & 0xff, (c >> 8) & 0xff, (c >> 16) & 0xff);
        }
    }
    result.version = version_of(&result);
    result
}

fn version_of(info: &WallpaperInfo) -> u64 {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    info.path.hash(&mut h);
    info.position.hash(&mut h);
    info.color.hash(&mut h);
    info.live.hash(&mut h);
    if let Some(meta) = info.path.as_ref().and_then(|p| std::fs::metadata(p).ok()) {
        meta.len().hash(&mut h);
        if let Ok(t) = meta.modified() {
            t.hash(&mut h);
        }
    }
    h.finish()
}

/// Whether a live-wallpaper app is showing a wallpaper: Wallpaper Engine's
/// renderer (`wallpaper32/64.exe`) or one of Lively's players.
fn live_wallpaper_running() -> bool {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS};
    let mut found = false;
    unsafe {
        let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return false };
        let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        if Process32FirstW(snap, &mut e).is_ok() {
            loop {
                let len = e.szExeFile.iter().position(|&c| c == 0).unwrap_or(e.szExeFile.len());
                if is_live_wallpaper_exe(&String::from_utf16_lossy(&e.szExeFile[..len])) {
                    found = true;
                    break;
                }
                if Process32NextW(snap, &mut e).is_err() {
                    break;
                }
            }
        }
        let _ = CloseHandle(snap);
    }
    found
}

pub fn is_live_wallpaper_exe(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    n == "wallpaper32.exe" || n == "wallpaper64.exe" || n.starts_with("lively.player")
}

/// Guesses an image MIME type from its first bytes. Windows Spotlight and
/// "TranscodedWallpaper" files have no extension, so the name can't be trusted.
pub fn sniff_mime(bytes: &[u8]) -> &'static str {
    match bytes {
        [0xFF, 0xD8, 0xFF, ..] => "image/jpeg",
        [0x89, b'P', b'N', b'G', ..] => "image/png",
        [b'B', b'M', ..] => "image/bmp",
        [b'G', b'I', b'F', ..] => "image/gif",
        [b'R', b'I', b'F', b'F', _, _, _, _, b'W', b'E', b'B', b'P', ..] => "image/webp",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::{is_live_wallpaper_exe, sniff_mime};

    #[test]
    fn spots_live_wallpaper_apps() {
        assert!(is_live_wallpaper_exe("wallpaper64.exe"));
        assert!(is_live_wallpaper_exe("Wallpaper32.EXE"));
        assert!(is_live_wallpaper_exe("Lively.PlayerWebView2.exe"));
        assert!(!is_live_wallpaper_exe("Lively.exe"));
        assert!(!is_live_wallpaper_exe("explorer.exe"));
    }

    #[test]
    fn sniffs_common_formats() {
        assert_eq!(sniff_mime(&[0xFF, 0xD8, 0xFF, 0xE0]), "image/jpeg");
        assert_eq!(sniff_mime(b"\x89PNG\r\n"), "image/png");
        assert_eq!(sniff_mime(b"BM...."), "image/bmp");
        assert_eq!(sniff_mime(b"RIFF\0\0\0\0WEBPVP8 "), "image/webp");
        assert_eq!(sniff_mime(b"nope"), "application/octet-stream");
        assert_eq!(sniff_mime(b""), "application/octet-stream");
    }
}
