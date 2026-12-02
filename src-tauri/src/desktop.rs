//! Win32 helpers for placing canvas windows on the desktop.
//!
//! Two placement strategies:
//! - **Embedded**: the canvas window is re-parented into the desktop's wallpaper
//!   `WorkerW`, which sits *behind* the desktop icons (`SHELLDLL_DefView`). Clicks
//!   go to the icons, so widgets are view-only unless edit mode is on.
//! - **Floating**: a normal top-level window kept at the bottom of the z-order.
//!   It is above the icons, so it is made click-through everywhere except over
//!   widgets.
//!
//! Embedding relies on undocumented Explorer behavior (message `0x052C`). The
//! window layout changed in Windows 11 24H2 (the `WorkerW` became a child of
//! `Progman`), so both layouts are handled, and callers must fall back to
//! floating mode when [`find_wallpaper_host`] returns `None`.

#![cfg(windows)]

use windows::Win32::Foundation::{HWND, LPARAM, POINT, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::{
    RDW_ALLCHILDREN, RDW_ERASE, RDW_INVALIDATE, RDW_UPDATENOW, RedrawWindow, ScreenToClient,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, FindWindowExW, FindWindowW, GWL_STYLE, GetParent, GetWindowLongPtrW,
    HWND_TOPMOST, IsWindow, SMTO_NORMAL, SWP_NOACTIVATE, SWP_NOZORDER, SWP_SHOWWINDOW,
    SendMessageTimeoutW, SetParent, SetWindowLongPtrW, SetWindowPos, WS_CHILD, WS_POPUP,
};
use windows::core::{BOOL, w};

/// Raw HWND value that can be stored in shared state and sent across threads.
pub type RawHwnd = isize;

fn to_hwnd(raw: RawHwnd) -> HWND {
    HWND(raw as *mut _)
}

/// Screen rectangle in physical pixels (virtual-screen coordinates).
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct PxRect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

impl From<RECT> for PxRect {
    fn from(r: RECT) -> Self {
        PxRect { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }
    }
}

/// Finds (and if needed asks Explorer to create) the window that draws the
/// wallpaper behind the desktop icons. Returns `None` if the shell layout is
/// not one we recognize.
pub fn find_wallpaper_host() -> Option<RawHwnd> {
    unsafe {
        let progman = FindWindowW(w!("Progman"), None).ok()?;

        // Ask Progman to spawn the wallpaper WorkerW. Harmless if it exists already.
        let _ = SendMessageTimeoutW(progman, 0x052C, WPARAM(0), LPARAM(0), SMTO_NORMAL, 1000, None);
        let _ = SendMessageTimeoutW(progman, 0x052C, WPARAM(0xD), LPARAM(1), SMTO_NORMAL, 1000, None);

        // Windows 11 24H2+: icons (DefView) and the WorkerW are both children of Progman.
        if FindWindowExW(Some(progman), None, w!("SHELLDLL_DefView"), None).is_ok() {
            if let Ok(worker) = FindWindowExW(Some(progman), None, w!("WorkerW"), None) {
                return Some(worker.0 as RawHwnd);
            }
            return None;
        }

        // Older layout: the top-level window that owns DefView is followed by the
        // WorkerW that paints the wallpaper.
        let mut found: RawHwnd = 0;
        unsafe extern "system" fn enum_proc(top: HWND, lparam: LPARAM) -> BOOL {
            unsafe {
                if FindWindowExW(Some(top), None, w!("SHELLDLL_DefView"), None).is_ok()
                    && let Ok(worker) = FindWindowExW(None, Some(top), w!("WorkerW"), None) {
                        *(lparam.0 as *mut RawHwnd) = worker.0 as RawHwnd;
                        return BOOL(0); // stop
                    }
                BOOL(1)
            }
        }
        let _ = EnumWindows(Some(enum_proc), LPARAM(&mut found as *mut RawHwnd as isize));
        (found != 0).then_some(found)
    }
}

/// True if `host` is still a live window and `window` is still its child.
/// Becomes false when Explorer restarts.
pub fn is_still_embedded(window: RawHwnd, host: RawHwnd) -> bool {
    unsafe {
        if !IsWindow(Some(to_hwnd(host))).as_bool() {
            return false;
        }
        matches!(GetParent(to_hwnd(window)), Ok(p) if p.0 as RawHwnd == host)
    }
}

/// Re-parents `window` into the wallpaper host and positions it over `monitor`.
/// With `layered`, the window gets `WS_EX_LAYERED` so it can be composited
/// with transparency over sibling windows (e.g. live-wallpaper apps).
pub fn embed(window: RawHwnd, host: RawHwnd, monitor: PxRect, layered: bool) -> windows::core::Result<()> {
    use windows::Win32::Foundation::COLORREF;
    use windows::Win32::UI::WindowsAndMessaging::{GWL_EXSTYLE, LWA_ALPHA, SetLayeredWindowAttributes, WS_EX_LAYERED};
    unsafe {
        let hwnd = to_hwnd(window);
        let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
        SetWindowLongPtrW(hwnd, GWL_STYLE, (style & !(WS_POPUP.0 as isize)) | WS_CHILD.0 as isize);
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        if layered {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED.0 as isize);
            SetLayeredWindowAttributes(hwnd, COLORREF(0), 255, LWA_ALPHA)?;
        } else {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex & !(WS_EX_LAYERED.0 as isize));
        }
        SetParent(hwnd, Some(to_hwnd(host)))?;

        let mut origin = POINT { x: monitor.x, y: monitor.y };
        let _ = ScreenToClient(to_hwnd(host), &mut origin);
        SetWindowPos(
            hwnd,
            None,
            origin.x,
            origin.y,
            monitor.width,
            monitor.height,
            SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW,
        )
    }
}

/// Turns `window` back into a top-level popup covering `monitor`.
/// With `topmost`, it is raised above every other window (used for edit mode).
pub fn detach(window: RawHwnd, monitor: PxRect, topmost: bool) -> windows::core::Result<()> {
    unsafe {
        let hwnd = to_hwnd(window);
        let was_child = GetParent(hwnd).is_ok();
        if was_child {
            SetParent(hwnd, None)?;
        }
        let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
        SetWindowLongPtrW(hwnd, GWL_STYLE, (style & !(WS_CHILD.0 as isize)) | WS_POPUP.0 as isize);
        SetWindowPos(
            hwnd,
            if topmost { Some(HWND_TOPMOST) } else { None },
            monitor.x,
            monitor.y,
            monitor.width,
            monitor.height,
            if topmost { SWP_SHOWWINDOW } else { SWP_SHOWWINDOW | SWP_NOZORDER },
        )
    }
}

/// Moves and sizes a top-level window without changing its z-order or focus.
pub fn move_to(window: RawHwnd, rect: PxRect) {
    unsafe {
        let _ = SetWindowPos(to_hwnd(window), None, rect.x, rect.y, rect.width, rect.height, SWP_NOZORDER | SWP_NOACTIVATE);
    }
}

/// Clears the topmost flag set by [`detach`] with `topmost = true`.
pub fn clear_topmost(window: RawHwnd) {
    use windows::Win32::UI::WindowsAndMessaging::{HWND_NOTOPMOST, SWP_NOMOVE, SWP_NOSIZE};
    unsafe {
        let _ = SetWindowPos(
            to_hwnd(window),
            Some(HWND_NOTOPMOST),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

/// Asks Explorer to repaint the wallpaper, so nothing we drew is left behind
/// after our windows close.
pub fn repaint_wallpaper(host: Option<RawHwnd>) {
    unsafe {
        let flags = RDW_INVALIDATE | RDW_ERASE | RDW_ALLCHILDREN | RDW_UPDATENOW;
        if let Some(h) = host {
            let _ = RedrawWindow(Some(to_hwnd(h)), None, None, flags);
        }
        if let Ok(progman) = FindWindowW(w!("Progman"), None) {
            let _ = RedrawWindow(Some(progman), None, None, flags);
        }
    }
}

/// Moves a window to just above the bottom of the z-order (used so a front
/// canvas sits above a floating back canvas).
pub fn raise_above_bottom(window: RawHwnd) {
    use windows::Win32::UI::WindowsAndMessaging::{HWND_BOTTOM, SWP_NOMOVE, SWP_NOSIZE};
    unsafe {
        let _ = SetWindowPos(to_hwnd(window), Some(HWND_BOTTOM), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    }
}

/// Desktop windows: the wallpaper/icons layer and the taskbars.
const DESKTOP_CLASSES: [&str; 4] = ["Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd"];

fn is_desktop_or_ours(hwnd: HWND, ours: &[RawHwnd]) -> bool {
    use windows::Win32::UI::WindowsAndMessaging::{GA_ROOT, GetAncestor, GetClassNameW};
    unsafe {
        let root = GetAncestor(hwnd, GA_ROOT);
        let root = if root.0.is_null() { hwnd } else { root };
        if ours.contains(&(root.0 as RawHwnd)) {
            return true;
        }
        let mut buf = [0u16; 64];
        let n = GetClassNameW(root, &mut buf);
        let class = String::from_utf16_lossy(&buf[..n.max(0) as usize]);
        DESKTOP_CLASSES.contains(&class.as_str())
    }
}

/// What the user is doing, for pets. `None` when the cursor is over an app
/// window (pets behind it are out of sight). Otherwise whether the user is
/// "on the desktop": the desktop or the taskbar has focus, not an app.
pub fn pointer_view(x: i32, y: i32, ours: &[RawHwnd]) -> Option<bool> {
    use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, WindowFromPoint};
    unsafe {
        let under = WindowFromPoint(POINT { x, y });
        if under.0.is_null() || !is_desktop_or_ours(under, ours) {
            return None;
        }
        let front = GetForegroundWindow();
        Some(front.0.is_null() || is_desktop_or_ours(front, ours))
    }
}

/// What covers a monitor: an app full screen on it, or windows over its
/// whole desktop (maximized; full screen counts too).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Cover {
    pub fullscreen: bool,
    pub covered: bool,
}

fn contains(outer: &RECT, inner: &RECT) -> bool {
    outer.left <= inner.left && outer.top <= inner.top && outer.right >= inner.right && outer.bottom >= inner.bottom
}

fn to_rect(r: PxRect) -> RECT {
    RECT { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height }
}

/// A monitor's desktop without the taskbar.
fn work_area(monitor: PxRect) -> RECT {
    use windows::Win32::Graphics::Gdi::{GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromPoint};
    let full = to_rect(monitor);
    unsafe {
        let center = POINT { x: monitor.x + monitor.width / 2, y: monitor.y + monitor.height / 2 };
        let hmon = MonitorFromPoint(center, MONITOR_DEFAULTTONEAREST);
        let mut info = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
        if GetMonitorInfoW(hmon, &mut info).as_bool() { info.rcWork } else { full }
    }
}

/// Rectangles of the app windows someone could be looking at: visible, not
/// minimized, not cloaked (another virtual desktop, suspended apps), not
/// click-through overlays or tool windows, not ours and not the desktop.
fn app_window_rects(ours: &[RawHwnd]) -> Vec<RECT> {
    use windows::Win32::Graphics::Dwm::{DWMWA_CLOAKED, DwmGetWindowAttribute};
    use windows::Win32::UI::WindowsAndMessaging::{
        GWL_EXSTYLE, GetWindowRect, IsIconic, IsWindowVisible, WS_EX_TOOLWINDOW, WS_EX_TRANSPARENT,
    };

    struct Found<'a> {
        ours: &'a [RawHwnd],
        rects: Vec<RECT>,
    }
    unsafe extern "system" fn each(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let found = unsafe { &mut *(lparam.0 as *mut Found) };
        unsafe {
            if !IsWindowVisible(hwnd).as_bool() || IsIconic(hwnd).as_bool() || is_desktop_or_ours(hwnd, found.ours) {
                return BOOL(1);
            }
            let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
            if ex & (WS_EX_TOOLWINDOW.0 | WS_EX_TRANSPARENT.0) != 0 {
                return BOOL(1);
            }
            let mut cloaked: u32 = 0;
            let ok = DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, &mut cloaked as *mut u32 as *mut _, 4).is_ok();
            if ok && cloaked != 0 {
                return BOOL(1);
            }
            let mut r = RECT::default();
            if GetWindowRect(hwnd, &mut r).is_ok() && r.right > r.left && r.bottom > r.top {
                found.rects.push(r);
            }
        }
        BOOL(1)
    }
    let mut found = Found { ours, rects: Vec::new() };
    unsafe {
        let _ = EnumWindows(Some(each), LPARAM(&mut found as *mut Found as isize));
    }
    found.rects
}

/// For each monitor: is an app full screen on it, and is its desktop covered?
pub fn monitor_covers(monitors: &[PxRect], ours: &[RawHwnd]) -> Vec<Cover> {
    let windows = app_window_rects(ours);
    monitors
        .iter()
        .map(|m| {
            let full = to_rect(*m);
            let work = work_area(*m);
            Cover {
                fullscreen: windows.iter().any(|w| contains(w, &full)),
                covered: windows.iter().any(|w| contains(w, &work)),
            }
        })
        .collect()
}

/// How long since the last mouse or keyboard input.
pub fn idle_for() -> std::time::Duration {
    use windows::Win32::System::SystemInformation::GetTickCount;
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    unsafe {
        let mut info = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
        if !GetLastInputInfo(&mut info).as_bool() {
            return std::time::Duration::ZERO;
        }
        std::time::Duration::from_millis(GetTickCount().wrapping_sub(info.dwTime) as u64)
    }
}

/// The PC is locked (or on another secure screen): we can't open the input desktop.
pub fn session_locked() -> bool {
    use windows::Win32::System::StationsAndDesktops::{CloseDesktop, DESKTOP_CONTROL_FLAGS, DESKTOP_SWITCHDESKTOP, OpenInputDesktop};
    unsafe {
        match OpenInputDesktop(DESKTOP_CONTROL_FLAGS(0), false, DESKTOP_SWITCHDESKTOP) {
            Ok(desk) => {
                let _ = CloseDesktop(desk);
                false
            }
            Err(_) => true,
        }
    }
}

/// Windows battery saver is on.
pub fn battery_saver_on() -> bool {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    unsafe {
        let mut status = SYSTEM_POWER_STATUS::default();
        GetSystemPowerStatus(&mut status).is_ok() && status.SystemStatusFlag == 1
    }
}

/// A hidden window that owns every widget window. Windows keeps owned
/// windows off the taskbar and out of Alt+Tab, and Task Manager then lists
/// StephsCal under background processes (unless Settings is open). Tauri
/// rewrites a window's extended style whenever it changes something, so a
/// tool-window flag alone doesn't last; the owner does. Made on the main thread.
fn widget_owner() -> Option<HWND> {
    use std::sync::OnceLock;
    use windows::Win32::UI::WindowsAndMessaging::{CreateWindowExW, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW};
    static OWNER: OnceLock<RawHwnd> = OnceLock::new();
    let raw = *OWNER.get_or_init(|| unsafe {
        CreateWindowExW(WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, w!("STATIC"), w!("StephsCal widget owner"), WS_POPUP, 0, 0, 0, 0, None, None, None, None)
            .map(|h| h.0 as RawHwnd)
            .unwrap_or(0)
    });
    (raw != 0).then(|| to_hwnd(raw))
}

/// Makes a top-level widget window a background window: owned by the hidden
/// widget owner and marked as a tool window. Call on the main thread, and
/// again after it leaves the desktop (un-embedding clears the owner).
pub fn make_tool_window(window: RawHwnd) {
    use windows::Win32::UI::WindowsAndMessaging::{
        GWL_EXSTYLE, GWLP_HWNDPARENT, SWP_FRAMECHANGED, SWP_NOMOVE, SWP_NOSIZE, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
    };
    unsafe {
        let hwnd = to_hwnd(window);
        // Children of the desktop (embedded) have no owner to set.
        if GetParent(hwnd).is_ok() && GetWindowLongPtrW(hwnd, GWL_STYLE) & WS_CHILD.0 as isize != 0 {
            return;
        }
        if let Some(owner) = widget_owner() {
            SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, owner.0 as isize);
        }
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let want = (ex | WS_EX_TOOLWINDOW.0 as isize) & !(WS_EX_APPWINDOW.0 as isize);
        if want != ex {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, want);
            let _ = SetWindowPos(hwnd, None, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
        }
    }
}
