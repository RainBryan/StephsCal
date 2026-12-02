//! Persists the settings document.
//!
//! The schema, defaults and migrations live in TypeScript
//! (`src/settings/schema.ts`). Rust treats the document as JSON and only reads
//! the few fields it needs (placement mode, start with Windows). Writes are
//! atomic (temp file + rename) and the previous file is kept as `.bak`, so a
//! crash mid-write can't lose a layout.

use serde_json::Value;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

pub const FILE_NAME: &str = "settings.json";

pub struct SettingsFile {
    path: PathBuf,
}

impl SettingsFile {
    pub fn new(dir: &Path) -> Self {
        SettingsFile { path: dir.join(FILE_NAME) }
    }

    /// Loads the document. Falls back to the backup if the main file is
    /// missing or corrupt. `None` means first run.
    pub fn load(&self) -> Option<Value> {
        read_json(&self.path).or_else(|| read_json(&self.path.with_extension("json.bak")))
    }

    pub fn save(&self, value: &Value) -> std::io::Result<()> {
        if let Some(dir) = self.path.parent() {
            fs::create_dir_all(dir)?;
        }
        let tmp = self.path.with_extension("json.tmp");
        {
            let mut f = fs::File::create(&tmp)?;
            f.write_all(serde_json::to_string_pretty(value)?.as_bytes())?;
            f.sync_all()?;
        }
        if self.path.exists() {
            let _ = fs::copy(&self.path, self.path.with_extension("json.bak"));
        }
        fs::rename(&tmp, &self.path)
    }
}

fn read_json(path: &Path) -> Option<Value> {
    let text = fs::read_to_string(path).ok()?;
    // Accept files saved by editors that add a UTF-8 byte-order mark.
    serde_json::from_str::<Value>(text.trim_start_matches('\u{feff}')).ok().filter(Value::is_object)
}

/// Placement the user asked for. Anything unknown means embedded (the default).
pub fn wants_embedded(settings: &Value) -> bool {
    settings.pointer("/placement/mode").and_then(Value::as_str) != Some("floating")
}

/// True if any interactive widget belongs on this monitor. Widgets with no
/// monitor, or a monitor that isn't connected, show on the primary one.
/// Things that need the clickable front layer: interactive widgets and
/// pinned event cards. Yields each one's monitor id (None = primary).
fn front_items(settings: &Value) -> impl Iterator<Item = Option<&str>> {
    let widgets = settings.get("widgets").and_then(Value::as_array).into_iter().flatten();
    let pins = settings.get("pinnedEvents").and_then(Value::as_array).into_iter().flatten();
    widgets
        .filter(|w| w.get("interactive").and_then(Value::as_bool) == Some(true))
        .chain(pins)
        .map(|item| item.get("monitorId").and_then(Value::as_str))
}

pub fn monitor_has_interactive(settings: Option<&Value>, monitor_id: &str, primary: bool, connected: &[String]) -> bool {
    let Some(settings) = settings else { return false };
    front_items(settings).any(|monitor| match monitor {
        Some(id) if id == monitor_id => true,
        Some(id) => primary && !connected.iter().any(|c| c == id),
        None => primary,
    })
}

/// Changes whenever the monitors that need a front layer change (moving a
/// pinned card or adding a second one on the same monitor doesn't count).
pub fn interactive_signature(settings: &Value) -> String {
    let mut monitors: Vec<&str> = front_items(settings).map(|m| m.unwrap_or("-")).collect();
    monitors.sort_unstable();
    monitors.dedup();
    monitors.join("|")
}

/// Sets a value at a JSON pointer, creating intermediate objects.
pub fn set_pointer(doc: &mut Value, pointer: &str, value: Value) {
    let mut cur = doc;
    let parts: Vec<&str> = pointer.trim_start_matches('/').split('/').collect();
    for (i, part) in parts.iter().enumerate() {
        if !cur.is_object() {
            *cur = Value::Object(Default::default());
        }
        let map = cur.as_object_mut().expect("just made an object");
        if i == parts.len() - 1 {
            map.insert((*part).to_string(), value);
            return;
        }
        cur = map.entry((*part).to_string()).or_insert_with(|| Value::Object(Default::default()));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn temp_dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("stephscal-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        d
    }

    #[test]
    fn round_trips_and_keeps_backup() {
        let dir = temp_dir("roundtrip");
        let file = SettingsFile::new(&dir);
        assert!(file.load().is_none());
        file.save(&json!({"version": 1})).unwrap();
        file.save(&json!({"version": 2})).unwrap();
        assert_eq!(file.load().unwrap()["version"], 2);
        let bak = read_json(&dir.join("settings.json.bak")).unwrap();
        assert_eq!(bak["version"], 1);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn falls_back_to_backup_when_corrupt() {
        let dir = temp_dir("corrupt");
        let file = SettingsFile::new(&dir);
        file.save(&json!({"version": 1})).unwrap();
        file.save(&json!({"version": 2})).unwrap();
        fs::write(dir.join("settings.json"), "{ not json").unwrap();
        assert_eq!(file.load().unwrap()["version"], 1);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn reads_files_with_a_byte_order_mark() {
        let dir = temp_dir("bom");
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("settings.json"), "\u{feff}{\"version\": 7}").unwrap();
        assert_eq!(SettingsFile::new(&dir).load().unwrap()["version"], 7);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn placement_defaults_to_embedded() {
        assert!(wants_embedded(&json!({})));
        assert!(wants_embedded(&json!({"placement": {"mode": "embedded"}})));
        assert!(!wants_embedded(&json!({"placement": {"mode": "floating"}})));
    }

    #[test]
    fn finds_interactive_widgets_per_monitor() {
        let s = json!({"widgets": [
            {"interactive": true, "monitorId": "B"},
            {"interactive": false, "monitorId": "A"},
            {"interactive": true, "monitorId": "gone"}
        ]});
        let connected = vec!["A".to_string(), "B".to_string()];
        assert!(monitor_has_interactive(Some(&s), "B", false, &connected));
        assert!(monitor_has_interactive(Some(&s), "A", true, &connected)); // "gone" falls back to primary
        assert!(!monitor_has_interactive(Some(&json!({"widgets": [{"interactive": true, "monitorId": "B"}]})), "A", true, &connected));
        assert!(!monitor_has_interactive(None, "A", true, &connected));
        assert_eq!(interactive_signature(&s), "B|gone");
    }

    #[test]
    fn pinned_event_cards_need_the_front_layer_too() {
        let connected = vec!["A".to_string(), "B".to_string()];
        let s = json!({"widgets": [], "pinnedEvents": [{"monitorId": "A", "x": 10, "y": 10}]});
        assert!(monitor_has_interactive(Some(&s), "A", false, &connected));
        assert!(!monitor_has_interactive(Some(&s), "B", true, &connected));
        // Two cards on one monitor, or moving one, doesn't rebuild the layers.
        let two = json!({"pinnedEvents": [{"monitorId": "A", "x": 1}, {"monitorId": "A", "x": 99}]});
        assert_eq!(interactive_signature(&two), interactive_signature(&s));
    }

    #[test]
    fn set_pointer_creates_path() {
        let mut v = json!({"a": 1});
        set_pointer(&mut v, "/placement/mode", json!("floating"));
        assert_eq!(v, json!({"a": 1, "placement": {"mode": "floating"}}));
    }
}
