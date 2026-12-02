//! Performance settings (Settings -> Settings -> Performance).
//!
//! StephsCal is idle almost all the time; what costs battery is waking up.
//! Three settings decide how often it does background work, and all three are
//! shown to the user (the Low / Medium / High presets just fill them in; see
//! `PERFORMANCE_PRESETS` in schema.ts):
//! - `general.defaultRefresh`: calendar refresh time (read in calendars.rs)
//! - `general.displayCheckSeconds`: how often to check for display changes
//! - `general.pointerCheckMs`: how quickly interactive widgets notice the pointer

use serde_json::Value;
use std::time::Duration;

/// How long the pointer check sleeps when no interactive widget is showing.
pub const POINTER_IDLE: Duration = Duration::from_millis(500);

/// How often the calendar scheduler looks for calendars that are due. The
/// same at every level: at worst a calendar refreshes half a minute late.
pub const CALENDAR_CHECK_EVERY: Duration = Duration::from_secs(30);

fn pick(settings: Option<&Value>, pointer: &str, allowed: &[u64], default: u64) -> u64 {
    settings
        .and_then(|s| s.pointer(pointer))
        .and_then(Value::as_u64)
        .filter(|v| allowed.contains(v))
        .unwrap_or(default)
}

/// Monitor, resolution, Explorer and wallpaper changes are noticed within this long.
pub fn display_check_every(settings: Option<&Value>) -> Duration {
    Duration::from_secs(pick(settings, "/general/displayCheckSeconds", &[2, 5, 15], 5))
}

/// How quickly interactive widgets start taking the pointer.
pub fn pointer_check_every(settings: Option<&Value>) -> Duration {
    Duration::from_millis(pick(settings, "/general/pointerCheckMs", &[40, 60, 120], 60))
}

/// What the user is doing right now, as the watchdog last saw it.
#[derive(Clone, Copy, Debug, Default)]
pub struct Seen {
    /// An app is full screen on this monitor.
    pub fullscreen: bool,
    /// Windows cover this monitor's whole desktop (maximized or full screen).
    pub covered: bool,
    /// Time since the last mouse or keyboard input.
    pub idle: Duration,
    pub locked: bool,
    pub battery_saver: bool,
}

/// What a canvas should do (Settings -> Settings -> When to rest), sent to it as `pause`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, serde::Serialize)]
pub struct Pause {
    /// Stop everything: clocks and other timers, pets (asleep), pointer checks.
    pub widgets: bool,
    /// Pets go to sleep and stop.
    pub pets: bool,
    /// Pets animate at the lightest level.
    pub light: bool,
    /// Paused because you're away (or the PC is locked): your next input un-pauses it right away.
    pub away: bool,
}

fn flag(settings: Option<&Value>, pointer: &str, default: bool) -> bool {
    settings.and_then(|s| s.pointer(pointer)).and_then(Value::as_bool).unwrap_or(default)
}

/// Whether a canvas pauses, from the user's pause settings and what's going on.
pub fn pause_for(settings: Option<&Value>, seen: &Seen) -> Pause {
    let away_minutes = pick(settings, "/general/pauseAwayMinutes", &[0, 5, 15, 30], 15);
    let away = away_minutes > 0 && (seen.locked || seen.idle >= Duration::from_secs(away_minutes * 60));
    let widgets = (flag(settings, "/general/pauseFullscreen", true) && seen.fullscreen)
        || (flag(settings, "/general/pauseCovered", true) && seen.covered)
        || away;
    let saver = flag(settings, "/general/pauseBatterySaver", true) && seen.battery_saver;
    Pause { widgets, pets: widgets || saver, light: saver, away }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn pauses_by_the_users_rules() {
        let on = json!({ "general": {} }); // all defaults: everything on, away after 15 min
        let seen = |f: fn(&mut Seen)| {
            let mut s = Seen::default();
            f(&mut s);
            s
        };
        assert_eq!(pause_for(Some(&on), &Seen::default()), Pause::default());
        assert_eq!(pause_for(Some(&on), &seen(|s| s.fullscreen = true)), Pause { widgets: true, pets: true, light: false, away: false });
        assert!(pause_for(Some(&on), &seen(|s| s.covered = true)).widgets);
        assert!(pause_for(Some(&on), &seen(|s| s.locked = true)).away);
        assert!(!pause_for(Some(&on), &seen(|s| s.idle = Duration::from_secs(14 * 60))).widgets);
        assert!(pause_for(Some(&on), &seen(|s| s.idle = Duration::from_secs(15 * 60))).widgets);
        // Battery saver: pets nap at the lightest level, the rest keeps going.
        assert_eq!(pause_for(Some(&on), &seen(|s| s.battery_saver = true)), Pause { widgets: false, pets: true, light: true, away: false });

        let off = json!({ "general": { "pauseFullscreen": false, "pauseCovered": false, "pauseAwayMinutes": 0, "pauseBatterySaver": false } });
        let all = seen(|s| {
            s.fullscreen = true;
            s.covered = true;
            s.locked = true;
            s.idle = Duration::from_secs(3600);
            s.battery_saver = true;
        });
        assert_eq!(pause_for(Some(&off), &all), Pause::default());
        // Only full screen: a maximized window doesn't pause, a full-screen app does.
        let fs_only = json!({ "general": { "pauseCovered": false } });
        assert!(!pause_for(Some(&fs_only), &seen(|s| s.covered = true)).widgets);
        assert!(pause_for(Some(&fs_only), &seen(|s| { s.covered = true; s.fullscreen = true; })).widgets);
    }

    #[test]
    fn reads_the_settings_and_falls_back_to_medium() {
        let s = json!({ "general": { "displayCheckSeconds": 15, "pointerCheckMs": 120 } });
        assert_eq!(display_check_every(Some(&s)), Duration::from_secs(15));
        assert_eq!(pointer_check_every(Some(&s)), Duration::from_millis(120));
        // Missing or not one of the offered values: Medium.
        let bad = json!({ "general": { "displayCheckSeconds": 0, "pointerCheckMs": "fast" } });
        assert_eq!(display_check_every(Some(&bad)), Duration::from_secs(5));
        assert_eq!(pointer_check_every(Some(&bad)), Duration::from_millis(60));
        assert_eq!(display_check_every(None), Duration::from_secs(5));
    }
}
