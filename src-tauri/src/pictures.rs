//! Picture backgrounds for widgets (the widget editor's Look panel).
//!
//! The user picks a picture with Windows' file picker; StephsCal copies it into
//! its own folder (`%LOCALAPPDATA%\com.stephscal.app\widget-pictures`) under a
//! random name, and the settings keep only that name. The webview can only ask
//! for those copies, by that kind of name (`wpicture://localhost/<name>`), so it
//! never sees any other file. Copies no widget uses any more are deleted at
//! start-up. Nothing leaves the PC.

use serde_json::Value;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const MAX_BYTES: u64 = 25 * 1024 * 1024;
const EXTENSIONS: [&str; 6] = ["png", "jpg", "jpeg", "gif", "webp", "bmp"];

fn folder(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_local_data_dir().ok().map(|d| d.join("widget-pictures"))
}

fn mime(ext: &str) -> &'static str {
    match ext {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        _ => "image/bmp",
    }
}

/// Names StephsCal gives its copies: 8-64 of `a-z 0-9 -`, then a picture
/// extension. Nothing else is ever served or kept (schema.ts checks the same).
pub fn valid_name(name: &str) -> bool {
    let Some((stem, ext)) = name.rsplit_once('.') else { return false };
    (8..=64).contains(&stem.len())
        && stem.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        && EXTENSIONS.contains(&ext)
}

/// Every picture name in use: widget backgrounds, your stickers (the list and
/// any widget, Sticker widget or saved profile using one).
pub fn referenced(settings: Option<&Value>) -> Vec<String> {
    let Some(s) = settings else { return Vec::new() };
    let mut lists: Vec<&Value> = vec![s.get("widgets").unwrap_or(&Value::Null)];
    if let Some(profiles) = s.get("profiles").and_then(Value::as_array) {
        lists.extend(profiles.iter().filter_map(|p| p.get("widgets")));
    }
    let mine = |kind: &str| kind.strip_prefix("my:").map(str::to_owned);
    let mut names: Vec<String> = Vec::new();
    for w in lists.into_iter().filter_map(Value::as_array).flatten() {
        if let Some(n) = w.pointer("/decor/image").and_then(Value::as_str) {
            names.push(n.to_owned());
        }
        if let Some(stickers) = w.pointer("/decor/stickers").and_then(Value::as_array) {
            names.extend(stickers.iter().filter_map(|st| st.get("kind").and_then(Value::as_str)).filter_map(mine));
        }
        if let Some(kind) = w.pointer("/options/kind").and_then(Value::as_str) {
            names.extend(mine(kind));
        }
    }
    if let Some(list) = s.get("myStickers").and_then(Value::as_array) {
        names.extend(list.iter().filter_map(Value::as_str).map(str::to_owned));
    }
    names.retain(|n| valid_name(n));
    names.dedup();
    names
}

/// Lets the user choose a picture; returns the name of StephsCal's copy. The
/// picker is owned by the canvas that asked, so it opens above the editor.
#[tauri::command]
pub async fn pick_widget_picture(app: AppHandle, window: tauri::WebviewWindow, sticker: Option<bool>) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let Some(picked) = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_title(if sticker.unwrap_or(false) { "Choose a picture for your sticker" } else { "Choose a picture" })
        .add_filter("Pictures", &EXTENSIONS)
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let source = picked.into_path().map_err(|_| "That picture couldn't be opened.".to_string())?;
    let ext = source
        .extension()
        .and_then(|e| e.to_str())
        .map(str::to_ascii_lowercase)
        .filter(|e| EXTENSIONS.contains(&e.as_str()))
        .ok_or("Pick a PNG, JPG, GIF, WebP or BMP picture.")?;
    let size = std::fs::metadata(&source).map_err(|_| "That picture couldn't be opened.".to_string())?.len();
    if size > MAX_BYTES {
        return Err("That picture is too big (over 25 MB).".into());
    }
    let dir = folder(&app).ok_or("Couldn't find StephsCal's folder.")?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let name = format!("{}.{ext}", uuid::Uuid::new_v4());
    std::fs::copy(&source, dir.join(&name)).map_err(|_| "That picture couldn't be copied.".to_string())?;
    Ok(Some(name))
}

/// Deletes copies nothing uses any more, now (after you remove one of your stickers).
#[tauri::command]
pub fn prune_pictures(app: AppHandle) {
    let settings = crate::current_settings(&app);
    std::thread::spawn(move || prune(&app, settings.as_ref()));
}

/// Deletes copies no widget uses any more.
pub fn prune(app: &AppHandle, settings: Option<&Value>) {
    let Some(dir) = folder(app) else { return };
    let keep = referenced(settings);
    let Ok(entries) = std::fs::read_dir(&dir) else { return };
    for e in entries.filter_map(Result::ok) {
        let name = e.file_name().to_string_lossy().into_owned();
        if valid_name(&name) && !keep.contains(&name) {
            let _ = std::fs::remove_file(e.path());
        }
    }
}

/// `wpicture://localhost/<name>`: one of StephsCal's copies.
pub fn serve(app: &AppHandle, path: &str) -> tauri::http::Response<Vec<u8>> {
    let not_found = || tauri::http::Response::builder().status(404).body(Vec::new()).expect("static response");
    let name = path.trim_start_matches('/');
    if !valid_name(name) {
        return not_found();
    }
    let Some(dir) = folder(app) else { return not_found() };
    let ext = name.rsplit_once('.').map(|(_, e)| e).unwrap_or("");
    match std::fs::read(Path::new(&dir).join(name)) {
        Ok(bytes) => tauri::http::Response::builder()
            .header("Content-Type", mime(ext))
            .header("Cache-Control", "max-age=31536000, immutable")
            // Liquid glass draws pictures with WebGL, which needs CORS to use them.
            .header("Access-Control-Allow-Origin", "*")
            .body(bytes)
            .unwrap_or_else(|_| not_found()),
        Err(_) => not_found(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn only_its_own_picture_names() {
        assert!(valid_name("3f2a1c9e-1b2c-4d5e-8f90-123456789abc.png"));
        assert!(valid_name("abcdefgh.jpeg"));
        assert!(!valid_name("short.png"));
        assert!(!valid_name("..\\..\\windows\\win.ini"));
        assert!(!valid_name("3f2a1c9e-1b2c-4d5e.txt"));
        assert!(!valid_name("UPPERCASE-NAME.png"));
        assert!(!valid_name("sub/3f2a1c9e1b2c.png"));
    }

    #[test]
    fn keeps_pictures_used_by_widgets_and_profiles() {
        let s = json!({
            "widgets": [
                { "decor": { "image": "aaaaaaaa-1.png", "stickers": [{ "kind": "heart" }, { "kind": "my:cccccccc-3.png" }] } },
                { "decor": { "image": "../evil.png" } },
                { "type": "sticker", "options": { "kind": "my:dddddddd-4.webp" } },
                {}
            ],
            "profiles": [{ "widgets": [{ "decor": { "image": "bbbbbbbb-2.jpg" } }] }],
            "myStickers": ["eeeeeeee-5.png", "../x.png"]
        });
        assert_eq!(
            referenced(Some(&s)),
            ["aaaaaaaa-1.png", "cccccccc-3.png", "dddddddd-4.webp", "bbbbbbbb-2.jpg", "eeeeeeee-5.png"].map(String::from).to_vec()
        );
        assert!(referenced(None).is_empty());
    }
}
