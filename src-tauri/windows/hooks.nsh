; StephsCal installer hooks.

; Uninstalling removes the sign-in task that starts StephsCal (see
; src-tauri/src/autostart.rs). Updates keep it: the new version re-registers
; it when it starts.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    ReadEnvStr $R0 USERNAME
    nsExec::Exec 'schtasks.exe /Delete /TN "StephsCal ($R0)" /F'
    Pop $R0
  ${EndIf}
!macroend
