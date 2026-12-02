//! Efficiency mode (Settings -> Settings -> Performance, on by default).
//!
//! StephsCal sits on the desktop all day, so it asks Windows to run it, and
//! the WebView2 processes that draw its widgets, on the power-saving schedule
//! (EcoQoS: efficient cores, lower clocks) at below-normal priority, the same
//! thing Task Manager's "Efficiency mode" does. WebView2 starts processes of
//! its own and may reset their priority, so this is re-applied on every
//! display check (see the watchdog) and whenever the setting changes.

use serde_json::Value;

/// Whether the user wants it (on unless turned off).
pub fn wanted(settings: Option<&Value>) -> bool {
    settings.and_then(|s| s.pointer("/general/efficiencyMode")).and_then(Value::as_bool).unwrap_or(true)
}

/// Every process that is StephsCal or was started by it (WebView2's), from
/// (pid, parent pid) pairs.
pub fn family(own: u32, processes: &[(u32, u32)]) -> Vec<u32> {
    let mut out = vec![own];
    let mut i = 0;
    while i < out.len() {
        let parent = out[i];
        for &(pid, ppid) in processes {
            if ppid == parent && pid != parent && !out.contains(&pid) {
                out.push(pid);
            }
        }
        i += 1;
    }
    out
}

#[cfg(windows)]
fn processes() -> Vec<(u32, u32)> {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS};
    let mut out = Vec::new();
    unsafe {
        let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return out };
        let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        if Process32FirstW(snap, &mut e).is_ok() {
            loop {
                out.push((e.th32ProcessID, e.th32ParentProcessID));
                if Process32NextW(snap, &mut e).is_err() {
                    break;
                }
            }
        }
        let _ = CloseHandle(snap);
    }
    out
}

#[cfg(windows)]
fn set(pid: u32, on: bool) {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{
        BELOW_NORMAL_PRIORITY_CLASS, NORMAL_PRIORITY_CLASS, OpenProcess, PROCESS_POWER_THROTTLING_CURRENT_VERSION,
        PROCESS_POWER_THROTTLING_EXECUTION_SPEED, PROCESS_POWER_THROTTLING_STATE, PROCESS_SET_INFORMATION, ProcessPowerThrottling,
        SetPriorityClass, SetProcessInformation,
    };
    unsafe {
        let Ok(process) = OpenProcess(PROCESS_SET_INFORMATION, false, pid) else { return };
        let state = PROCESS_POWER_THROTTLING_STATE {
            Version: PROCESS_POWER_THROTTLING_CURRENT_VERSION,
            ControlMask: PROCESS_POWER_THROTTLING_EXECUTION_SPEED,
            // Off: tell Windows plainly not to throttle (rather than leaving it to decide).
            StateMask: if on { PROCESS_POWER_THROTTLING_EXECUTION_SPEED } else { 0 },
        };
        let _ = SetProcessInformation(
            process,
            ProcessPowerThrottling,
            &state as *const _ as *const core::ffi::c_void,
            std::mem::size_of::<PROCESS_POWER_THROTTLING_STATE>() as u32,
        );
        let _ = SetPriorityClass(process, if on { BELOW_NORMAL_PRIORITY_CLASS } else { NORMAL_PRIORITY_CLASS });
        let _ = CloseHandle(process);
    }
}

/// Puts StephsCal and its WebView2 processes in (or out of) efficiency mode.
#[cfg(windows)]
pub fn apply(settings: Option<&Value>) {
    let on = wanted(settings);
    for pid in family(std::process::id(), &processes()) {
        set(pid, on);
    }
}

#[cfg(not(windows))]
pub fn apply(_settings: Option<&Value>) {}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn on_unless_turned_off() {
        assert!(wanted(None));
        assert!(wanted(Some(&json!({ "general": {} }))));
        assert!(!wanted(Some(&json!({ "general": { "efficiencyMode": false } }))));
    }

    #[test]
    fn finds_every_process_it_started_and_no_others() {
        // 10 = StephsCal; 11 = WebView2's browser; 12, 13 its renderer and GPU; 20 = someone else.
        let ps = [(10, 1), (11, 10), (12, 11), (13, 11), (20, 1), (21, 20)];
        assert_eq!(family(10, &ps), vec![10, 11, 12, 13]);
    }
}
