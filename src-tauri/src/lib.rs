//! StephsCal desktop shell.
//!
//! Each monitor gets a transparent, full-monitor "back" canvas (`canvas-N`)
//! that renders its widgets behind the desktop icons, and, only when that
//! monitor has interactive widgets, a "front" canvas (`front-N`) that floats
//! just above the icons and is click-through except over those widgets.
//! Placement and edit mode are controlled here; everything visual lives in
//! the TypeScript frontend.

mod calendars;
mod efficiency;
mod eyedropper;
mod i18n;
mod photos;
mod pictures;
mod power;
mod settings;
mod updates;

#[cfg(windows)]
mod autostart;

#[cfg(windows)]
mod desktop;
#[cfg(windows)]
mod wallpaper;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, RunEvent, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Wry};
use tauri_plugin_autostart::ManagerExt as _;

#[cfg(windows)]
use desktop::{PxRect, RawHwnd};
#[cfg(windows)]
use wallpaper::Monitor;

const DEFAULT_EDIT_SHORTCUT: &str = "ctrl+alt+w";
const TRAY_ID: &str = "main";

/// Where the widgets actually are, and why if it differs from the request.
#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PlacementStatus {
    requested: &'static str,
    effective: &'static str,
    reason: Option<String>,
}

/// A widget's hit area inside a canvas, in physical pixels relative to the
/// monitor's top-left corner (the canvas may cover only part of it). Used for
/// click-through.
#[derive(Clone, Copy, Debug, Deserialize)]
pub struct HitRect {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

/// (label, window handle, monitor rectangle)
#[cfg(windows)]
type CanvasRef = (String, RawHwnd, PxRect);

#[cfg(windows)]
struct Canvas {
    monitor: Monitor,
    hwnd: RawHwnd,
    hit_rects: Vec<HitRect>,
    /// Areas around pets: while the cursor is inside one, the canvas gets
    /// `pointer` events (pets look at it) even where it is click-through.
    watch_rects: Vec<HitRect>,
    /// Front layer: floats above the icons and holds interactive widgets.
    front: bool,
    /// Paused by the user's pause rules (full screen, covered, away, battery saver).
    pause: power::Pause,
    /// Front canvases holding only pets cover just the pets' area (physical px,
    /// relative to the monitor) instead of the whole monitor: a full-screen
    /// transparent window costs graphics memory. None = the whole monitor.
    region: Option<PxRect>,
}

#[cfg(windows)]
impl Canvas {
    /// Where the window goes on screen: its region, or the whole monitor.
    fn screen_rect(&self) -> PxRect {
        within(self.monitor.rect, self.region)
    }
}

/// A region (relative to the monitor) on screen, kept inside the monitor; None = all of it.
fn within(monitor: PxRect, region: Option<PxRect>) -> PxRect {
    let Some(r) = region else { return monitor };
    let x = r.x.clamp(0, monitor.width - 1);
    let y = r.y.clamp(0, monitor.height - 1);
    let width = r.width.clamp(1, monitor.width - x);
    let height = r.height.clamp(1, monitor.height - y);
    PxRect { x: monitor.x + x, y: monitor.y + y, width, height }
}

struct AppState {
    file: settings::SettingsFile,
    settings: Option<Value>,
    edit_mode: bool,
    status: PlacementStatus,
    quitting: bool,
    #[cfg(windows)]
    host: Option<RawHwnd>,
    #[cfg(windows)]
    canvases: HashMap<String, Canvas>,
    #[cfg(windows)]
    monitors: Vec<Monitor>,
    #[cfg(windows)]
    wallpaper_versions: HashMap<String, u64>,
    next_canvas_id: u32,
    /// Currently registered edit-mode shortcut, e.g. "ctrl+alt+w".
    hotkey: String,
    /// False when the user turned the edit-mode shortcut off.
    hotkey_enabled: bool,
    /// Version of an update that's ready to install, if any.
    update_version: Option<String>,
}

type State<'a> = tauri::State<'a, Mutex<AppState>>;

/// Remembers an available update so the tray can offer it.
pub(crate) fn set_update_available(app: &AppHandle, version: Option<String>) {
    let changed = {
        let mut st = lock(app);
        let changed = st.update_version != version;
        st.update_version = version;
        changed
    };
    if changed {
        refresh_tray(app);
    }
}

/// The update the last check found, if any.
pub(crate) fn update_version(app: &AppHandle) -> Option<String> {
    lock(app).update_version.clone()
}

pub(crate) fn edit_mode(app: &AppHandle) -> bool {
    lock(app).edit_mode
}

/// Snapshot of the settings document (None before first save).
pub(crate) fn current_settings(app: &AppHandle) -> Option<Value> {
    lock(app).settings.clone()
}

/// Browser options for every StephsCal webview (they must all match, or
/// WebView2 refuses to make the next window). Tauri's own defaults, plus:
/// - one page process for all our windows: they're the same local page, so
///   sharing saves tens of MB per window (each canvas used to get its own);
/// - no spare page process kept ready for windows that never come;
/// - V8's lite mode: our scripts are tiny, so its smaller footprint wins.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,SpareRendererForSitePerProcess      --renderer-process-limit=1 --js-flags=--lite-mode";

/// Opens (or focuses) the settings window.
pub(crate) fn open_settings(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("settings") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return;
    }
    // Built on a worker thread: creating webview windows from the main loop
    // (tray, single-instance callback) can hang the app on Windows.
    let app = app.clone();
    std::thread::spawn(move || build_settings_window(&app));
}

fn build_settings_window(app: &AppHandle) {
    if app.get_webview_window("settings").is_some() {
        return;
    }
    let builder = WebviewWindowBuilder::new(app, "settings", WebviewUrl::App("index.html".into()))
        .additional_browser_args(BROWSER_ARGS)
        .title("StephsCal")
        .inner_size(920.0, 680.0)
        .min_inner_size(720.0, 520.0)
        .center()
        // We draw our own title bar (TitleBar.tsx) so the name isn't shown twice.
        .decorations(false)
        .shadow(true)
        .transparent(true)
        .effects(
            tauri::window::EffectsBuilder::new()
                .effect(tauri::window::Effect::Mica)
                .build(),
        );
    if let Err(e) = builder.build() {
        log::error!("couldn't open settings: {e}");
    }
}

#[tauri::command]
fn show_settings(app: AppHandle) {
    open_settings(&app);
}

fn lock(app: &AppHandle) -> std::sync::MutexGuard<'_, AppState> {
    // A panic while holding the lock must not take the whole app down with it.
    app.state::<Mutex<AppState>>().inner().lock().unwrap_or_else(|e| e.into_inner())
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CanvasInfo {
    monitor_id: String,
    primary: bool,
    /// Ids of every connected monitor, so widgets on a missing monitor can
    /// fall back to the primary one.
    monitor_ids: Vec<String>,
    /// Monitor rectangle in physical pixels.
    rect: Value,
    /// Union of all monitors, for the "span" wallpaper mode.
    virtual_rect: Value,
    wallpaper: Value,
    placement: PlacementStatus,
    edit_mode: bool,
    /// Whether the canvas must redraw the wallpaper (opaque embedding).
    draw_wallpaper: bool,
    /// "back" (behind the icons) or "front" (interactive widgets).
    layer: &'static str,
}

/// How embedded canvases are composited. Default `transparent`: the canvas
/// is see-through, so Explorer's wallpaper *and* live-wallpaper apps
/// (Wallpaper Engine, Lively) show behind the widgets. Diagnostics only:
/// `STEPHSCAL_EMBED=opaque` redraws a copy of the wallpaper instead, and
/// `STEPHSCAL_EMBED=layered` adds WS_EX_LAYERED. Useful if a GPU driver
/// can't composite the transparent child window.
fn embed_variant() -> &'static str {
    match std::env::var("STEPHSCAL_EMBED").as_deref() {
        Ok("opaque") => "opaque",
        Ok("layered") => "layered",
        _ => "transparent",
    }
}

#[tauri::command]
fn load_settings(state: State) -> Option<Value> {
    state.lock().unwrap_or_else(|e| e.into_inner()).settings.clone()
}

#[tauri::command]
fn save_settings(app: AppHandle, value: Value) -> Result<(), String> {
    if !value.is_object() {
        return Err("Settings must be a JSON object".into());
    }
    let placement_changed;
    let fronts_changed;
    {
        let mut st = lock(&app);
        let before = st.settings.as_ref().map(settings::wants_embedded);
        let fronts_before = st.settings.as_ref().map(settings::interactive_signature);
        st.file.save(&value).map_err(|e| format!("Couldn't save settings: {e}"))?;
        placement_changed = before != Some(settings::wants_embedded(&value));
        fronts_changed = fronts_before != Some(settings::interactive_signature(&value));
        st.settings = Some(value.clone());
    }
    sync_autostart(&app, &value);
    {
        let value = value.clone();
        std::thread::spawn(move || efficiency::apply(Some(&value)));
    }
    let _ = app.emit("settings-changed", &value);
    if fronts_changed {
        #[cfg(windows)]
        resync_canvases(&app, None);
    } else if placement_changed {
        apply_placement(&app);
    }
    refresh_tray(&app);
    Ok(())
}

#[tauri::command]
fn canvas_info(window: WebviewWindow) -> Result<CanvasInfo, String> {
    #[cfg(windows)]
    {
        let app = window.app_handle();
        let st = lock(app);
        let canvas = st.canvases.get(window.label()).ok_or("Not a canvas window")?;
        let virt = virtual_rect(&st.monitors);
        Ok(CanvasInfo {
            monitor_id: canvas.monitor.id.clone(),
            primary: canvas.monitor.primary,
            monitor_ids: st.monitors.iter().map(|m| m.id.clone()).collect(),
            rect: serde_json::to_value(canvas.monitor.rect).unwrap_or_default(),
            virtual_rect: serde_json::to_value(virt).unwrap_or_default(),
            wallpaper: serde_json::to_value(wallpaper::info(&canvas.monitor.id)).unwrap_or_default(),
            placement: st.status.clone(),
            edit_mode: st.edit_mode,
            draw_wallpaper: embed_variant() == "opaque" && !canvas.front,
            layer: if canvas.front { "front" } else { "back" },
        })
    }
    #[cfg(not(windows))]
    {
        let _ = window;
        Err("StephsCal only supports Windows".into())
    }
}

#[tauri::command]
fn set_edit_mode(app: AppHandle, on: bool) {
    set_edit(&app, on);
}

/// A front canvas asks to cover only part of its monitor (physical px relative
/// to the monitor), or all of it again (None). Only front canvases shrink.
#[tauri::command]
fn set_front_region(window: WebviewWindow, region: Option<PxRect>) {
    #[cfg(windows)]
    {
        let (hwnd, rect, edit_mode) = {
            let mut st = lock(window.app_handle());
            let edit_mode = st.edit_mode;
            let Some(c) = st.canvases.get_mut(window.label()) else { return };
            if !c.front || c.region == region {
                return;
            }
            c.region = region;
            (c.hwnd, c.screen_rect(), edit_mode)
        };
        // Front canvases are hidden while editing; placement moves them when it ends.
        if !edit_mode {
            desktop::move_to(hwnd, rect);
        }
    }
    #[cfg(not(windows))]
    let _ = (window, region);
}

#[tauri::command]
fn report_hit_rects(window: WebviewWindow, rects: Vec<HitRect>, watch: Option<Vec<HitRect>>) {
    #[cfg(windows)]
    if let Some(c) = lock(window.app_handle()).canvases.get_mut(window.label()) {
        c.hit_rects = rects;
        c.watch_rects = watch.unwrap_or_default();
    }
    #[cfg(not(windows))]
    let _ = (window, rects, watch);
}

impl HitRect {
    fn contains(&self, x: f64, y: f64) -> bool {
        x >= self.x && y >= self.y && x < self.x + self.width && y < self.y + self.height
    }
}

/// Where the cursor is, for a canvas's `pointer` event: physical pixels
/// relative to the canvas, or None once it has left every watched area (or
/// went over an app window). `desktop`: the user is on the desktop (no app
/// has focus), so pets may follow the cursor.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
struct PointerAt {
    x: f64,
    y: f64,
    desktop: bool,
}

/// A `pointer` event to send: (canvas label, where the cursor is).
type PointerUpdate = (String, Option<PointerAt>);

/// What to tell a canvas about the cursor this tick: Some(new value) when it
/// changed (moved inside a watched area, or left them), None when nothing did.
/// `view` is asked only inside a watched area: None when the cursor is over an
/// app window, else whether the desktop has focus (see `desktop::pointer_view`).
fn pointer_change(
    watch: &[HitRect],
    x: f64,
    y: f64,
    view: impl FnOnce() -> Option<bool>,
    last: Option<PointerAt>,
) -> Option<Option<PointerAt>> {
    let inside = watch.iter().any(|r| r.contains(x, y));
    let now = if inside { view().map(|desktop| PointerAt { x, y, desktop }) } else { None };
    (now != last).then_some(now)
}

#[tauri::command]
fn placement_status(state: State) -> PlacementStatus {
    state.lock().unwrap_or_else(|e| e.into_inner()).status.clone()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct MonitorSummary {
    id: String,
    primary: bool,
    width: i32,
    height: i32,
    x: i32,
    y: i32,
    /// Windows display scale (1.5 = 150%); widget positions are in pixels / scale.
    scale: f64,
}

/// The country set in Windows (Settings -> Time & language -> Region), as a
/// two-letter code ("US"), for picking the default holiday calendar.
#[tauri::command]
fn windows_region() -> Option<String> {
    #[cfg(windows)]
    {
        let mut buf = [0u16; 16];
        let n = unsafe { windows::Win32::Globalization::GetUserDefaultGeoName(&mut buf) };
        if n > 1 {
            let code = String::from_utf16_lossy(&buf[..(n as usize - 1)]);
            if code.len() == 2 && code.chars().all(|c| c.is_ascii_alphabetic()) {
                return Some(code.to_ascii_uppercase());
            }
        }
        None
    }
    #[cfg(not(windows))]
    None
}

/// Calendar sites an event card may open (always https).
const EVENT_LINK_SITES: [&str; 4] = [
    "https://calendar.google.com/",
    "https://outlook.live.com/",
    "https://outlook.office.com/",
    "https://outlook.office365.com/",
];

fn event_link_allowed(url: &str) -> bool {
    EVENT_LINK_SITES.iter().any(|site| url.starts_with(site)) && !url.contains(char::is_whitespace)
}

/// Opens an event in Google Calendar or Outlook in the browser.
///
/// Widget windows never take focus, and Windows only lets the focused app
/// bring another window forward, so the browser used to open behind
/// everything (or as a background tab) and the button seemed to do nothing.
/// The click just went to us, which lets us pass the right to the browser.
#[tauri::command]
fn open_event_link(app: AppHandle, url: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    if !event_link_allowed(&url) {
        return Err("That link can't be opened.".into());
    }
    #[cfg(windows)]
    unsafe {
        use windows::Win32::UI::WindowsAndMessaging::{ASFW_ANY, AllowSetForegroundWindow};
        let _ = AllowSetForegroundWindow(ASFW_ANY);
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| {
        log::warn!("couldn't open an event link: {e}");
        "Couldn't open your browser.".to_string()
    })
}

/// Connected monitors, for the settings window's Widgets page.
#[tauri::command]
fn list_monitors(app: AppHandle) -> Vec<MonitorSummary> {
    #[cfg(windows)]
    {
        // Copy first: never hold the state lock while asking Tauri about monitors.
        let monitors = lock(&app).monitors.clone();
        let scales: Vec<(i32, i32, f64)> = app
            .available_monitors()
            .unwrap_or_default()
            .iter()
            .map(|m| (m.position().x, m.position().y, m.scale_factor()))
            .collect();
        monitors
            .iter()
            .map(|m| MonitorSummary {
                id: m.id.clone(),
                primary: m.primary,
                width: m.rect.width,
                height: m.rect.height,
                x: m.rect.x,
                y: m.rect.y,
                scale: scales.iter().find(|s| s.0 == m.rect.x && s.1 == m.rect.y).map_or(1.0, |s| s.2),
            })
            .collect()
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        Vec::new()
    }
}

/// Swaps the edit-mode shortcut. Fails (and keeps the old one) if the new
/// one is invalid or already taken by another app.
#[tauri::command]
fn set_edit_hotkey(app: AppHandle, shortcut: String) -> Result<(), String> {
    use tauri_plugin_global_shortcut::GlobalShortcutExt;
    let shortcut = shortcut.trim().to_ascii_lowercase();
    let (old, enabled) = {
        let st = lock(&app);
        (st.hotkey.clone(), st.hotkey_enabled)
    };
    if shortcut == old {
        return Ok(());
    }
    let gs = app.global_shortcut();
    let parsed: tauri_plugin_global_shortcut::Shortcut =
        shortcut.parse().map_err(|_| "That key combination isn't supported.".to_string())?;
    if !enabled {
        // Shortcut is off: remember the new one, register it when turned back on.
        lock(&app).hotkey = shortcut;
        refresh_tray(&app);
        return Ok(());
    }
    let _ = gs.unregister(old.as_str());
    if gs.register(parsed).is_err() {
        let _ = gs.register(old.as_str());
        return Err("Another app is already using that shortcut. Try a different one.".into());
    }
    lock(&app).hotkey = shortcut;
    refresh_tray(&app);
    Ok(())
}

/// Turns the edit-mode shortcut on or off (edit mode stays available from
/// the tray and Settings).
#[tauri::command]
fn set_edit_hotkey_enabled(app: AppHandle, enabled: bool) -> Result<(), String> {
    use tauri_plugin_global_shortcut::GlobalShortcutExt;
    let hotkey = lock(&app).hotkey.clone();
    let gs = app.global_shortcut();
    if enabled {
        if !gs.is_registered(hotkey.as_str()) && gs.register(hotkey.as_str()).is_err() {
            return Err("Another app is already using that shortcut. Choose a different one first.".into());
        }
    } else {
        let _ = gs.unregister(hotkey.as_str());
    }
    lock(&app).hotkey_enabled = enabled;
    refresh_tray(&app);
    Ok(())
}

/// What a settings or theme file is called in the Save and Open dialogs.
fn file_kind(kind: Option<&str>) -> (&'static str, &'static str) {
    match kind {
        Some("theme") => ("StephsCal theme", "stephscal-theme.json"),
        _ => ("StephsCal settings", "stephscal-settings.json"),
    }
}

/// Saves an exported settings or theme file (`kind` "theme") where the user
/// chooses. The webview only supplies the contents, never a path.
#[tauri::command]
async fn export_settings(app: AppHandle, window: WebviewWindow, contents: String, kind: Option<String>) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;
    let (label, name) = file_kind(kind.as_deref());
    let Some(path) = app
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter(label, &["json"])
        .set_file_name(name)
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let path = path.into_path().map_err(|_| "Couldn't use that location.".to_string())?;
    std::fs::write(&path, contents).map_err(|e| format!("Couldn't save the file: {e}"))?;
    Ok(true)
}

/// Reads a settings or theme file (`kind` "theme") the user picks (max 2 MB).
/// Validation happens in the frontend.
#[tauri::command]
async fn import_settings(app: AppHandle, window: WebviewWindow, kind: Option<String>) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let (label, _) = file_kind(kind.as_deref());
    let Some(path) = app.dialog().file().set_parent(&window).add_filter(label, &["json"]).blocking_pick_file() else {
        return Ok(None);
    };
    let path = path.into_path().map_err(|_| "Couldn't open that file.".to_string())?;
    let meta = std::fs::metadata(&path).map_err(|_| "Couldn't open that file.".to_string())?;
    if meta.len() > 2 * 1024 * 1024 {
        return Err("That file is too large to be a StephsCal settings file.".into());
    }
    std::fs::read_to_string(&path).map(Some).map_err(|_| "Couldn't read that file.".to_string())
}

/// Whether StephsCal is registered to start with Windows.
#[tauri::command]
fn autostart_enabled(app: AppHandle) -> bool {
    autostart_on(&app)
}

/// Whether StephsCal starts at sign-in (the task, or an old Run entry).
fn autostart_on(app: &AppHandle) -> bool {
    #[cfg(windows)]
    if autostart::is_enabled() {
        return true;
    }
    app.autolaunch().is_enabled().unwrap_or(false)
}

// ---------------------------------------------------------------------------
// Edit mode and placement
// ---------------------------------------------------------------------------

fn set_edit(app: &AppHandle, on: bool) {
    {
        let mut st = lock(app);
        if st.edit_mode == on {
            return;
        }
        st.edit_mode = on;
    }
    apply_placement(app);
    let _ = app.emit("edit-mode", on);
    refresh_tray(app);
}

fn toggle_edit(app: &AppHandle) {
    let on = !lock(app).edit_mode;
    set_edit(app, on);
}

/// Puts every canvas where it belongs for the current mode. Safe to call
/// repeatedly; it is also how we recover after Explorer restarts.
#[cfg(windows)]
fn apply_placement(app: &AppHandle) {
    let (wants_embedded, edit_mode) = {
        let st = lock(app);
        (st.settings.as_ref().is_none_or(settings::wants_embedded), st.edit_mode)
    };
    let requested = if wants_embedded { "embedded" } else { "floating" };
    let mut reason = None;
    let mut effective = "floating";

    let (canvases, fronts): (Vec<CanvasRef>, Vec<CanvasRef>) = {
        let st = lock(app);
        let all: Vec<(String, RawHwnd, PxRect, bool)> =
            st.canvases.iter().map(|(l, c)| (l.clone(), c.hwnd, c.screen_rect(), c.front)).collect();
        let (f, b): (Vec<_>, Vec<_>) = all.into_iter().partition(|c| c.3);
        (b.into_iter().map(|c| (c.0, c.1, c.2)).collect(), f.into_iter().map(|c| (c.0, c.1, c.2)).collect())
    };

    let mut host = None;
    if wants_embedded && !edit_mode {
        host = desktop::find_wallpaper_host();
        match host {
            None => reason = Some("Windows didn't allow placing widgets behind the icons, so they're floating above the wallpaper instead.".into()),
            Some(h) => {
                effective = "embedded";
                for (label, hwnd, rect) in &canvases {
                    if let Some(w) = app.get_webview_window(label) {
                        let _ = w.set_always_on_bottom(false);
                        let _ = w.set_ignore_cursor_events(false);
                    }
                    if let Err(e) = desktop::embed(*hwnd, h, *rect, embed_variant() == "layered") {
                        log::warn!("embed failed: {e}");
                        reason = Some("Windows didn't allow placing widgets behind the icons, so they're floating above the wallpaper instead.".into());
                        effective = "floating";
                        break;
                    }
                }
            }
        }
    }
    if wants_embedded && edit_mode {
        // Edit mode always lifts widgets to the front; that isn't a fallback.
        effective = "embedded";
    }

    let floating_now = edit_mode || effective == "floating";
    if floating_now {
        for (label, hwnd, rect) in &canvases {
            let _ = desktop::detach(*hwnd, *rect, edit_mode);
            // Off the desktop again: back to a background window.
            desktop::make_tool_window(*hwnd);
            if let Some(w) = app.get_webview_window(label) {
                if !edit_mode {
                    desktop::clear_topmost(*hwnd);
                }
                let _ = w.set_always_on_bottom(!edit_mode);
                // Back canvases never take clicks outside edit mode; interactive
                // widgets live on the front canvas.
                let _ = w.set_ignore_cursor_events(!edit_mode);
                let _ = w.show();
            }
        }
        if edit_mode
            && let Some((label, _, _)) = canvases.first()
                && let Some(w) = app.get_webview_window(label) {
                    let _ = w.set_focus();
                }
    } else {
        for (label, _, _) in &canvases {
            if let Some(w) = app.get_webview_window(label) {
                let _ = w.show();
            }
        }
    }

    // Front canvases: hidden while editing (the back canvas shows every
    // widget then); otherwise floating just above the icons.
    for (label, hwnd, rect) in &fronts {
        let Some(w) = app.get_webview_window(label) else { continue };
        if edit_mode {
            let _ = w.hide();
        } else {
            let _ = desktop::detach(*hwnd, *rect, false);
            desktop::clear_topmost(*hwnd);
            let _ = w.set_ignore_cursor_events(true);
            let _ = w.set_always_on_bottom(true);
            let _ = w.show();
            if floating_now {
                // Keep fronts above floating back canvases.
                desktop::raise_above_bottom(*hwnd);
            }
        }
    }

    let status = PlacementStatus { requested, effective, reason };
    let changed = {
        let mut st = lock(app);
        st.host = if floating_now { None } else { host };
        let changed = st.status != status;
        st.status = status.clone();
        changed
    };
    if changed {
        let _ = app.emit("placement-changed", &status);
    }
}

#[cfg(not(windows))]
fn apply_placement(_app: &AppHandle) {}

// ---------------------------------------------------------------------------
// Canvas windows (one per monitor)
// ---------------------------------------------------------------------------

#[cfg(windows)]
fn virtual_rect(monitors: &[Monitor]) -> PxRect {
    let (mut l, mut t, mut r, mut b) = (i32::MAX, i32::MAX, i32::MIN, i32::MIN);
    for m in monitors {
        l = l.min(m.rect.x);
        t = t.min(m.rect.y);
        r = r.max(m.rect.x + m.rect.width);
        b = b.max(m.rect.y + m.rect.height);
    }
    if monitors.is_empty() {
        return PxRect { x: 0, y: 0, width: 0, height: 0 };
    }
    PxRect { x: l, y: t, width: r - l, height: b - t }
}

/// Serializes canvas rebuilds so two can never interleave.
#[cfg(windows)]
static SYNC_LOCK: Mutex<()> = Mutex::new(());

/// Rebuilds canvases (monitor changes, interactive widgets added or removed)
/// after start-up.
///
/// Must run on a worker thread: on Windows, building or destroying a webview
/// window from inside the main event loop (a command or a
/// `run_on_main_thread` callback) can leave the app stuck in a nested loop,
/// where it still looks alive but can no longer close or quit. From a worker
/// thread Tauri hands the work to the main thread and waits correctly.
#[cfg(windows)]
fn resync_canvases(app: &AppHandle, monitors: Option<Vec<Monitor>>) {
    let app = app.clone();
    std::thread::spawn(move || {
        let _guard = SYNC_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        if lock(&app).quitting {
            return;
        }
        let monitors = monitors.unwrap_or_else(|| lock(&app).monitors.clone());
        sync_canvases(&app, monitors);
        // Win32 placement stays on the main thread.
        let h = app.clone();
        let (tx, rx) = std::sync::mpsc::channel();
        let _ = app.run_on_main_thread(move || {
            apply_placement(&h);
            let _ = tx.send(());
        });
        // Hold the lock until placement is done so the next rebuild sees it.
        let _ = rx.recv_timeout(Duration::from_secs(10));
    });
}

/// Creates, moves or closes canvases so there is exactly one per monitor.
/// Call it from setup or [`resync_canvases`], never from the event loop.
#[cfg(windows)]
fn sync_canvases(app: &AppHandle, monitors: Vec<Monitor>) {
    if cfg!(debug_assertions) {
        for m in &monitors {
            eprintln!("[stephscal] monitor {:?} primary={} rect={:?}", m.id, m.primary, m.rect);
        }
    }
    let mut to_close = Vec::new();
    let mut to_create: Vec<(Monitor, bool)> = Vec::new();
    {
        let mut st = lock(app);
        st.monitors = monitors.clone();
        let ids: Vec<String> = monitors.iter().map(|m| m.id.clone()).collect();
        let needs_front = |m: &Monitor| settings::monitor_has_interactive(st.settings.as_ref(), &m.id, m.primary, &ids);
        for (label, c) in st.canvases.iter() {
            match monitors.iter().find(|m| m.id == c.monitor.id) {
                Some(m) if m.rect == c.monitor.rect && m.primary == c.monitor.primary && (!c.front || needs_front(m)) => {}
                _ => to_close.push(label.clone()),
            }
        }
        for m in &monitors {
            let has = |front: bool| st.canvases.iter().any(|(l, c)| c.monitor.id == m.id && c.front == front && !to_close.contains(l));
            if !has(false) {
                to_create.push((m.clone(), false));
            }
            if needs_front(m) && !has(true) {
                to_create.push((m.clone(), true));
            }
        }
        for label in &to_close {
            st.canvases.remove(label);
        }
    }
    for label in to_close {
        if let Some(w) = app.get_webview_window(&label) {
            let _ = w.destroy();
        }
    }
    for (m, front) in to_create {
        let id = {
            let mut st = lock(app);
            st.next_canvas_id += 1;
            st.next_canvas_id
        };
        let label = if front { format!("front-{id}") } else { format!("canvas-{id}") };
        let built = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("index.html".into()))
            .additional_browser_args(BROWSER_ARGS)
            .title("StephsCal widgets")
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .resizable(false)
            .skip_taskbar(true)
            .focused(false)
            .visible(false)
            .position(m.rect.x as f64, m.rect.y as f64)
            .inner_size(m.rect.width as f64, m.rect.height as f64)
            .build();
        match built {
            Ok(w) => {
                // Size in physical pixels; the builder's values are logical.
                let _ = w.set_position(tauri::PhysicalPosition::new(m.rect.x, m.rect.y));
                let _ = w.set_size(tauri::PhysicalSize::new(m.rect.width as u32, m.rect.height as u32));
                match w.hwnd() {
                    Ok(h) => {
                        // A widget window, not an app window (Task Manager, Alt+Tab).
                        let raw = h.0 as RawHwnd;
                        let _ = app.run_on_main_thread(move || desktop::make_tool_window(raw));
                        lock(app).canvases.insert(
                            label,
                            Canvas { monitor: m, hwnd: h.0 as RawHwnd, hit_rects: Vec::new(), watch_rects: Vec::new(), front, pause: Default::default(), region: None },
                        );
                    }
                    Err(e) => {
                        log::error!("no hwnd for canvas: {e}");
                        let _ = w.destroy();
                    }
                }
            }
            Err(e) => {
                log::error!("couldn't create canvas window: {e}");
                if cfg!(debug_assertions) {
                    eprintln!("[stephscal] couldn't create canvas window: {e}");
                }
            }
        }
    }
    let _ = app.emit("monitors-changed", ());
}

/// Background checks for monitor changes, Explorer restarts and wallpaper
/// changes, every 2, 5 or 15 seconds (Performance: display checks).
#[cfg(windows)]
fn spawn_watchdog(app: AppHandle) {
    let (nudge, nudged) = std::sync::mpsc::channel::<()>();
    let _ = WATCHDOG_NUDGE.set(nudge);
    std::thread::spawn(move || {
        loop {
            let every = power::display_check_every(lock(&app).settings.as_ref());
            // Sleeps a display-check interval, or less when the cursor tracker
            // sees you're back while widgets are paused.
            let _ = nudged.recv_timeout(every);
            while nudged.try_recv().is_ok() {}
            if lock(&app).quitting {
                return;
            }
            update_pauses(&app);
            efficiency::apply(lock(&app).settings.as_ref());
            let monitors = wallpaper::monitors();
            let wallpapers: Vec<(String, wallpaper::WallpaperInfo)> =
                monitors.iter().map(|m| (m.id.clone(), wallpaper::info(&m.id))).collect();

            let handle = app.clone();
            let _ = app.run_on_main_thread(move || {
                let app = handle;
                let (monitors_changed, lost_embed) = {
                    let st = lock(&app);
                    let changed = !monitors.is_empty() && st.monitors != monitors;
                    let lost = match st.host {
                        Some(h) if !st.edit_mode => {
                            st.canvases.values().any(|c| !c.front && !desktop::is_still_embedded(c.hwnd, h))
                        }
                        _ => false,
                    };
                    (changed, lost)
                };
                if monitors_changed {
                    resync_canvases(&app, Some(monitors));
                } else if lost_embed {
                    log::info!("desktop host changed (Explorer restart?); re-embedding");
                    apply_placement(&app);
                }

                let mut notify = Vec::new();
                {
                    let mut st = lock(&app);
                    for (id, info) in wallpapers {
                        let prev = st.wallpaper_versions.insert(id.clone(), info.version);
                        if prev.is_some_and(|v| v != info.version) {
                            for (label, _) in st.canvases.iter().filter(|(_, c)| c.monitor.id == id) {
                                notify.push((label.clone(), info.clone()));
                            }
                        }
                    }
                }
                for (label, info) in notify {
                    let _ = app.emit_to(label.as_str(), "wallpaper-changed", info);
                }
            });
        }
    });
}

/// Front canvases cover the whole monitor, so they are click-through except
/// while the cursor is over an interactive widget (or its popover).
#[cfg(windows)]
fn spawn_cursor_tracker(app: AppHandle) {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    std::thread::spawn(move || {
        let mut last: HashMap<String, bool> = HashMap::new();
        let mut last_pointer: HashMap<String, Option<PointerAt>> = HashMap::new();
        let mut last_nudge = std::time::Instant::now();
        loop {
            // Poll only while an interactive widget is showing; otherwise
            // just check now and then whether one has appeared.
            let (delay, away) = {
                let st = lock(&app);
                let tracking = !st.edit_mode && st.canvases.values().any(|c| c.front && !c.pause.widgets);
                let away = st.canvases.values().any(|c| c.pause.away);
                (if tracking { power::pointer_check_every(st.settings.as_ref()) } else { power::POINTER_IDLE }, away)
            };
            // Back from being away: re-check the pause rules now, not at the next display check.
            if away && desktop::idle_for() < Duration::from_millis(1500) && last_nudge.elapsed() > Duration::from_secs(2) {
                last_nudge = std::time::Instant::now();
                if let Some(n) = WATCHDOG_NUDGE.get() {
                    let _ = n.send(());
                }
            }
            std::thread::sleep(delay);
            let mut pt = POINT::default();
            if unsafe { GetCursorPos(&mut pt) }.is_err() {
                continue;
            }
            // (label, cursor x, y relative to the canvas, its watch rects)
            type Watched = (String, f64, f64, Vec<HitRect>);
            let (updates, watched, ours): (Vec<(String, bool)>, Vec<Watched>, Vec<RawHwnd>) = {
                let st = lock(&app);
                if st.quitting {
                    return;
                }
                if st.edit_mode {
                    last.clear();
                    last_pointer.clear();
                    continue;
                }
                let mut updates = Vec::new();
                let mut watched = Vec::new();
                for (label, c) in st.canvases.iter().filter(|(_, c)| c.front) {
                    let x = (pt.x - c.monitor.rect.x) as f64;
                    let y = (pt.y - c.monitor.rect.y) as f64;
                    let over = c.hit_rects.iter().any(|r| r.contains(x, y));
                    if last.get(label) != Some(&over) {
                        updates.push((label.clone(), over));
                    }
                    // Napping pets don't need the pointer.
                    let watch = if c.pause.pets { Vec::new() } else { c.watch_rects.clone() };
                    if !watch.is_empty() || last_pointer.get(label).copied().flatten().is_some() {
                        watched.push((label.clone(), x, y, watch));
                    }
                }
                (updates, watched, st.canvases.values().map(|c| c.hwnd).collect())
            };
            // Asked outside the lock, and only when the cursor is near a pet.
            let mut view: Option<Option<bool>> = None;
            let pointers: Vec<PointerUpdate> = watched
                .into_iter()
                .filter_map(|(label, x, y, watch)| {
                    let prev = last_pointer.get(&label).copied().flatten();
                    let seen = || *view.get_or_insert_with(|| desktop::pointer_view(pt.x, pt.y, &ours));
                    pointer_change(&watch, x, y, seen, prev).map(|now| (label, now))
                })
                .collect();
            for (label, over) in updates {
                if let Some(w) = app.get_webview_window(&label) {
                    let _ = w.set_ignore_cursor_events(!over);
                }
                last.insert(label, over);
            }
            // Pets look at the cursor: only sent while it moves near one.
            for (label, at) in pointers {
                let _ = app.emit_to(label.as_str(), "pointer", at);
                last_pointer.insert(label, at);
            }
        }
    });
}

/// Error and warning popups from any app (message boxes and the like): pets
/// get a fright. Windows raises an "alert" with a level for each one (3 error,
/// 2 warning, 1 information); we only learn that one appeared, never what it says.
#[cfg(windows)]
static ALERT_APP: std::sync::OnceLock<AppHandle> = std::sync::OnceLock::new();

#[cfg(windows)]
fn spawn_alert_watcher(app: AppHandle) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Accessibility::{HWINEVENTHOOK, SetWinEventHook};
    use windows::Win32::UI::WindowsAndMessaging::{
        DispatchMessageW, EVENT_SYSTEM_ALERT, GetMessageW, MSG, OBJID_ALERT, WINEVENT_OUTOFCONTEXT, WINEVENT_SKIPOWNPROCESS,
    };
    static LAST: Mutex<Option<std::time::Instant>> = Mutex::new(None);

    unsafe extern "system" fn on_alert(_: HWINEVENTHOOK, _event: u32, _hwnd: HWND, id_object: i32, level: i32, _: u32, _: u32) {
        if id_object != OBJID_ALERT.0 || level < 2 {
            return;
        }
        // One fright per burst of popups.
        let mut last = LAST.lock().unwrap_or_else(|e| e.into_inner());
        if last.is_some_and(|t| t.elapsed() < Duration::from_secs(2)) {
            return;
        }
        *last = Some(std::time::Instant::now());
        if let Some(app) = ALERT_APP.get() {
            let _ = app.emit("alert", level);
        }
    }

    let _ = ALERT_APP.set(app);
    std::thread::spawn(|| unsafe {
        let _hook = SetWinEventHook(EVENT_SYSTEM_ALERT, EVENT_SYSTEM_ALERT, None, Some(on_alert), 0, 0, WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS);
        let mut msg = MSG::default();
        while GetMessageW(&mut msg, None, 0, 0).as_bool() {
            DispatchMessageW(&msg);
        }
    });
}

/// Wakes the watchdog early (it re-checks the pause rules).
#[cfg(windows)]
static WATCHDOG_NUDGE: std::sync::OnceLock<std::sync::mpsc::Sender<()>> = std::sync::OnceLock::new();

/// Applies the pause rules (Settings -> Settings -> When to rest) to every
/// canvas and tells the ones that changed. Runs on the watchdog thread; only
/// reads window positions, never touches windows.
#[cfg(windows)]
fn update_pauses(app: &AppHandle) {
    let (settings, edit_mode, canvases, ours) = {
        let st = lock(app);
        let canvases: Vec<(String, PxRect)> = st.canvases.iter().map(|(l, c)| (l.clone(), c.monitor.rect)).collect();
        (st.settings.clone(), st.edit_mode, canvases, st.canvases.values().map(|c| c.hwnd).collect::<Vec<_>>())
    };
    let pauses: Vec<(String, power::Pause)> = if edit_mode {
        // Editing: everything stays live.
        canvases.into_iter().map(|(l, _)| (l, power::Pause::default())).collect()
    } else {
        let rects: Vec<PxRect> = canvases.iter().map(|(_, r)| *r).collect();
        let covers = desktop::monitor_covers(&rects, &ours);
        let (idle, locked, battery_saver) = (desktop::idle_for(), desktop::session_locked(), desktop::battery_saver_on());
        canvases
            .into_iter()
            .zip(covers)
            .map(|((label, _), cover)| {
                let seen = power::Seen { fullscreen: cover.fullscreen, covered: cover.covered, idle, locked, battery_saver };
                (label, power::pause_for(settings.as_ref(), &seen))
            })
            .collect()
    };
    let changed: Vec<(String, power::Pause)> = {
        let mut st = lock(app);
        pauses
            .into_iter()
            .filter(|(label, pause)| match st.canvases.get_mut(label) {
                Some(c) if c.pause != *pause => {
                    c.pause = *pause;
                    true
                }
                _ => false,
            })
            .collect()
    };
    for (label, pause) in changed {
        let _ = app.emit_to(label.as_str(), "pause", pause);
    }
}

// ---------------------------------------------------------------------------
// Tray and autostart
// ---------------------------------------------------------------------------

fn build_tray_menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let (edit_mode, embedded, autostart, hotkey, update, lang) = {
        let st = lock(app);
        let embedded = st.settings.as_ref().is_none_or(settings::wants_embedded);
        let hotkey = st.hotkey_enabled.then(|| st.hotkey.clone());
        // The setting mirrors the sign-in task, so the menu doesn't need to query Task Scheduler.
        let autostart = st.settings.as_ref().and_then(|v| v.pointer("/general/startWithWindows")).and_then(Value::as_bool).unwrap_or(true);
        (st.edit_mode, embedded, autostart, hotkey, st.update_version.clone(), i18n::language(st.settings.as_ref()))
    };
    let tr = |t| i18n::tr(lang, t, "");
    let edit_label = tr(if edit_mode { i18n::Text::DoneEditing } else { i18n::Text::EditWidgets });
    let menu = Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "settings", tr(i18n::Text::Settings), true, None::<&str>)?,
            &MenuItem::with_id(app, "edit", edit_label, true, hotkey.as_deref().map(hotkey_label).as_deref())?,
            &MenuItem::with_id(app, "refresh", tr(i18n::Text::RefreshCalendars), true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &CheckMenuItem::with_id(app, "embedded", tr(i18n::Text::ShowBehindIcons), true, embedded, None::<&str>)?,
            &CheckMenuItem::with_id(app, "autostart", tr(i18n::Text::StartWithWindows), true, autostart, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "quit", tr(i18n::Text::Quit), true, None::<&str>)?,
        ],
    )?;
    if let Some(v) = update {
        menu.prepend(&PredefinedMenuItem::separator(app)?)?;
        menu.prepend(&MenuItem::with_id(app, "update", i18n::tr(lang, i18n::Text::RestartToUpdate, &v), true, None::<&str>)?)?;
    }
    Ok(menu)
}

/// "ctrl+alt+w" -> "Ctrl+Alt+W" for menus.
fn hotkey_label(s: &str) -> String {
    s.split('+')
        .map(|p| {
            let mut c = p.chars();
            c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default()
        })
        .collect::<Vec<_>>()
        .join("+")
}

fn refresh_tray(app: &AppHandle) {
    if let (Some(tray), Ok(menu)) = (app.tray_by_id(TRAY_ID), build_tray_menu(app)) {
        let _ = tray.set_menu(Some(menu));
    }
}

fn on_tray_menu(app: &AppHandle, id: &str) {
    match id {
        "edit" => toggle_edit(app),
        "embedded" => {
            let embedded = lock(app).settings.as_ref().is_none_or(settings::wants_embedded);
            update_setting(app, "/placement/mode", Value::from(if embedded { "floating" } else { "embedded" }));
        }
        "autostart" => {
            let on = lock(app).settings.as_ref().and_then(|v| v.pointer("/general/startWithWindows")).and_then(Value::as_bool).unwrap_or(true);
            update_setting(app, "/general/startWithWindows", Value::from(!on));
        }
        "settings" => open_settings(app),
        "refresh" => calendars::refresh(app, None),
        "update" => {
            let h = app.clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = updates::install_update(h).await {
                    log::warn!("update failed: {e}");
                }
            });
        }
        "quit" => quit(app),
        _ => {}
    }
}

/// Changes one field from the Rust side and broadcasts the new document.
pub(crate) fn update_setting(app: &AppHandle, pointer: &str, value: Value) {
    let doc = {
        let st = lock(app);
        let mut doc = st.settings.clone().unwrap_or_else(|| Value::Object(Default::default()));
        settings::set_pointer(&mut doc, pointer, value);
        doc
    };
    if let Err(e) = save_settings(app.clone(), doc) {
        log::error!("{e}");
    }
}

fn sync_autostart(app: &AppHandle, doc: &Value) {
    let Some(want) = doc.pointer("/general/startWithWindows").and_then(Value::as_bool) else { return };
    if cfg!(debug_assertions) {
        // Don't register development builds to run at login.
        return;
    }
    apply_autostart(app, want);
}

/// Starts StephsCal at sign-in through the sign-in task (no Windows startup
/// delay). Falls back to the Run entry only if Task Scheduler refuses.
/// Runs in the background: Task Scheduler calls take a moment.
fn apply_autostart(app: &AppHandle, want: bool) {
    let app = app.clone();
    std::thread::spawn(move || {
        let al = app.autolaunch();
        #[cfg(windows)]
        {
            let result = if want { autostart::enable() } else { autostart::disable() };
            match result {
                Ok(()) => {
                    // The task replaces the old Run entry; never both.
                    if al.is_enabled().unwrap_or(false) {
                        let _ = al.disable();
                    }
                    return;
                }
                Err(e) => log::warn!("sign-in task failed ({e}); using the Run entry instead"),
            }
        }
        let result = if want { al.enable() } else { al.disable() };
        if let Err(e) = result {
            log::error!("couldn't change start with Windows: {e}");
        }
    });
}

fn quit(app: &AppHandle) {
    lock(app).quitting = true;
    #[cfg(windows)]
    {
        let host = lock(app).host;
        let labels: Vec<String> = lock(app).canvases.keys().cloned().collect();
        for l in labels {
            if let Some(w) = app.get_webview_window(&l) {
                let _ = w.destroy();
            }
        }
        desktop::repaint_wallpaper(host);
    }
    app.exit(0);
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

    let mut builder = tauri::Builder::default();
    if updates::ENDPOINT.is_some() {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    }
    let app = builder
        // Must be first: a second launch just opens edit mode in the running app.
        // `--settings` (e.g. a Start menu shortcut) opens Settings instead.
        // Opening StephsCal again (Start menu, desktop shortcut) shows the app's
        // window; the sign-in task's --autostart launch never pops anything up.
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if !args.iter().any(|a| a == "--autostart") {
                open_settings(app);
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--autostart"]),
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state == ShortcutState::Pressed {
                        toggle_edit(app);
                    }
                })
                .build(),
        )
        .register_uri_scheme_protocol("wallpaper", |ctx, request| serve_wallpaper(ctx.app_handle(), request.uri().path()))
        .register_uri_scheme_protocol("photo", |ctx, request| photos::serve(ctx.app_handle(), request.uri().path()))
        .register_uri_scheme_protocol("wpicture", |ctx, request| pictures::serve(ctx.app_handle(), request.uri().path()))
        .invoke_handler(tauri::generate_handler![
            load_settings,
            save_settings,
            canvas_info,
            set_edit_mode,
            report_hit_rects,
            set_front_region,
            placement_status,
            show_settings,
            list_monitors,
            set_edit_hotkey,
            set_edit_hotkey_enabled,
            export_settings,
            import_settings,
            autostart_enabled,
            updates::check_for_update,
            updates::install_update,
            updates::pending_update,
            open_event_link,
            windows_region,
            photos::pick_photo_folder,
            photos::list_photos,
            pictures::pick_widget_picture,
            pictures::prune_pictures,
            eyedropper::pick_screen_color,
            calendars::holiday_feeds,
            calendars::add_calendar,
            calendars::update_calendar_link,
            calendars::remove_calendar,
            calendars::refresh_calendars,
            calendars::calendar_data,
        ])
        .setup(|app| {
            if let Ok(local) = app.path().app_local_data_dir() {
                record_crashes(local.join("crash.log"));
            }
            let dir = app.path().app_config_dir()?;
            let file = settings::SettingsFile::new(&dir);
            let loaded = file.load();
            let first_run = loaded.is_none();
            {
                // Widget pictures no widget uses any more.
                let (handle, doc) = (app.handle().clone(), loaded.clone());
                std::thread::spawn(move || pictures::prune(&handle, doc.as_ref()));
            }
            let hotkey = loaded
                .as_ref()
                .and_then(|v| v.pointer("/general/editHotkey"))
                .and_then(Value::as_str)
                .unwrap_or(DEFAULT_EDIT_SHORTCUT)
                .to_ascii_lowercase();
            let hotkey_enabled = loaded
                .as_ref()
                .and_then(|v| v.pointer("/general/editHotkeyEnabled"))
                .and_then(Value::as_bool)
                .unwrap_or(true);
            app.manage(Mutex::new(AppState {
                file,
                settings: loaded,
                edit_mode: false,
                status: PlacementStatus { requested: "embedded", effective: "embedded", reason: None },
                quitting: false,
                #[cfg(windows)]
                host: None,
                #[cfg(windows)]
                canvases: HashMap::new(),
                #[cfg(windows)]
                monitors: Vec::new(),
                #[cfg(windows)]
                wallpaper_versions: HashMap::new(),
                next_canvas_id: 0,
                hotkey: hotkey.clone(),
                hotkey_enabled,
                update_version: None,
            }));

            app.manage(calendars::SyncState::new());
            let handle = app.handle().clone();
            calendars::prune(&handle);
            calendars::spawn_scheduler(handle.clone());
            updates::spawn_checker(handle.clone());
            // First run, still no calendars, or launched with --settings: open Settings.
            // Started from the Start menu or a shortcut (not at sign-in): show the app.
            let mut wants_settings = !std::env::args().any(|a| a == "--autostart");
            // Just updated: the installer restarts us with the old arguments, so
            // the note decides. An update the user asked for reopens Settings; an
            // automatic one starts quietly and says it updated.
            if let Some(note) = updates::take_relaunch_note(&handle) {
                wants_settings = note.open_settings;
                if !note.open_settings {
                    let h = handle.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(std::time::Duration::from_secs(3));
                        updates::announce_updated(&h, &note.version);
                    });
                }
            }
            let setup_done = current_settings(&handle)
                .and_then(|v| v.pointer("/general/setupDone").and_then(Value::as_bool))
                .unwrap_or(false);
            if wants_settings || first_run || !setup_done || calendars::calendar_refs(current_settings(&handle).as_ref()).is_empty() {
                open_settings(&handle);
            }
            // Keep the sign-in task pointing at this exe (it moves if reinstalled
            // elsewhere) and move older installs off the delayed Run entry.
            if !cfg!(debug_assertions) {
                let want = current_settings(&handle)
                    .and_then(|v| v.pointer("/general/startWithWindows").and_then(Value::as_bool))
                    .unwrap_or(true);
                apply_autostart(&handle, want);
            }
            if hotkey_enabled && handle.global_shortcut().register(hotkey.as_str()).is_err() {
                log::warn!("couldn't register {hotkey}; falling back to {DEFAULT_EDIT_SHORTCUT}");
                if hotkey != DEFAULT_EDIT_SHORTCUT && handle.global_shortcut().register(DEFAULT_EDIT_SHORTCUT).is_ok() {
                    lock(&handle).hotkey = DEFAULT_EDIT_SHORTCUT.into();
                }
            }

            let menu = build_tray_menu(&handle)?;
            let mut tray = TrayIconBuilder::with_id(TRAY_ID)
                .tooltip("StephsCal")
                .menu(&menu)
                .show_menu_on_left_click(true)
                .on_menu_event(|app, event| on_tray_menu(app, event.id().as_ref()));
            // A simplified icon that stays readable at tray size.
            match tauri::image::Image::from_bytes(include_bytes!("../icons/tray.png")) {
                Ok(icon) => tray = tray.icon(icon),
                Err(_) => {
                    if let Some(icon) = app.default_window_icon() {
                        tray = tray.icon(icon.clone());
                    }
                }
            }
            tray.build(app)?;

            #[cfg(windows)]
            {
                sync_canvases(&handle, wallpaper::monitors());
                apply_placement(&handle);
                spawn_watchdog(handle.clone());
                spawn_alert_watcher(handle.clone());
                spawn_cursor_tracker(handle);
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building StephsCal");

    app.run(|app, event| match event {
        // Canvases come and go with monitors; only the tray's Quit ends the app.
        RunEvent::ExitRequested { api, code, .. } => {
            if code.is_none() && !lock(app).quitting {
                api.prevent_exit();
            }
        }
        RunEvent::Exit => {
            #[cfg(windows)]
            desktop::repaint_wallpaper(lock(app).host);
        }
        _ => {}
    });
}

/// Serves `http://wallpaper.localhost/<canvas label>`: the current wallpaper
/// image of that canvas' monitor. Only files Explorer reports as the wallpaper
/// are ever read.
fn serve_wallpaper(app: &AppHandle, path: &str) -> tauri::http::Response<Vec<u8>> {
    let not_found = || {
        tauri::http::Response::builder().status(404).body(Vec::new()).expect("static response")
    };
    #[cfg(windows)]
    {
        let label = path.trim_start_matches('/');
        let monitor_id = match lock(app).canvases.get(label) {
            Some(c) => c.monitor.id.clone(),
            None => return not_found(),
        };
        let Some(file) = wallpaper::info(&monitor_id).path else { return not_found() };
        match std::fs::read(&file) {
            Ok(bytes) => tauri::http::Response::builder()
                .header("Content-Type", wallpaper::sniff_mime(&bytes))
                .header("Cache-Control", "no-store")
                // Liquid glass draws it into a canvas, which needs CORS to read it back.
                .header("Access-Control-Allow-Origin", "*")
                .body(bytes)
                .unwrap_or_else(|_| not_found()),
            Err(_) => not_found(),
        }
    }
    #[cfg(not(windows))]
    {
        let _ = (app, path);
        not_found()
    }
}

/// A panic ends the app (`panic = "abort"`) without a trace: note where in
/// `crash.log` in the local data folder first (kept small; no settings or
/// calendar data, only the panic message and source location).
fn record_crashes(path: std::path::PathBuf) {
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let when = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
        let thread = std::thread::current().name().unwrap_or("unnamed").to_string();
        let line = format!("{when} [{thread}] v{} {info}
", env!("CARGO_PKG_VERSION"));
        let keep = std::fs::read_to_string(&path).unwrap_or_default();
        // Keep the last ~32 KB.
        let cut = keep.len().saturating_sub(32_000);
        let cut = (cut..keep.len()).find(|&i| keep.is_char_boundary(i)).unwrap_or(keep.len());
        let keep = &keep[cut..];
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = std::fs::write(&path, format!("{keep}{line}"));
        previous(info);
    }));
}

#[cfg(test)]
mod tests {
    use super::{pointer_change, HitRect, PointerAt};

    #[test]
    fn a_region_stays_inside_its_monitor() {
        use super::{within, PxRect};
        let m = PxRect { x: 1920, y: 0, width: 1920, height: 1080 };
        assert_eq!(within(m, None), m);
        assert_eq!(within(m, Some(PxRect { x: 0, y: 800, width: 1920, height: 280 })), PxRect { x: 1920, y: 800, width: 1920, height: 280 });
        // Too big or off the edge: cut to fit.
        assert_eq!(within(m, Some(PxRect { x: -50, y: 900, width: 5000, height: 500 })), PxRect { x: 1920, y: 900, width: 1920, height: 180 });
    }

    #[test]
    fn pointer_is_reported_only_near_pets_and_only_when_it_changes() {
        let watch = [HitRect { x: 100.0, y: 100.0, width: 200.0, height: 100.0 }];
        let at = |x, y, desktop| Some(PointerAt { x, y, desktop });
        let desktop = || Some(true);
        // Outside every watched area: nothing to say, and the desktop isn't even asked.
        assert_eq!(pointer_change(&watch, 10.0, 10.0, || unreachable!(), None), None);
        // Moves in, then moves inside.
        assert_eq!(pointer_change(&watch, 150.0, 150.0, desktop, None), Some(at(150.0, 150.0, true)));
        assert_eq!(pointer_change(&watch, 160.0, 150.0, desktop, at(150.0, 150.0, true)), Some(at(160.0, 150.0, true)));
        // Holding still sends nothing.
        assert_eq!(pointer_change(&watch, 160.0, 150.0, desktop, at(160.0, 150.0, true)), None);
        // An app takes focus: still seen, but not on the desktop.
        assert_eq!(pointer_change(&watch, 160.0, 150.0, || Some(false), at(160.0, 150.0, true)), Some(at(160.0, 150.0, false)));
        // Over an app window: gone.
        assert_eq!(pointer_change(&watch, 160.0, 150.0, || None, at(160.0, 150.0, false)), Some(None));
        // Leaving is reported once.
        assert_eq!(pointer_change(&watch, 500.0, 150.0, desktop, at(160.0, 150.0, true)), Some(None));
        assert_eq!(pointer_change(&[], 150.0, 150.0, desktop, None), None);
    }

    use super::event_link_allowed;

    #[test]
    fn event_cards_only_open_calendar_sites() {
        assert!(event_link_allowed("https://calendar.google.com/calendar/r/day/2026/11/26"));
        assert!(event_link_allowed("https://outlook.live.com/calendar/view/day/2026/11/26"));
        assert!(!event_link_allowed("http://calendar.google.com/calendar"));
        assert!(!event_link_allowed("https://calendar.google.com.evil.example/"));
        assert!(!event_link_allowed("https://example.com/https://calendar.google.com/"));
        assert!(!event_link_allowed("https://calendar.google.com/ x"));
    }
}
