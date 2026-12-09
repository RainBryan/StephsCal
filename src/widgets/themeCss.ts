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
 * whatever the theme does (they also beat a theme's animations, which can't
 * override !important).
 *
 * Themes can move: `@keyframes` blocks can't sit inside a nested rule, so
 * they're lifted out to the top level and renamed with the theme's id in
 * front (`fall` -> `t-abc-fall`), with the theme's `animation` lines
 * rewritten to match, so two themes' `fall` never clash. Animations stop
 * while StephsCal rests (`data-paused` on <html>), at the Light animation
 * level (`data-animation="light"`), and when Windows' animation effects are
 * off (prefers-reduced-motion).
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

/** Whether a theme's CSS moves (has keyframes or an animation). */
export const isAnimated = (css: string) => /@(-webkit-)?keyframes\b|\banimation(-name)?\s*:/i.test(css);

const KEYFRAMES = /@(?:-webkit-)?keyframes\s+([-_a-zA-Z][-\w]*)\s*\{/gi;

/**
 * Takes the `@keyframes` blocks out of `css` (wherever they're nested), named
 * `${prefix}-${name}`, and points the `animation` / `animation-name` lines
 * that use them at the new names. Animations named but not defined here are
 * left alone.
 */
export function liftKeyframes(css: string, prefix: string): { css: string; keyframes: string } {
  const names = new Set<string>();
  const blocks: string[] = [];
  let rest = "";
  let from = 0;
  KEYFRAMES.lastIndex = 0;
  for (let m = KEYFRAMES.exec(css); m; m = KEYFRAMES.exec(css)) {
    // Find the block's closing brace.
    let depth = 0;
    let end = m.index + m[0].length - 1;
    for (; end < css.length; end++) {
      if (css[end] === "{") depth++;
      else if (css[end] === "}" && --depth === 0) break;
    }
    const body = css.slice(m.index + m[0].length, end); // without the outer braces
    names.add(m[1]);
    blocks.push(`@keyframes ${prefix}-${m[1]} {${body}}`);
    rest += css.slice(from, m.index);
    from = Math.min(end + 1, css.length);
    KEYFRAMES.lastIndex = from;
  }
  rest += css.slice(from);
  if (names.size === 0) return { css, keyframes: "" };
  // `animation: fall 9s linear infinite, sway 3s` -> each defined name renamed.
  const renamed = rest.replace(/(\banimation(?:-name)?\s*:)([^;{}]*)/gi, (_m, prop: string, value: string) =>
    prop + value.replace(/(^|[\s,])([-_a-zA-Z][-\w]*)(?=$|[\s,!])/g, (w, lead: string, name: string) => (names.has(name) ? `${lead}${prefix}-${name}` : w)),
  );
  return { css: renamed.trim(), keyframes: blocks.join("\n") };
}

/** The theme's CSS, cleaned, scoped to its widgets, with the editor's controls kept visible. */
export function scopedThemeCss(id: string, css: string): string {
  const clean = cleanThemeCss(css);
  if (!clean || !/^t-[a-z0-9]{1,24}$/.test(id)) return "";
  // Pets and stickers (bare widgets) have no card, so a theme never draws one on them.
  const scope = `.widget[data-theme-id="${id}"]:not(.bare)`;
  const { css: body, keyframes } = liftKeyframes(clean, id);
  let out = `${scope} {\n${body}\n}
${scope} :is(.widget-bar, .options-panel, .look-panel, .position-picker, .widget-badge, .combo-builder) {
  visibility: visible !important;
  opacity: 1 !important;
  pointer-events: auto !important;
  filter: none !important;
}`;
  if (isAnimated(clean)) {
    const all = (pre: string) => [scope, `${scope}::before`, `${scope}::after`, `${scope} *`, `${scope} *::before`, `${scope} *::after`].map((s) => pre + s).join(",\n");
    out += `
${all('[data-paused="1"] ')} {
  animation-play-state: paused !important;
}
${all('[data-animation="light"] ')} {
  animation: none !important;
}
@media (prefers-reduced-motion: reduce) {
${all("")} {
  animation: none !important;
}
}`;
  }
  return keyframes ? `${out}\n${keyframes}` : out;
}
