//! Updates from GitHub Releases.
//!
//! Off unless the build sets `STEPHSCAL_UPDATE_URL` (the release workflow
//! does: `https://github.com/<owner>/<repo>/releases/latest/download/latest.json`).
//! Local and private builds therefore never phone home. Updates are verified
//! against the public key in `tauri.conf.json` (`plugins.updater.pubkey`); the
//! private signing key only ever lives on the publisher's machine / CI secret.
//!
//! Published builds check a minute after start-up and then every 6 hours.
//! Installing is the user's choice:
//! - `general.installUpdatesAutomatically` off (the default): a Windows
//!   notification says an update is ready (once per version), the tray and
//!   the Settings window offer it, and nothing installs until the user says so.
//! - on: the update installs quietly while nobody is editing widgets or using
//!   the Settings window, StephsCal restarts by itself and says it updated.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

/// Where to look for `latest.json`, baked in at build time.
pub const ENDPOINT: Option<&str> = option_env!("STEPHSCAL_UPDATE_URL");

const FIRST_CHECK: Duration = Duration::from_secs(60);
const CHECK_EVERY: Duration = Duration::from_secs(6 * 60 * 60);
/// How long an automatic install waits while the user is busy.
const BUSY_RETRY: Duration = Duration::from_secs(10 * 60);
/// A relaunch note older than this is left over from a failed install.
const MARKER_MAX_AGE: Duration = Duration::from_secs(15 * 60);

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    /// False for builds without an update source (local/private builds).
    pub configured: bool,
    pub available: bool,
    pub current: String,
    pub version: Option<String>,
    pub notes: Option<String>,
}

fn current(app: &AppHandle) -> String {
    app.package_info().version.to_string()
}

/// True only when the user turned on automatic installs.
pub fn auto_install(settings: Option<&Value>) -> bool {
    settings.and_then(|s| s.pointer("/general/installUpdatesAutomatically")).and_then(Value::as_bool).unwrap_or(false)
}

/// The version the user was last told about, so each version notifies once.
fn notified_version(settings: Option<&Value>) -> Option<String> {
    settings.and_then(|s| s.pointer("/general/updateNotified")).and_then(Value::as_str).map(str::to_owned)
}

async fn find(app: &AppHandle) -> Result<Option<tauri_plugin_updater::Update>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let Some(url) = ENDPOINT else { return Ok(None) };
    let url = url.parse().map_err(|_| "The update address is invalid.".to_string())?;
    let updater = app
        .updater_builder()
        .endpoints(vec![url])
        .map_err(|_| "The update address is invalid.".to_string())?
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|_| "Updates aren't available in this build.".to_string())?;
    updater
        .check()
        .await
        .map_err(|_| "Couldn't check for updates. Check your internet connection and try again.".to_string())
}

#[tauri::command]
pub async fn check_for_update(app: AppHandle) -> Result<UpdateInfo, String> {
    let mut info = UpdateInfo { configured: ENDPOINT.is_some(), available: false, current: current(&app), version: None, notes: None };
    if ENDPOINT.is_none() {
        return Ok(info);
    }
    match find(&app).await? {
        Some(update) => {
            info.available = true;
            info.version = Some(update.version.clone());
            info.notes = update.body.clone();
            crate::set_update_available(&app, Some(update.version.clone()));
        }
        None => crate::set_update_available(&app, None),
    }
    Ok(info)
}

/// What the last check found, without going online (for the Settings banner).
#[tauri::command]
pub fn pending_update(app: AppHandle) -> Option<String> {
    crate::update_version(&app)
}

/// Downloads, verifies and installs the update; StephsCal restarts and
/// reopens the Settings window. (Used by the Settings window and the tray.)
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    install(&app, true).await
}

/// Left in the data folder just before installing, read by the relaunched app.
#[derive(Serialize, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RelaunchNote {
    pub version: String,
    /// Reopen the Settings window (the user asked for the update) or start
    /// quietly and just say it updated (automatic install).
    pub open_settings: bool,
}

fn note_path(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_local_data_dir().ok().map(|d| d.join("update-relaunch.json"))
}

async fn install(app: &AppHandle, open_settings: bool) -> Result<(), String> {
    let Some(update) = find(app).await? else { return Err("You already have the latest version.".into()) };
    let bytes = update.download(|_, _| {}, || {}).await.map_err(|_| "The update couldn't be downloaded. Try again later.".to_string())?;
    if let Some(path) = note_path(app) {
        let note = RelaunchNote { version: update.version.clone(), open_settings };
        let _ = std::fs::create_dir_all(path.parent().unwrap_or(&path));
        let _ = std::fs::write(&path, serde_json::to_vec(&note).unwrap_or_default());
    }
    // On Windows this starts the installer and exits; the installer restarts StephsCal.
    let result = update.install(bytes);
    if let Some(path) = note_path(app) {
        let _ = std::fs::remove_file(path);
    }
    result.map_err(|_| "The update couldn't be installed. Try again later.".to_string())?;
    app.restart();
}

/// Reads (and removes) the note from an update that just installed.
pub fn take_relaunch_note(app: &AppHandle) -> Option<RelaunchNote> {
    let path = note_path(app)?;
    let fresh = std::fs::metadata(&path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.elapsed().ok())
        .is_some_and(|age| age < MARKER_MAX_AGE);
    let text = std::fs::read(&path).ok();
    let _ = std::fs::remove_file(&path);
    if !fresh {
        return None;
    }
    serde_json::from_slice(&text?).ok()
}

/// Busy = editing widgets or using the Settings window: don't restart under them.
fn user_is_busy(app: &AppHandle) -> bool {
    crate::edit_mode(app) || app.get_webview_window("settings").is_some()
}

/// Checks a minute after start-up, then every 6 hours.
pub fn spawn_checker(app: AppHandle) {
    if ENDPOINT.is_none() {
        return;
    }
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(FIRST_CHECK).await;
        loop {
            let mut wait = CHECK_EVERY;
            match find(&app).await {
                Ok(Some(update)) => {
                    let version = update.version.clone();
                    crate::set_update_available(&app, Some(version.clone()));
                    let _ = app.emit("update-available", &version);
                    let settings = crate::current_settings(&app);
                    if auto_install(settings.as_ref()) {
                        if user_is_busy(&app) {
                            wait = BUSY_RETRY;
                        } else if let Err(e) = install(&app, false).await {
                            log::warn!("automatic update failed: {e}");
                        }
                    } else if notified_version(settings.as_ref()).as_deref() != Some(version.as_str()) {
                        let lang = crate::i18n::language(settings.as_ref());
                        notify(
                            &app,
                            &crate::i18n::tr(lang, crate::i18n::Text::UpdateReadyTitle, ""),
                            &crate::i18n::tr(lang, crate::i18n::Text::UpdateReadyBody, &version),
                        );
                        crate::update_setting(&app, "/general/updateNotified", Value::from(version));
                    }
                }
                Ok(None) => crate::set_update_available(&app, None),
                Err(e) => log::info!("update check failed: {e}"),
            }
            tokio::time::sleep(wait).await;
        }
    });
}

/// After an automatic install: say what happened.
pub fn announce_updated(app: &AppHandle, version: &str) {
    let lang = crate::i18n::language(crate::current_settings(app).as_ref());
    notify(
        app,
        &crate::i18n::tr(lang, crate::i18n::Text::UpdatedTitle, ""),
        &crate::i18n::tr(lang, crate::i18n::Text::UpdatedBody, version),
    );
}

/// A Windows notification; selecting it opens the Settings window.
#[cfg(windows)]
pub fn notify(app: &AppHandle, title: &str, body: &str) {
    use tauri_winrt_notification::Toast;
    // Installed copies are known to Windows by the bundle identifier (the
    // installer puts it on the Start menu shortcut). Dev builds borrow
    // PowerShell's so notifications still show.
    let id = if cfg!(debug_assertions) { Toast::POWERSHELL_APP_ID.to_string() } else { app.config().identifier.clone() };
    let h = app.clone();
    let result = Toast::new(&id)
        .title(title)
        .text1(body)
        .on_activated(move |_| {
            let h2 = h.clone();
            let _ = h.run_on_main_thread(move || crate::open_settings(&h2));
            Ok(())
        })
        .show();
    if let Err(e) = result {
        log::warn!("couldn't show a notification: {e}");
    }
}

#[cfg(not(windows))]
pub fn notify(_app: &AppHandle, _title: &str, _body: &str) {}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn installs_automatically_only_when_turned_on() {
        assert!(!auto_install(None));
        assert!(!auto_install(Some(&json!({ "general": {} }))));
        // The old "check automatically" switch never means "install".
        assert!(!auto_install(Some(&json!({ "general": { "autoUpdate": true } }))));
        assert!(auto_install(Some(&json!({ "general": { "installUpdatesAutomatically": true } }))));
    }

    #[test]
    fn remembers_which_version_it_announced() {
        assert_eq!(notified_version(Some(&json!({ "general": { "updateNotified": "1.2.0" } }))).as_deref(), Some("1.2.0"));
        assert_eq!(notified_version(Some(&json!({ "general": {} }))), None);
    }

    #[test]
    fn relaunch_note_round_trips() {
        let note = RelaunchNote { version: "1.2.0".into(), open_settings: false };
        let text = serde_json::to_string(&note).unwrap();
        assert_eq!(text, r#"{"version":"1.2.0","openSettings":false}"#);
        assert_eq!(serde_json::from_str::<RelaunchNote>(&text).unwrap(), note);
    }
}
