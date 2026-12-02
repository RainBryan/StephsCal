//! Photo frame widget: lists and serves pictures from a folder the user picked.
//!
//! The webview never gets file system access. It can only ask for pictures
//! from a folder that a Photo frame widget is set to (checked against the
//! saved settings), by plain file name, and only picture files are served.
//! Nothing leaves the PC.

use serde_json::Value;
use std::path::{Path, PathBuf};
use tauri::AppHandle;

const IMAGE_EXTENSIONS: [&str; 6] = ["jpg", "jpeg", "png", "webp", "gif", "bmp"];
const MAX_PHOTOS: usize = 2000;

fn mime(name: &str) -> Option<&'static str> {
    let ext = Path::new(name).extension()?.to_str()?.to_ascii_lowercase();
    Some(match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        _ => return None,
    })
}

/// True if a Photo frame widget in the settings shows this folder.
pub fn folder_allowed(settings: Option<&Value>, folder: &str) -> bool {
    !folder.is_empty()
        && settings
            .and_then(|s| s.get("widgets"))
            .and_then(Value::as_array)
            .is_some_and(|ws| {
                ws.iter().any(|w| {
                    w.get("type").and_then(Value::as_str) == Some("photos")
                        && w.pointer("/options/folder").and_then(Value::as_str) == Some(folder)
                })
            })
}

/// A bare file name: no folders, no "..", a picture extension.
pub fn safe_name(name: &str) -> bool {
    !name.is_empty() && !name.contains(['/', '\\', ':']) && name != "." && name != ".." && mime(name).is_some()
}

/// Picture files in a folder (not subfolders), sorted by name.
pub fn list(folder: &Path) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(folder) else { return Vec::new() };
    let mut names: Vec<String> = entries
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_ok_and(|t| t.is_file()))
        .filter_map(|e| e.file_name().into_string().ok())
        .filter(|n| safe_name(n) && IMAGE_EXTENSIONS.iter().any(|x| n.to_ascii_lowercase().ends_with(&format!(".{x}"))))
        .collect();
    names.sort_by_key(|n| n.to_lowercase());
    names.truncate(MAX_PHOTOS);
    names
}

/// Lets the user choose the folder for a Photo frame widget. The picker is
/// owned by the window that asked, so it opens above it (in edit mode the
/// canvas is always on top, and an unowned picker would hide behind it).
#[tauri::command]
pub async fn pick_photo_folder(app: AppHandle, window: tauri::WebviewWindow) -> Option<String> {
    use tauri_plugin_dialog::DialogExt;
    let folder = app.dialog().file().set_parent(&window).set_title("Choose a folder of photos").blocking_pick_folder()?;
    folder.into_path().ok().map(|p| p.to_string_lossy().into_owned())
}

/// The pictures in a Photo frame widget's folder.
#[tauri::command]
pub fn list_photos(app: AppHandle, folder: String) -> Result<Vec<String>, String> {
    if !folder_allowed(crate::current_settings(&app).as_ref(), &folder) {
        return Err("That folder isn't used by a photo frame.".into());
    }
    Ok(list(Path::new(&folder)))
}

fn percent_decode(s: &str) -> Option<String> {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = std::str::from_utf8(bytes.get(i + 1..i + 3)?).ok()?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

/// `photo://localhost/<folder>|<name>` (URL-encoded): one picture from an allowed folder.
pub fn serve(app: &AppHandle, path: &str) -> tauri::http::Response<Vec<u8>> {
    let not_found = || tauri::http::Response::builder().status(404).body(Vec::new()).expect("static response");
    let Some(decoded) = percent_decode(path.trim_start_matches('/')) else { return not_found() };
    let Some((folder, name)) = decoded.rsplit_once('|') else { return not_found() };
    if !safe_name(name) || !folder_allowed(crate::current_settings(app).as_ref(), folder) {
        return not_found();
    }
    let file: PathBuf = Path::new(folder).join(name);
    match std::fs::read(&file) {
        Ok(bytes) => tauri::http::Response::builder()
            .header("Content-Type", mime(name).unwrap_or("application/octet-stream"))
            .header("Cache-Control", "max-age=3600")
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
    fn only_folders_used_by_a_photo_frame() {
        let s = json!({ "widgets": [{ "type": "photos", "options": { "folder": "C:\\Pictures\\Us" } }, { "type": "clock-next", "options": { "folder": "C:\\Secrets" } }] });
        assert!(folder_allowed(Some(&s), "C:\\Pictures\\Us"));
        assert!(!folder_allowed(Some(&s), "C:\\Secrets"));
        assert!(!folder_allowed(Some(&s), ""));
        assert!(!folder_allowed(None, "C:\\Pictures\\Us"));
    }

    #[test]
    fn only_plain_picture_names() {
        assert!(safe_name("beach.JPG"));
        assert!(safe_name("us 2024.webp"));
        assert!(!safe_name("..\\..\\Windows\\win.ini"));
        assert!(!safe_name("sub/photo.png"));
        assert!(!safe_name("notes.txt"));
        assert!(!safe_name("C:photo.png"));
    }

    #[test]
    fn decodes_the_request_path() {
        assert_eq!(percent_decode("C%3A%5CPictures%7Cus%20one.jpg").as_deref(), Some("C:\\Pictures|us one.jpg"));
        assert_eq!(percent_decode("bad%zz"), None);
    }

    #[test]
    fn lists_pictures_only() {
        let dir = std::env::temp_dir().join(format!("stephscal-photos-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("sub")).unwrap();
        for f in ["b.png", "A.jpg", "notes.txt"] {
            std::fs::write(dir.join(f), b"x").unwrap();
        }
        assert_eq!(list(&dir), vec!["A.jpg".to_string(), "b.png".to_string()]);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
