import { t } from "../i18n";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useState } from "react";

/**
 * Replaces the Windows title bar so the app name only appears once (in the
 * sidebar). The empty strip is a drag region; double-click maximizes.
 */
export function TitleBar() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let off: (() => void) | undefined;
    let win: ReturnType<typeof getCurrentWindow> | null = null;
    try {
      win = getCurrentWindow();
    } catch {
      return; // dev preview in a normal browser
    }
    win.isMaximized().then(setMaximized).catch(() => undefined);
    win
      .onResized(() => win?.isMaximized().then(setMaximized).catch(() => undefined))
      .then((u) => (off = u))
      .catch(() => undefined);
    return () => off?.();
  }, []);

  const act = (fn: (w: ReturnType<typeof getCurrentWindow>) => Promise<void>) => {
    try {
      void fn(getCurrentWindow());
    } catch {
      /* not in Tauri */
    }
  };

  return (
    <div className="titlebar" data-tauri-drag-region>
      <div className="tb-buttons">
        <button className="tb-btn" aria-label={t("Minimize")} onClick={() => act((w) => w.minimize())}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M0 5h10" stroke="currentColor" strokeWidth="1" />
          </svg>
        </button>
        <button className="tb-btn" aria-label={maximized ? t("Restore") : t("Maximize")} onClick={() => act((w) => w.toggleMaximize())}>
          {maximized ? (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <path d="M2.5 0.5h7v7M0.5 2.5h7v7h-7z" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
          )}
        </button>
        <button className="tb-btn close" aria-label={t("Close")} onClick={() => act((w) => w.close())}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" stroke="currentColor" strokeWidth="1" />
          </svg>
        </button>
      </div>
    </div>
  );
}
