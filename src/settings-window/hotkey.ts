/** Edit-mode shortcut helpers (Settings -> Edit mode). */

/** "ctrl+alt+w" -> "Ctrl + Alt + W" */
export function prettyHotkey(s: string): string {
  return s
    .split("+")
    .map((p) => (p === "super" ? "Win" : p.length === 1 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1)))
    .join(" + ");
}

/** Turns a key press into "ctrl+alt+w" form, or null if it isn't a usable combination yet. */
export function hotkeyFromEvent(e: { key: string; code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }): string | null {
  const mods = [e.ctrlKey && "ctrl", e.altKey && "alt", e.shiftKey && "shift", e.metaKey && "super"].filter(Boolean) as string[];
  let key: string | null = null;
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3).toLowerCase();
  else if (/^Digit[0-9]$/.test(e.code)) key = e.code.slice(5);
  else if (/^F([1-9]|1[0-2])$/.test(e.code)) key = e.code.toLowerCase();
  if (!key || mods.length === 0) return null;
  // Shift alone isn't enough: it would steal ordinary capital letters.
  if (mods.length === 1 && mods[0] === "shift") return null;
  return [...mods, key].join("+");
}
