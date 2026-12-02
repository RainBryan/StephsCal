//! Calendar sync: secret links, downloading, the offline cache and the
//! refresh schedule.
//!
//! Privacy rules (see CLAUDE.md):
//! - A calendar's link is a credential. It is stored only in Windows
//!   Credential Manager, is never sent to the webview, and never logged.
//! - Downloaded calendar data is cached encrypted with DPAPI (only this
//!   Windows user can read it) so widgets work offline.
//!
//! Parsing and recurrence expansion happen in TypeScript (`src/calendar/`);
//! this module hands the webviews raw ICS text.

use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};

const KEYRING_SERVICE: &str = "StephsCal";
const MAX_ICS_BYTES: usize = 25 * 1024 * 1024;
const DEFAULT_REFRESH_MINUTES: u64 = 15;

// ---------------------------------------------------------------------------
// Pure helpers (unit tested)
// ---------------------------------------------------------------------------

/// Cleans up a pasted link. Accepts `webcal://` (what Outlook and Apple
/// hand out) and turns it into https. Only https is allowed, because the link
/// itself is the secret.
pub fn normalize_url(input: &str) -> Result<String, String> {
    let trimmed = input.trim().trim_matches(|c| c == '"' || c == '\'' || c == '<' || c == '>');
    if trimmed.is_empty() {
        return Err("Paste your calendar's iCal link.".into());
    }
    let lower = trimmed.to_ascii_lowercase();
    let candidate = if lower.starts_with("webcal://") {
        format!("https://{}", &trimmed["webcal://".len()..])
    } else if lower.starts_with("webcals://") {
        format!("https://{}", &trimmed["webcals://".len()..])
    } else {
        trimmed.to_string()
    };
    let url = reqwest::Url::parse(&candidate)
        .map_err(|_| "That doesn't look like a link. Copy the whole iCal address and try again.".to_string())?;
    if url.scheme() != "https" {
        return Err("Use the https iCal link (it should start with https:// or webcal://).".into());
    }
    if url.host_str().is_none_or(|h| h.is_empty()) {
        return Err("That doesn't look like a link. Copy the whole iCal address and try again.".into());
    }
    Ok(url.to_string())
}

/// Which service a link belongs to, for icons and help text.
pub fn provider(url: &str) -> &'static str {
    let host = reqwest::Url::parse(url).ok().and_then(|u| u.host_str().map(str::to_ascii_lowercase));
    match host.as_deref() {
        Some(h) if h == "calendar.google.com" || h.ends_with(".google.com") => "google",
        Some(h) if h.contains("outlook.") || h.ends_with("office365.com") || h.ends_with("live.com") => "outlook",
        _ => "ics",
    }
}

/// The calendar's own name (`X-WR-CALNAME`), if it has one.
pub fn calendar_name(ics: &str) -> Option<String> {
    // Unfold continuation lines (RFC 5545 §3.1) for the header we need.
    let mut unfolded = String::new();
    for line in ics.lines().take(400) {
        if let Some(rest) = line.strip_prefix([' ', '\t']) {
            unfolded.push_str(rest);
        } else {
            unfolded.push('\n');
            unfolded.push_str(line);
        }
    }
    unfolded.lines().find_map(|l| {
        let (key, value) = l.split_once(':')?;
        let name = key.split(';').next()?;
        (name.eq_ignore_ascii_case("X-WR-CALNAME")).then(|| {
            value.replace("\\,", ",").replace("\\;", ";").replace("\\n", " ").replace("\\\\", "\\").trim().to_string()
        })
    })
    .filter(|n| !n.is_empty())
}

pub fn looks_like_ics(body: &str) -> bool {
    body.trim_start_matches('\u{feff}').trim_start().get(..15).is_some_and(|s| s.eq_ignore_ascii_case("BEGIN:VCALENDAR"))
}

/// User-facing message for an HTTP status. Never includes the link.
pub fn status_message(status: u16) -> String {
    match status {
        401 | 403 => "The calendar refused the link. It may have been reset; copy the new link and update it.".into(),
        404 | 410 => "This calendar link no longer works. It may have been reset or unpublished.".into(),
        429 => "The calendar service asked us to slow down. StephsCal will try again later.".into(),
        500..=599 => "The calendar service is having trouble right now. StephsCal will try again.".into(),
        s => format!("The calendar service returned an unexpected response ({s})."),
    }
}

// ---------------------------------------------------------------------------
// Calendar list from settings
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, PartialEq)]
pub struct CalendarRef {
    pub id: String,
    pub enabled: bool,
    pub refresh_minutes: u64,
}

pub fn calendar_refs(settings: Option<&Value>) -> Vec<CalendarRef> {
    let Some(list) = settings.and_then(|s| s.get("calendars")).and_then(Value::as_array) else {
        return Vec::new();
    };
    // Calendars without their own time follow the Performance refresh time.
    let default = settings
        .and_then(|s| s.pointer("/general/defaultRefresh"))
        .and_then(Value::as_u64)
        .unwrap_or(DEFAULT_REFRESH_MINUTES);
    list.iter()
        .filter_map(|c| {
            let id = c.get("id")?.as_str()?.to_string();
            valid_id(&id).then(|| CalendarRef {
                id,
                enabled: c.get("enabled").and_then(Value::as_bool).unwrap_or(true),
                refresh_minutes: c
                    .get("refreshMinutes")
                    .and_then(Value::as_u64)
                    .unwrap_or(default)
                    .clamp(1, 24 * 60),
            })
        })
        .collect()
}

/// Ids become file names and credential names, so only allow a safe charset.
pub fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

// ---------------------------------------------------------------------------
// Secrets (Windows Credential Manager)
// ---------------------------------------------------------------------------

fn entry(id: &str) -> keyring::Result<keyring::Entry> {
    keyring::Entry::new(KEYRING_SERVICE, &format!("calendar:{id}"))
}

fn save_secret(id: &str, url: &str) -> Result<(), String> {
    entry(id)
        .and_then(|e| e.set_password(url))
        .map_err(|_| "Couldn't save the link to Windows Credential Manager.".to_string())
}

fn load_secret(id: &str) -> Option<String> {
    entry(id).and_then(|e| e.get_password()).ok()
}

fn delete_secret(id: &str) {
    if let Ok(e) = entry(id) {
        let _ = e.delete_credential();
    }
}

// ---------------------------------------------------------------------------
// Encrypted cache
// ---------------------------------------------------------------------------

#[derive(Serialize, serde::Deserialize)]
struct CacheEntry {
    ics: String,
    fetched_at: u64,
}

fn cache_dir(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_local_data_dir().ok().map(|d| d.join("calendar-cache"))
}

fn cache_path(app: &AppHandle, id: &str) -> Option<PathBuf> {
    cache_dir(app).map(|d| d.join(format!("{id}.bin")))
}

fn write_cache(app: &AppHandle, id: &str, entry: &CacheEntry) {
    let Some(path) = cache_path(app, id) else { return };
    let Ok(json) = serde_json::to_vec(entry) else { return };
    let Some(sealed) = dpapi::protect(&json) else { return };
    if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let tmp = path.with_extension("tmp");
    if std::fs::write(&tmp, sealed).is_ok() {
        let _ = std::fs::rename(&tmp, &path);
    }
}

fn read_cache(app: &AppHandle, id: &str) -> Option<CacheEntry> {
    let bytes = std::fs::read(cache_path(app, id)?).ok()?;
    serde_json::from_slice(&dpapi::unprotect(&bytes)?).ok()
}

fn delete_cache(app: &AppHandle, id: &str) {
    if let Some(p) = cache_path(app, id) {
        let _ = std::fs::remove_file(p);
    }
}

#[cfg(windows)]
mod dpapi {
    use windows::Win32::Foundation::{HLOCAL, LocalFree};
    use windows::Win32::Security::Cryptography::{
        CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN, CryptProtectData, CryptUnprotectData,
    };

    fn run(data: &[u8], protect: bool) -> Option<Vec<u8>> {
        let input = CRYPT_INTEGER_BLOB { cbData: data.len() as u32, pbData: data.as_ptr() as *mut u8 };
        let mut out = CRYPT_INTEGER_BLOB::default();
        unsafe {
            let ok = if protect {
                CryptProtectData(&input, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out)
            } else {
                CryptUnprotectData(&input, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out)
            };
            ok.ok()?;
            let bytes = std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec();
            let _ = LocalFree(Some(HLOCAL(out.pbData as *mut _)));
            Some(bytes)
        }
    }

    pub fn protect(data: &[u8]) -> Option<Vec<u8>> {
        run(data, true)
    }

    pub fn unprotect(data: &[u8]) -> Option<Vec<u8>> {
        run(data, false)
    }
}

#[cfg(not(windows))]
mod dpapi {
    pub fn protect(data: &[u8]) -> Option<Vec<u8>> {
        Some(data.to_vec())
    }
    pub fn unprotect(data: &[u8]) -> Option<Vec<u8>> {
        Some(data.to_vec())
    }
}

// ---------------------------------------------------------------------------
// Sync state and downloading
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarStatus {
    pub id: String,
    /// Unix ms of the last successful download (from cache on startup).
    pub last_success: Option<u64>,
    pub last_attempt: Option<u64>,
    pub syncing: bool,
    pub error: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarData {
    pub id: String,
    pub ics: Option<String>,
    pub status: CalendarStatus,
}

pub struct SyncState {
    client: reqwest::Client,
    statuses: Mutex<HashMap<String, CalendarStatus>>,
}

impl SyncState {
    pub fn new() -> Self {
        let client = reqwest::Client::builder()
            .user_agent(concat!("StephsCal/", env!("CARGO_PKG_VERSION")))
            .timeout(Duration::from_secs(30))
            .connect_timeout(Duration::from_secs(10))
            .https_only(true)
            .build()
            .expect("HTTP client");
        SyncState { client, statuses: Mutex::new(HashMap::new()) }
    }

    fn statuses(&self) -> std::sync::MutexGuard<'_, HashMap<String, CalendarStatus>> {
        self.statuses.lock().unwrap_or_else(|e| e.into_inner())
    }
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

async fn download(client: &reqwest::Client, url: &str) -> Result<String, String> {
    let mut resp = client.get(url).send().await.map_err(|e| {
        if e.is_timeout() {
            "The calendar took too long to respond. StephsCal will try again.".to_string()
        } else {
            "Couldn't reach the calendar. Check your internet connection.".to_string()
        }
    })?;
    if !resp.status().is_success() {
        return Err(status_message(resp.status().as_u16()));
    }
    let mut body = Vec::new();
    while let Some(chunk) = resp.chunk().await.map_err(|_| "The download was interrupted.".to_string())? {
        body.extend_from_slice(&chunk);
        if body.len() > MAX_ICS_BYTES {
            return Err("This calendar is too large to load (over 25 MB).".into());
        }
    }
    let text = String::from_utf8_lossy(&body).into_owned();
    if !looks_like_ics(&text) {
        return Err("That link didn't return a calendar. Make sure you copied the iCal (ICS) address, not the regular web link.".into());
    }
    Ok(text)
}

fn sync(app: &AppHandle) -> tauri::State<'_, SyncState> {
    app.state::<SyncState>()
}

fn emit_status(app: &AppHandle, status: &CalendarStatus) {
    let _ = app.emit("calendar-status", status);
}

/// Downloads one calendar, updates the cache and tells every window.
pub async fn refresh_one(app: AppHandle, id: String) {
    {
        let st = sync(&app);
        let mut map = st.statuses();
        let s = map.entry(id.clone()).or_insert_with(|| CalendarStatus { id: id.clone(), ..Default::default() });
        if s.syncing {
            return;
        }
        s.syncing = true;
        s.last_attempt = Some(now_ms());
        emit_status(&app, s);
    }

    let result = match load_secret(&id) {
        None => Err("This calendar's link is missing. Remove it and add it again.".to_string()),
        Some(url) => {
            let client = sync(&app).client.clone();
            download(&client, &url).await
        }
    };

    let status = {
        let st = sync(&app);
        let mut map = st.statuses();
        let s = map.entry(id.clone()).or_insert_with(|| CalendarStatus { id: id.clone(), ..Default::default() });
        s.syncing = false;
        match &result {
            Ok(_) => {
                s.error = None;
                s.last_success = Some(now_ms());
            }
            Err(e) => s.error = Some(e.clone()),
        }
        s.clone()
    };

    match result {
        Ok(ics) => {
            write_cache(&app, &id, &CacheEntry { ics: ics.clone(), fetched_at: status.last_success.unwrap_or(0) });
            let _ = app.emit("calendar-data", CalendarData { id, ics: Some(ics), status });
        }
        Err(_) => emit_status(&app, &status),
    }
}

/// Refreshes the given calendars (or all enabled ones) in the background.
pub fn refresh(app: &AppHandle, ids: Option<Vec<String>>) {
    let refs = calendar_refs(crate::current_settings(app).as_ref());
    let targets: Vec<String> = match ids {
        Some(ids) => ids.into_iter().filter(|id| refs.iter().any(|r| &r.id == id)).collect(),
        None => refs.into_iter().filter(|r| r.enabled).map(|r| r.id).collect(),
    };
    for id in targets {
        tauri::async_runtime::spawn(refresh_one(app.clone(), id));
    }
}

/// Checks every 30 s which calendars are due. A long gap between ticks means
/// the PC was asleep, so everything refreshes shortly after wake-up.
pub fn spawn_scheduler(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(3)).await;
        refresh(&app, None);
        let mut last_tick = SystemTime::now();
        loop {
            tokio::time::sleep(crate::power::CALENDAR_CHECK_EVERY).await;
            let now = SystemTime::now();
            let gap = now.duration_since(last_tick).unwrap_or_default();
            last_tick = now;
            if gap > Duration::from_secs(120) {
                // Give the network a moment to come back after resume.
                tokio::time::sleep(Duration::from_secs(10)).await;
                refresh(&app, None);
                continue;
            }
            let refs = calendar_refs(crate::current_settings(&app).as_ref());
            let due: Vec<String> = {
                let st = sync(&app);
                let map = st.statuses();
                let t = now_ms();
                refs.into_iter()
                    .filter(|r| r.enabled)
                    .filter(|r| match map.get(&r.id).and_then(|s| s.last_attempt) {
                        Some(last) => t.saturating_sub(last) >= r.refresh_minutes * 60_000,
                        None => true,
                    })
                    .map(|r| r.id)
                    .collect()
            };
            if !due.is_empty() {
                refresh(&app, Some(due));
            }
        }
    });
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NewCalendar {
    id: String,
    name: Option<String>,
    provider: &'static str,
}

/// Validates a link by downloading it, then stores it. The frontend adds the
/// returned id to settings.
#[tauri::command]
pub async fn add_calendar(app: AppHandle, url: String) -> Result<NewCalendar, String> {
    let url = normalize_url(&url)?;
    let client = sync(&app).client.clone();
    let ics = download(&client, &url).await?;
    let id = uuid::Uuid::new_v4().simple().to_string();
    save_secret(&id, &url)?;
    let t = now_ms();
    write_cache(&app, &id, &CacheEntry { ics: ics.clone(), fetched_at: t });
    let status = CalendarStatus { id: id.clone(), last_success: Some(t), last_attempt: Some(t), ..Default::default() };
    sync(&app).statuses().insert(id.clone(), status.clone());
    let name = calendar_name(&ics);
    let _ = app.emit("calendar-data", CalendarData { id: id.clone(), ics: Some(ics), status });
    Ok(NewCalendar { id, name, provider: provider(&url) })
}

/// Replaces the link of an existing calendar (e.g. after the user reset it).
#[tauri::command]
pub async fn update_calendar_link(app: AppHandle, id: String, url: String) -> Result<(), String> {
    if !valid_id(&id) {
        return Err("Unknown calendar.".into());
    }
    let url = normalize_url(&url)?;
    let client = sync(&app).client.clone();
    download(&client, &url).await?;
    save_secret(&id, &url)?;
    refresh_one(app, id).await;
    Ok(())
}

#[tauri::command]
pub fn remove_calendar(app: AppHandle, id: String) {
    if !valid_id(&id) {
        return;
    }
    delete_secret(&id);
    delete_cache(&app, &id);
    sync(&app).statuses().remove(&id);
}

#[tauri::command]
pub fn refresh_calendars(app: AppHandle, ids: Option<Vec<String>>) {
    refresh(&app, ids);
}

/// The Google holiday calendar id ("en.usa", "en.christian") a link points
/// at, if it's one of Google's public holiday calendars.
pub fn holiday_feed_id(url: &str) -> Option<String> {
    let rest = url.strip_prefix("https://calendar.google.com/calendar/ical/")?;
    let id = rest.split('/').next()?;
    let lower = id.to_ascii_lowercase();
    let end = lower.find("%23holiday%40group.v.calendar.google.com").or_else(|| lower.find("#holiday@group.v.calendar.google.com"))?;
    let base = &id[..end];
    (!base.is_empty() && base.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_')).then(|| base.to_string())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HolidayFeed {
    /// StephsCal's calendar id.
    pub id: String,
    /// Google's public holiday calendar id ("en.usa.official"). Not a secret.
    pub holiday: String,
}

/// Which of the user's calendars are Google holiday calendars (so a
/// hand-added "Holidays in United States" isn't added twice). Only the
/// public holiday id is returned, never the link.
#[tauri::command]
pub fn holiday_feeds(app: AppHandle) -> Vec<HolidayFeed> {
    calendar_refs(crate::current_settings(&app).as_ref())
        .into_iter()
        .filter_map(|r| {
            let holiday = holiday_feed_id(&load_secret(&r.id)?)?;
            Some(HolidayFeed { id: r.id, holiday })
        })
        .collect()
}

/// Cached data and status for every calendar in settings.
#[tauri::command]
pub fn calendar_data(app: AppHandle) -> Vec<CalendarData> {
    let refs = calendar_refs(crate::current_settings(&app).as_ref());
    refs.into_iter()
        .map(|r| {
            let cached = read_cache(&app, &r.id);
            let status = {
                let st = sync(&app);
                let mut map = st.statuses();
                let s = map.entry(r.id.clone()).or_insert_with(|| CalendarStatus { id: r.id.clone(), ..Default::default() });
                if s.last_success.is_none() {
                    s.last_success = cached.as_ref().map(|c| c.fetched_at);
                }
                s.clone()
            };
            CalendarData { id: r.id, ics: cached.map(|c| c.ics), status }
        })
        .collect()
}

/// Removes secrets and cache files for calendars no longer in settings
/// (e.g. removed while the app was closed or after a crash).
pub fn prune(app: &AppHandle) {
    // Without a settings file we can't tell what's in use; never delete then.
    let Some(settings) = crate::current_settings(app) else { return };
    let keep: Vec<String> = calendar_refs(Some(&settings)).into_iter().map(|r| r.id).collect();
    let Some(dir) = cache_dir(app) else { return };
    let Ok(entries) = std::fs::read_dir(dir) else { return };
    for e in entries.flatten() {
        let name = e.file_name().to_string_lossy().to_string();
        if let Some(id) = name.strip_suffix(".bin")
            && valid_id(id)
            && !keep.iter().any(|k| k == id)
        {
            delete_cache(app, id);
            delete_secret(id);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn normalizes_links() {
        assert_eq!(normalize_url("  webcal://example.com/a.ics ").unwrap(), "https://example.com/a.ics");
        assert_eq!(normalize_url("\"https://example.com/x.ics\"").unwrap(), "https://example.com/x.ics");
        assert!(normalize_url("http://example.com/a.ics").is_err());
        assert!(normalize_url("ftp://example.com").is_err());
        assert!(normalize_url("not a link").is_err());
        assert!(normalize_url("").is_err());
    }

    #[test]
    fn recognizes_google_holiday_calendars() {
        let feed = |id: &str| format!("https://calendar.google.com/calendar/ical/{id}/public/basic.ics");
        assert_eq!(holiday_feed_id(&feed("en.usa%23holiday%40group.v.calendar.google.com")).as_deref(), Some("en.usa"));
        assert_eq!(holiday_feed_id(&feed("en.uk.official%23holiday%40group.v.calendar.google.com")).as_deref(), Some("en.uk.official"));
        assert_eq!(holiday_feed_id(&feed("en.hong_kong.official%23holiday%40group.v.calendar.google.com")).as_deref(), Some("en.hong_kong.official"));
        assert_eq!(holiday_feed_id("https://calendar.google.com/calendar/ical/x%40gmail.com/private-abc/basic.ics"), None);
        assert_eq!(holiday_feed_id("https://example.com/calendar/ical/en.usa%23holiday%40group.v.calendar.google.com/public/basic.ics"), None);
    }

    #[test]
    fn detects_providers() {
        assert_eq!(provider("https://calendar.google.com/calendar/ical/x/private-y/basic.ics"), "google");
        assert_eq!(provider("https://outlook.live.com/owa/calendar/x/y/calendar.ics"), "outlook");
        assert_eq!(provider("https://outlook.office365.com/owa/calendar/x/calendar.ics"), "outlook");
        assert_eq!(provider("https://example.com/cal.ics"), "ics");
    }

    #[test]
    fn reads_calendar_name() {
        let ics = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nX-WR-CALNAME:Family\\, home\r\n stuff\r\nEND:VCALENDAR\r\n";
        assert_eq!(calendar_name(ics).as_deref(), Some("Family, homestuff"));
        assert_eq!(calendar_name("BEGIN:VCALENDAR\r\nEND:VCALENDAR"), None);
    }

    #[test]
    fn recognizes_ics() {
        assert!(looks_like_ics("\u{feff}BEGIN:VCALENDAR\r\n"));
        assert!(looks_like_ics("  begin:vcalendar\n"));
        assert!(!looks_like_ics("<!doctype html>"));
    }

    #[test]
    fn reads_calendar_refs() {
        let s = json!({"calendars": [
            {"id": "abc", "enabled": false, "refreshMinutes": 5},
            {"id": "def"},
            {"id": "../evil"},
            {"name": "no id"}
        ]});
        let refs = calendar_refs(Some(&s));
        assert_eq!(refs.len(), 2);
        assert_eq!(refs[0], CalendarRef { id: "abc".into(), enabled: false, refresh_minutes: 5 });
        assert_eq!(refs[1].refresh_minutes, DEFAULT_REFRESH_MINUTES);
        assert!(calendar_refs(None).is_empty());

        // "Default" (null) follows the Performance refresh time; own times win.
        let s = json!({ "general": { "defaultRefresh": 30 }, "calendars": [{"id": "a", "refreshMinutes": null}, {"id": "b", "refreshMinutes": 5}] });
        let refs = calendar_refs(Some(&s));
        assert_eq!(refs.iter().map(|r| r.refresh_minutes).collect::<Vec<_>>(), [30, 5]);
    }

    #[test]
    fn error_messages_never_mention_links() {
        for code in [401, 403, 404, 410, 429, 500, 302] {
            let m = status_message(code);
            assert!(!m.contains("http"), "{m}");
        }
    }

    #[cfg(windows)]
    #[test]
    fn dpapi_round_trip() {
        let sealed = dpapi::protect(b"hello").unwrap();
        assert_ne!(sealed, b"hello");
        assert_eq!(dpapi::unprotect(&sealed).unwrap(), b"hello");
    }
}
