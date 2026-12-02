/** Shared date/time formatting for widgets and settings. */

import { locale, t } from "../i18n";
export function formatTime(d: Date, hour12: boolean): string {
  return d.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit", hour12 });
}

/** "just now", "3 min ago", "2 hr ago", "yesterday", or a date. */
export function timeAgo(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return t("just now");
  const m = Math.round(s / 60);
  if (m < 60) return t("{n} min ago", { n: m });
  const h = Math.round(m / 60);
  if (h < 24) return t("{n} hr ago", { n: h });
  if (h < 48) return t("yesterday");
  return new Date(ms).toLocaleDateString(locale(), { month: "short", day: "numeric" });
}
