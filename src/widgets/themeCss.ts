/**
 * A custom theme's CSS, made safe to use (pure, tested). StephsCal promises
 * not to go online except for your calendars, holidays and updates, so the
 * CSS may not load anything: every url() except a data: picture, @import, and
 * the functions that take a web address as a plain string (image-set(),
 * src()) are removed. Backslash escapes are dropped too, so nothing can spell
 * one of those in disguise. (The app's content security policy blocks web
 * pictures and fonts as well; this is a second lock.)
 *
 * The cleaned CSS is wrapped in the theme's own selector with CSS nesting,
 * so it only reaches widgets using that theme: write `& { ... }` for the
 * widget itself and `.caption { ... }` for things inside it. A few
 * !important rules after it keep the editor's buttons and panels showing
 * whatever the theme does.
 */
import { MAX_THEME_CSS } from "../settings/schema";

/** `css` without anything that could reach the internet. */
export function cleanThemeCss(css: string): string {
  let s = css.slice(0, MAX_THEME_CSS);
  s = s.replace(/\/\*[\s\S]*?(\*\/|$)/g, ""); // comments
  s = s.replace(/[\\<]/g, ""); // escapes, and anything that looks like a tag
  s = s.replace(/@(import|namespace)\b[^;{}]*;?/gi, "");
  // url(...) unless it's a data: picture.
  s = s.replace(/url\(\s*("[^"]*"|'[^']*'|[^)]*?)\s*\)/gi, (m, inner: string) => {
    const v = inner.replace(/^["']|["']$/g, "").trim();
    return /^data:image\//i.test(v) ? m : "none";
  });
  // Functions that also take a plain-string address: make them invalid, which drops the declaration.
  s = s.replace(/(-webkit-)?(image-set|src)\s*\(/gi, "blocked(");
  return s.trim();
}

/** The theme's CSS, cleaned, scoped to its widgets, with the editor's controls kept visible. */
export function scopedThemeCss(id: string, css: string): string {
  const clean = cleanThemeCss(css);
  if (!clean || !/^t-[a-z0-9]{1,24}$/.test(id)) return "";
  // Pets and stickers (bare widgets) have no card, so a theme never draws one on them.
  const scope = `.widget[data-theme-id="${id}"]:not(.bare)`;
  return `${scope} {\n${clean}\n}
${scope} :is(.widget-bar, .options-panel, .look-panel, .position-picker, .widget-badge, .combo-builder) {
  visibility: visible !important;
  opacity: 1 !important;
  pointer-events: auto !important;
  filter: none !important;
}`;
}
