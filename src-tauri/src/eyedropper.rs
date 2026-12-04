//! Pick a color from anywhere on the screen: the wallpaper, a web page, any app.
//!
//! A nearly invisible window covers every monitor so the pointer becomes a
//! crosshair and clicks don't reach the apps underneath. A small loupe follows
//! the pointer with the pixels around it magnified and the color's hex code.
//! Click (or Enter) picks; Esc or a right-click stops. Both windows are left out
//! of screen captures, so the colors read are the real ones underneath. Runs on
//! its own thread with its own message loop; only native windows, no webviews.
//! Nothing is saved or sent anywhere: only the one picked color goes back to the UI.

use std::sync::atomic::{AtomicBool, Ordering};

static PICKING: AtomicBool = AtomicBool::new(false);

/// Lets the user pick a color from the screen; `#rrggbb`, or null when they
/// stop with Esc (or a picker is already open). `hint` is the translated
/// "Click to pick, Esc to stop" shown in the loupe.
#[tauri::command]
pub async fn pick_screen_color(hint: Option<String>) -> Result<Option<String>, String> {
    if PICKING.swap(true, Ordering::SeqCst) {
        return Ok(None);
    }
    let hint = hint.unwrap_or_default();
    let picked = tauri::async_runtime::spawn_blocking(move || imp::pick(&hint)).await.ok().flatten();
    PICKING.store(false, Ordering::SeqCst);
    Ok(picked.map(hex))
}

/// 0x00RRGGBB -> "#rrggbb".
pub fn hex(rgb: u32) -> String {
    format!("#{:06x}", rgb & 0xff_ffff)
}

/// Where the loupe goes: below and right of the pointer, flipped to the other
/// side when it would leave the monitor (`area`: left, top, right, bottom).
pub fn loupe_spot(x: i32, y: i32, w: i32, h: i32, gap: i32, area: (i32, i32, i32, i32)) -> (i32, i32) {
    let (left, top, right, bottom) = area;
    let lx = if x + gap + w <= right { x + gap } else { x - gap - w };
    let ly = if y + gap + h <= bottom { y + gap } else { y - gap - h };
    (lx.clamp(left, (right - w).max(left)), ly.clamp(top, (bottom - h).max(top)))
}

#[cfg(not(windows))]
mod imp {
    pub fn pick(_hint: &str) -> Option<u32> {
        None
    }
}

#[cfg(windows)]
mod imp {
    use super::loupe_spot;
    use std::cell::RefCell;
    use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, POINT, RECT, WPARAM};
    use windows::Win32::Graphics::Gdi::{
        BI_RGB, BITMAPINFO, BITMAPINFOHEADER, BeginPaint, BitBlt, CAPTUREBLT, CLEARTYPE_QUALITY, CreateCompatibleBitmap, CreateCompatibleDC, CreateFontIndirectW,
        CreateRoundRectRgn, CreateSolidBrush, DIB_RGB_COLORS, DT_CENTER, DT_END_ELLIPSIS, DT_LEFT, DT_SINGLELINE, DT_VCENTER, DeleteDC, DeleteObject, DrawTextW,
        EndPaint, FillRect, FrameRect, GetDC, GetDIBits, GetMonitorInfoW, HDC, HGDIOBJ, InvalidateRect, LOGFONTW, MONITOR_DEFAULTTONEAREST, MONITORINFO,
        MonitorFromPoint, PAINTSTRUCT, ROP_CODE, ReleaseDC, SRCCOPY, SelectObject, SetBkMode, SetTextColor, SetWindowRgn, TRANSPARENT,
    };
    use windows::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI};
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetKeyState, MOD_NOREPEAT, RegisterHotKey, ReleaseCapture, SetCapture, SetFocus, UnregisterHotKey, VK_DOWN, VK_ESCAPE, VK_LEFT, VK_RETURN, VK_RIGHT,
        VK_SHIFT, VK_SPACE, VK_UP,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetCursorPos, GetMessageW, GetSystemMetrics, HWND_TOPMOST, IDC_CROSS, LWA_ALPHA,
        LoadCursorW, MSG, PostQuitMessage, RegisterClassExW, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN, SW_SHOWNOACTIVATE,
        SWP_NOACTIVATE, SWP_SHOWWINDOW, SetCursorPos, SetForegroundWindow, SetLayeredWindowAttributes, SetWindowDisplayAffinity, SetWindowPos, ShowWindow,
        TranslateMessage, WDA_EXCLUDEFROMCAPTURE, WM_CLOSE, WM_ERASEBKGND, WM_HOTKEY, WM_KEYDOWN, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MOUSEMOVE, WM_PAINT,
        WM_RBUTTONDOWN, WM_RBUTTONUP, WNDCLASSEXW, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_EX_TRANSPARENT, WS_POPUP,
    };
    use windows::core::{PCWSTR, w};

    /// Pixels shown around the pointer (odd, so one sits in the middle).
    const GRID: i32 = 11;
    /// Size of one magnified pixel, at 100% scaling.
    const CELL: i32 = 12;
    const PAD: i32 = 8;
    const TEXT_ROW: i32 = 24;
    const HINT_ROW: i32 = 18;
    const GAP: i32 = 24;
    const ESC_HOTKEY: i32 = 0x5c01;

    struct Picker {
        overlay: HWND,
        loupe: HWND,
        /// 0x00RRGGBB, row by row, the pointer's pixel in the middle.
        pixels: Vec<u32>,
        scale: f32,
        /// Picked on button down, finished on button up (so the release
        /// doesn't land in the app underneath).
        pressed: Option<u32>,
        done: Option<Option<u32>>,
        hint: Vec<u16>,
    }

    thread_local! {
        static PICKER: RefCell<Option<Picker>> = const { RefCell::new(None) };
    }

    fn with<R>(f: impl FnOnce(&mut Picker) -> R) -> Option<R> {
        PICKER.with(|p| p.try_borrow_mut().ok().and_then(|mut p| p.as_mut().map(f)))
    }

    fn center(p: &Picker) -> u32 {
        p.pixels.get((GRID * GRID / 2) as usize).copied().unwrap_or(0)
    }

    fn finish(result: Option<u32>) {
        with(|p| {
            if p.done.is_none() {
                p.done = Some(result);
            }
        });
        unsafe { PostQuitMessage(0) };
    }

    /// Reads the pixels around `pt` straight from the screen.
    fn sample(pt: POINT) -> Vec<u32> {
        let mut out = vec![0u32; (GRID * GRID) as usize];
        unsafe {
            let screen = GetDC(None);
            if screen.is_invalid() {
                return out;
            }
            let mem = CreateCompatibleDC(Some(screen));
            let bmp = CreateCompatibleBitmap(screen, GRID, GRID);
            let old = SelectObject(mem, HGDIOBJ(bmp.0));
            let _ = BitBlt(mem, 0, 0, GRID, GRID, Some(screen), pt.x - GRID / 2, pt.y - GRID / 2, ROP_CODE(SRCCOPY.0 | CAPTUREBLT.0));
            SelectObject(mem, old);
            let mut info = BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: GRID,
                    biHeight: -GRID,
                    biPlanes: 1,
                    biBitCount: 32,
                    biCompression: BI_RGB.0,
                    ..Default::default()
                },
                ..Default::default()
            };
            GetDIBits(mem, bmp, 0, GRID as u32, Some(out.as_mut_ptr().cast()), &mut info, DIB_RGB_COLORS);
            let _ = DeleteObject(HGDIOBJ(bmp.0));
            let _ = DeleteDC(mem);
            ReleaseDC(None, screen);
        }
        for px in &mut out {
            *px &= 0xff_ffff;
        }
        out
    }

    fn loupe_size(scale: f32) -> (i32, i32) {
        let s = |v: i32| (v as f32 * scale).round() as i32;
        let w = s(GRID * CELL + PAD * 2);
        (w, s(GRID * CELL + PAD * 2 + TEXT_ROW + HINT_ROW))
    }

    /// Samples under the pointer and moves the loupe beside it.
    fn update() {
        let mut pt = POINT::default();
        if unsafe { GetCursorPos(&mut pt) }.is_err() {
            return;
        }
        let pixels = sample(pt);
        let (area, scale) = unsafe {
            let monitor = MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST);
            let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
            let _ = GetMonitorInfoW(monitor, &mut info);
            let (mut dx, mut dy) = (96u32, 96u32);
            let _ = GetDpiForMonitor(monitor, MDT_EFFECTIVE_DPI, &mut dx, &mut dy);
            let r = info.rcMonitor;
            ((r.left, r.top, r.right, r.bottom), dx.max(96) as f32 / 96.0)
        };
        let Some((loupe, resized)) = with(|p| {
            p.pixels = pixels;
            let resized = (p.scale - scale).abs() > 0.01;
            p.scale = scale;
            (p.loupe, resized)
        }) else {
            return;
        };
        let (w, h) = loupe_size(scale);
        let (x, y) = loupe_spot(pt.x, pt.y, w, h, (GAP as f32 * scale) as i32, area);
        unsafe {
            if resized {
                let r = (10.0 * scale) as i32;
                let region = CreateRoundRectRgn(0, 0, w + 1, h + 1, r, r);
                SetWindowRgn(loupe, Some(region), true);
            }
            let _ = SetWindowPos(loupe, Some(HWND_TOPMOST), x, y, w, h, SWP_NOACTIVATE | SWP_SHOWWINDOW);
            let _ = InvalidateRect(Some(loupe), None, false);
        }
    }

    fn rgb_to_colorref(rgb: u32) -> COLORREF {
        COLORREF(((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff))
    }

    fn fill(dc: HDC, r: RECT, rgb: u32) {
        unsafe {
            let brush = CreateSolidBrush(rgb_to_colorref(rgb));
            FillRect(dc, &r, brush);
            let _ = DeleteObject(HGDIOBJ(brush.0));
        }
    }

    fn frame(dc: HDC, r: RECT, rgb: u32) {
        unsafe {
            let brush = CreateSolidBrush(rgb_to_colorref(rgb));
            FrameRect(dc, &r, brush);
            let _ = DeleteObject(HGDIOBJ(brush.0));
        }
    }

    fn font(dc: HDC, px: i32, weight: i32) -> HGDIOBJ {
        let mut lf = LOGFONTW { lfHeight: -px, lfWeight: weight, lfQuality: CLEARTYPE_QUALITY, ..Default::default() };
        for (i, c) in "Segoe UI".encode_utf16().enumerate() {
            lf.lfFaceName[i] = c;
        }
        unsafe {
            let f = CreateFontIndirectW(&lf);
            SelectObject(dc, HGDIOBJ(f.0))
        }
    }

    fn paint_loupe(hwnd: HWND) {
        let Some((pixels, scale, hint)) = with(|p| (p.pixels.clone(), p.scale, p.hint.clone())) else { return };
        let s = |v: i32| (v as f32 * scale).round() as i32;
        let (w, h) = loupe_size(scale);
        unsafe {
            let mut ps = PAINTSTRUCT::default();
            let target = BeginPaint(hwnd, &mut ps);
            // Drawn off screen first, so it never flickers.
            let dc = CreateCompatibleDC(Some(target));
            let bmp = CreateCompatibleBitmap(target, w, h);
            let old_bmp = SelectObject(dc, HGDIOBJ(bmp.0));

            fill(dc, RECT { left: 0, top: 0, right: w, bottom: h }, 0x202024);
            let cell = s(CELL);
            let (gx, gy) = (s(PAD), s(PAD));
            for row in 0..GRID {
                for col in 0..GRID {
                    let rgb = pixels.get((row * GRID + col) as usize).copied().unwrap_or(0);
                    let x = gx + col * cell;
                    let y = gy + row * cell;
                    fill(dc, RECT { left: x, top: y, right: x + cell, bottom: y + cell }, rgb);
                }
            }
            // The pixel that will be picked: a white square inside a black one.
            let mid = GRID / 2;
            let (cx, cy) = (gx + mid * cell, gy + mid * cell);
            frame(dc, RECT { left: cx - 1, top: cy - 1, right: cx + cell + 1, bottom: cy + cell + 1 }, 0x000000);
            frame(dc, RECT { left: cx, top: cy, right: cx + cell, bottom: cy + cell }, 0xffffff);
            frame(dc, RECT { left: 0, top: 0, right: w, bottom: h }, 0x4a4a52);

            let color = pixels.get((GRID * GRID / 2) as usize).copied().unwrap_or(0);
            let text_top = gy + GRID * cell + s(6);
            let sw = s(16);
            let swatch = RECT { left: gx, top: text_top + (s(TEXT_ROW) - sw) / 2 - s(2), right: gx + sw, bottom: text_top + (s(TEXT_ROW) - sw) / 2 - s(2) + sw };
            fill(dc, swatch, color);
            frame(dc, swatch, 0x8a8a92);

            SetBkMode(dc, TRANSPARENT);
            let old_font = font(dc, s(14), 600);
            SetTextColor(dc, rgb_to_colorref(0xf3f3f5));
            let mut code: Vec<u16> = super::hex(color).to_uppercase().encode_utf16().collect();
            let mut r = RECT { left: gx + sw + s(8), top: text_top - s(4), right: w - s(PAD), bottom: text_top + s(TEXT_ROW) - s(4) };
            DrawTextW(dc, &mut code, &mut r, DT_LEFT | DT_SINGLELINE | DT_VCENTER);
            let bold = SelectObject(dc, old_font);
            let _ = DeleteObject(bold);

            if !hint.is_empty() {
                let old_font = font(dc, s(11), 400);
                SetTextColor(dc, rgb_to_colorref(0xa9aab3));
                let mut text = hint;
                let mut r = RECT { left: s(4), top: h - s(HINT_ROW) - s(6), right: w - s(4), bottom: h - s(6) };
                DrawTextW(dc, &mut text, &mut r, DT_CENTER | DT_SINGLELINE | DT_VCENTER | DT_END_ELLIPSIS);
                let small = SelectObject(dc, old_font);
                let _ = DeleteObject(small);
            }

            let _ = BitBlt(target, 0, 0, w, h, Some(dc), 0, 0, SRCCOPY);
            SelectObject(dc, old_bmp);
            let _ = DeleteObject(HGDIOBJ(bmp.0));
            let _ = DeleteDC(dc);
            let _ = EndPaint(hwnd, &ps);
        }
    }

    unsafe extern "system" fn overlay_proc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        match msg {
            WM_MOUSEMOVE => update(),
            WM_LBUTTONDOWN => {
                update();
                with(|p| p.pressed = Some(center(p)));
                unsafe { SetCapture(hwnd) };
            }
            WM_LBUTTONUP => {
                let _ = unsafe { ReleaseCapture() };
                let picked = with(|p| p.pressed.or(Some(center(p)))).flatten();
                finish(picked);
            }
            // Stops on the release, so the click doesn't land in the app underneath.
            WM_RBUTTONDOWN => {}
            WM_RBUTTONUP => finish(None),
            WM_HOTKEY if wparam.0 as i32 == ESC_HOTKEY => finish(None),
            WM_CLOSE => finish(None),
            WM_KEYDOWN => {
                let key = wparam.0 as u16;
                if key == VK_ESCAPE.0 {
                    finish(None);
                } else if key == VK_RETURN.0 || key == VK_SPACE.0 {
                    update();
                    let picked = with(|p| center(p));
                    finish(picked);
                } else if [VK_LEFT.0, VK_RIGHT.0, VK_UP.0, VK_DOWN.0].contains(&key) {
                    // Arrow keys move the pointer one pixel (Shift: ten).
                    let step = if unsafe { GetKeyState(VK_SHIFT.0 as i32) } < 0 { 10 } else { 1 };
                    let mut pt = POINT::default();
                    if unsafe { GetCursorPos(&mut pt) }.is_ok() {
                        match key {
                            k if k == VK_LEFT.0 => pt.x -= step,
                            k if k == VK_RIGHT.0 => pt.x += step,
                            k if k == VK_UP.0 => pt.y -= step,
                            _ => pt.y += step,
                        }
                        let _ = unsafe { SetCursorPos(pt.x, pt.y) };
                        update();
                    }
                }
            }
            _ => return unsafe { DefWindowProcW(hwnd, msg, wparam, lparam) },
        }
        LRESULT(0)
    }

    unsafe extern "system" fn loupe_proc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        match msg {
            WM_PAINT => {
                paint_loupe(hwnd);
                LRESULT(0)
            }
            WM_ERASEBKGND => LRESULT(1),
            _ => unsafe { DefWindowProcW(hwnd, msg, wparam, lparam) },
        }
    }

    fn register(name: PCWSTR, proc_: unsafe extern "system" fn(HWND, u32, WPARAM, LPARAM) -> LRESULT, cross: bool) {
        unsafe {
            let class = WNDCLASSEXW {
                cbSize: size_of::<WNDCLASSEXW>() as u32,
                lpfnWndProc: Some(proc_),
                hCursor: if cross { LoadCursorW(None, IDC_CROSS).unwrap_or_default() } else { Default::default() },
                lpszClassName: name,
                ..Default::default()
            };
            // Fails harmlessly when already registered by an earlier pick.
            RegisterClassExW(&class);
        }
    }

    pub fn pick(hint: &str) -> Option<u32> {
        let overlay_class = w!("StephsCalColorPickerOverlay");
        let loupe_class = w!("StephsCalColorPickerLoupe");
        register(overlay_class, overlay_proc, true);
        register(loupe_class, loupe_proc, false);
        unsafe {
            let (x, y) = (GetSystemMetrics(SM_XVIRTUALSCREEN), GetSystemMetrics(SM_YVIRTUALSCREEN));
            let (w, h) = (GetSystemMetrics(SM_CXVIRTUALSCREEN), GetSystemMetrics(SM_CYVIRTUALSCREEN));
            let ex = WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_LAYERED;
            let overlay = CreateWindowExW(ex, overlay_class, w!("StephsCal color picker"), WS_POPUP, x, y, w, h, None, None, None, None).ok()?;
            let Ok(loupe) = CreateWindowExW(ex | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE, loupe_class, w!(""), WS_POPUP, 0, 0, 0, 0, None, None, None, None) else {
                let _ = DestroyWindow(overlay);
                return None;
            };
            // Almost invisible, but it still takes the clicks and shows the crosshair.
            let _ = SetLayeredWindowAttributes(overlay, COLORREF(0), 1, LWA_ALPHA);
            let _ = SetLayeredWindowAttributes(loupe, COLORREF(0), 255, LWA_ALPHA);
            // Left out of what the screen reads give back, so they never tint the color.
            let _ = SetWindowDisplayAffinity(overlay, WDA_EXCLUDEFROMCAPTURE);
            let _ = SetWindowDisplayAffinity(loupe, WDA_EXCLUDEFROMCAPTURE);

            let hint: Vec<u16> = hint.chars().take(60).collect::<String>().encode_utf16().collect();
            PICKER.with(|p| {
                *p.borrow_mut() = Some(Picker { overlay, loupe, pixels: vec![0; (GRID * GRID) as usize], scale: 0.0, pressed: None, done: None, hint });
            });

            let _ = ShowWindow(overlay, SW_SHOWNOACTIVATE);
            let _ = SetForegroundWindow(overlay);
            let _ = SetFocus(Some(overlay));
            // Esc stops picking even if Windows didn't let the overlay take the keyboard.
            let hotkey = RegisterHotKey(Some(overlay), ESC_HOTKEY, MOD_NOREPEAT, VK_ESCAPE.0 as u32).is_ok();
            update();

            let mut msg = MSG::default();
            while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }

            if hotkey {
                let _ = UnregisterHotKey(Some(overlay), ESC_HOTKEY);
            }
            PICKER.with(|p| p.borrow_mut().take()).and_then(|p| {
                let _ = DestroyWindow(p.loupe);
                let _ = DestroyWindow(p.overlay);
                p.done.flatten()
            })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hex_is_lowercase_with_six_digits() {
        assert_eq!(hex(0xff6fa8), "#ff6fa8");
        assert_eq!(hex(0x00000a), "#00000a");
        assert_eq!(hex(0xff_ffffff), "#ffffff");
    }

    #[test]
    fn loupe_sits_below_right_and_flips_at_the_edges() {
        let area = (0, 0, 1920, 1080);
        assert_eq!(loupe_spot(100, 100, 150, 200, 24, area), (124, 124));
        assert_eq!(loupe_spot(1900, 100, 150, 200, 24, area), (1726, 124));
        assert_eq!(loupe_spot(100, 1000, 150, 200, 24, area), (124, 776));
        // A second monitor to the left (negative coordinates).
        assert_eq!(loupe_spot(-1900, 10, 150, 200, 24, (-1920, 0, 0, 1080)), (-1876, 34));
    }
}
