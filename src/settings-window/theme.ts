import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect } from "react";
import type { AppTheme } from "../settings/schema";

const systemDark = () => typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;

/** "system" -> what Windows uses right now. */
export const resolveTheme = (t: AppTheme | undefined): "dark" | "light" => (t === "dark" || t === "light" ? t : systemDark() ? "dark" : "light");

/**
 * Applies the app theme (Settings -> App theme) to this window: `data-theme`
 * on <html> for our colors, and the window's own theme so Windows draws the
 * Mica backdrop to match (`frame`; widget canvases have no frame). "system"
 * follows Windows as it changes.
 */
export function useAppTheme(theme: AppTheme | undefined, frame = true) {
  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.theme = resolveTheme(theme);
    };
    apply();
    if (frame && "__TAURI_INTERNALS__" in window) {
      getCurrentWindow()
        .setTheme(theme === "dark" || theme === "light" ? theme : null)
        .catch(() => undefined);
    }
    if (theme === "dark" || theme === "light") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme, frame]);
}
