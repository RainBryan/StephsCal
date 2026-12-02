//! Start with Windows, instantly.
//!
//! The usual "Run" registry entry is held back by Windows for several seconds
//! after sign-in. Instead StephsCal registers a per-user Task Scheduler task
//! with a logon trigger, which runs as soon as the user signs in (like
//! Windhawk's UI task). It needs no admin rights: the task runs as the
//! signed-in user, non-elevated. The old Run entry from earlier versions is
//! removed so the app never starts twice.
//!
//! The task is registered through Task Scheduler's own COM API, in process,
//! rather than by launching `schtasks.exe` with a hidden window and a temp
//! file: that pattern is what malware does, and antivirus heuristics flag it.
//! It's only written when it's missing or points at another exe, not on
//! every start.

#![cfg(windows)]

use windows::Win32::System::Com::{CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoUninitialize};
use windows::Win32::System::TaskScheduler::{ITaskFolder, ITaskService, TASK_CREATE_OR_UPDATE, TASK_LOGON_INTERACTIVE_TOKEN, TaskScheduler};
use windows::Win32::System::Variant::VARIANT;
use windows::core::BSTR;

/// Task names are machine-wide, so include the user.
fn task_name() -> String {
    format!("StephsCal ({})", std::env::var("USERNAME").unwrap_or_else(|_| "user".into()))
}

fn user_id() -> String {
    let user = std::env::var("USERNAME").unwrap_or_default();
    match std::env::var("USERDOMAIN") {
        Ok(d) if !d.is_empty() => format!("{d}\\{user}"),
        _ => user,
    }
}

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

/// Task definition: run `exe --autostart` at this user's sign-in, at normal
/// priority, never time-limited, also on battery.
pub fn task_xml(exe: &str, user: &str) -> String {
    let (exe, user) = (xml_escape(exe), xml_escape(user));
    format!(
        r#"<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>Starts StephsCal desktop calendar widgets when you sign in.</Description></RegistrationInfo>
  <Triggers><LogonTrigger><Enabled>true</Enabled><UserId>{user}</UserId></LogonTrigger></Triggers>
  <Principals><Principal id="Author"><UserId>{user}</UserId><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>false</StartWhenAvailable>
    <IdleSettings><StopOnIdleEnd>false</StopOnIdleEnd><RestartOnIdle>false</RestartOnIdle></IdleSettings>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Priority>4</Priority>
  </Settings>
  <Actions Context="Author"><Exec><Command>"{exe}"</Command><Arguments>--autostart</Arguments></Exec></Actions>
</Task>
"#
    )
}

/// True if an existing task's definition already starts this exe quietly.
pub fn task_is_current(existing_xml: &str, exe: &str) -> bool {
    existing_xml.contains(&format!("<Command>\"{}\"</Command>", xml_escape(exe))) && existing_xml.contains("<Arguments>--autostart</Arguments>")
}

/// Runs `f` with the root Task Scheduler folder, on a thread of its own so
/// COM setup never clashes with the UI thread's.
fn with_root<T: Send + 'static>(f: impl FnOnce(&ITaskFolder) -> windows::core::Result<T> + Send + 'static) -> Result<T, String> {
    std::thread::spawn(move || unsafe {
        let init = CoInitializeEx(None, COINIT_MULTITHREADED);
        let result = (|| {
            let service: ITaskService = CoCreateInstance(&TaskScheduler, None, CLSCTX_INPROC_SERVER)?;
            let none = VARIANT::default();
            service.Connect(&none, &none, &none, &none)?;
            let root = service.GetFolder(&BSTR::from("\\"))?;
            f(&root)
        })();
        if init.is_ok() {
            CoUninitialize();
        }
        result.map_err(|e| e.message())
    })
    .join()
    .unwrap_or_else(|_| Err("Task Scheduler call failed".into()))
}

pub fn is_enabled() -> bool {
    let name = task_name();
    with_root(move |root| unsafe { root.GetTask(&BSTR::from(name)) }.map(|_| ())).is_ok()
}

/// Makes sure the sign-in task exists and starts this exe. Leaves an
/// up-to-date task alone.
pub fn enable() -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?.to_string_lossy().into_owned();
    let (name, xml) = (task_name(), task_xml(&exe, &user_id()));
    with_root(move |root| unsafe {
        if let Ok(task) = root.GetTask(&BSTR::from(name.as_str()))
            && let Ok(existing) = task.Xml()
            && task_is_current(&existing.to_string(), &exe)
        {
            return Ok(());
        }
        let none = VARIANT::default();
        root.RegisterTask(
            &BSTR::from(name.as_str()),
            &BSTR::from(xml.as_str()),
            TASK_CREATE_OR_UPDATE.0,
            &none,
            &none,
            TASK_LOGON_INTERACTIVE_TOKEN,
            &none,
        )
        .map(|_| ())
    })
}

pub fn disable() -> Result<(), String> {
    let name = task_name();
    with_root(move |root| unsafe {
        let name = BSTR::from(name);
        if root.GetTask(&name).is_err() {
            return Ok(()); // nothing to remove
        }
        root.DeleteTask(&name, 0)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn task_runs_the_exe_at_this_users_sign_in() {
        let xml = task_xml(r"C:\Users\A&B\AppData\Local\StephsCal\stephscal.exe", r"PC\alex");
        assert!(xml.contains(r#"<Command>"C:\Users\A&amp;B\AppData\Local\StephsCal\stephscal.exe"</Command>"#));
        assert!(xml.contains("<Arguments>--autostart</Arguments>"));
        assert!(xml.contains(r"<LogonTrigger><Enabled>true</Enabled><UserId>PC\alex</UserId></LogonTrigger>"));
        assert!(xml.contains("<RunLevel>LeastPrivilege</RunLevel>"));
        assert!(xml.contains("<ExecutionTimeLimit>PT0S</ExecutionTimeLimit>"));
    }

    #[test]
    fn up_to_date_tasks_are_left_alone() {
        let exe = r"C:\Users\A&B\AppData\Local\StephsCal\stephscal.exe";
        // Task Scheduler hands back its own formatting of the definition.
        let stored = task_xml(exe, r"PC\alex").replace("\n  ", "\r\n    ");
        assert!(task_is_current(&stored, exe));
        assert!(!task_is_current(&stored, r"D:\Apps\StephsCal\stephscal.exe"));
        assert!(!task_is_current(&stored.replace("--autostart", ""), exe));
    }
}
