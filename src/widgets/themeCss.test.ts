import { describe, expect, it } from "vitest";
import { customThemeOf, MAX_THEME_CSS } from "../settings/schema";
import { cleanThemeCss, isAnimated, scopedThemeCss } from "./themeCss";
import { THEME_PRESETS } from "./themePresets";

describe("custom theme CSS", () => {
  it("keeps ordinary styling", () => {
    const css = "& { background: #ff66aa; border-radius: 30px; }\n.caption { color: white; letter-spacing: .1em }";
    expect(cleanThemeCss(css)).toBe(css);
  });

  it("removes anything that could load from the internet", () => {
    expect(cleanThemeCss("& { background: url(https://example.com/a.png) }")).toBe("& { background: none }");
    expect(cleanThemeCss("& { background: URL( 'http://x.test/a.png' ) }")).toBe("& { background: none }");
    expect(cleanThemeCss('@import "https://x.test/t.css"; & { color: red }')).toBe("& { color: red }");
    expect(cleanThemeCss("@import url(https://x.test/t.css); & { color: red }")).toBe("& { color: red }");
    expect(cleanThemeCss('& { background: image-set("https://x.test/a.png" 1x) }')).toBe('& { background: blocked("https://x.test/a.png" 1x) }');
    expect(cleanThemeCss("& { background: -webkit-image-set('a.png' 1x) }")).toContain("blocked(");
    expect(cleanThemeCss('& { background: src("https://x.test/a.png") }')).toContain("blocked(");
    // An escaped "url" can't sneak past: backslashes are dropped, so it's no longer a function name.
    expect(cleanThemeCss("& { background: u\\72l(https://x.test/a.png) }")).not.toMatch(/url\(https/i);
    // Font files from the web too.
    expect(cleanThemeCss("@font-face { font-family: X; src: url(https://x.test/f.woff2) }")).toBe("@font-face { font-family: X; src: none }");
  });

  it("keeps data: pictures and strips comments and tags", () => {
    expect(cleanThemeCss("& { background: url(data:image/png;base64,AAAA) }")).toBe("& { background: url(data:image/png;base64,AAAA) }");
    expect(cleanThemeCss("& { background: url(data:text/html,hi) }")).toBe("& { background: none }");
    expect(cleanThemeCss("/* url(https://x.test) */& { color: red }</style>")).toBe("& { color: red }/style>");
  });

  it("scopes the CSS to the theme's widgets and keeps the editor visible", () => {
    const out = scopedThemeCss("t-abc", "& { color: red }");
    expect(out.startsWith('.widget[data-theme-id="t-abc"]:not(.bare) {\n& { color: red }\n}')).toBe(true);
    expect(out).toContain(".widget-bar");
    expect(scopedThemeCss("t-abc", "  ")).toBe("");
    expect(scopedThemeCss('x"] * { }', "& { color: red }")).toBe("");
  });

  it("lifts keyframes out and gives them the theme's name", () => {
    const css = `&::before { animation: fall 9s linear infinite, glow 3s; }
@keyframes fall { from { transform: translateY(0) } to { transform: translateY(40px) } }
.caption { animation-name: glow; }
@-webkit-keyframes glow { 50% { opacity: .5 } }`;
    const out = scopedThemeCss("t-abc", css);
    expect(out).toContain("animation: t-abc-fall 9s linear infinite, t-abc-glow 3s;");
    expect(out).toContain("animation-name: t-abc-glow;");
    expect(out).toContain("@keyframes t-abc-fall { from { transform: translateY(0) } to { transform: translateY(40px) } }");
    expect(out).toContain("@keyframes t-abc-glow { 50% { opacity: .5 } }");
    // Lifted to the top level, not left inside the theme's nested block.
    const nested = out.slice(0, out.indexOf("\n}") + 2);
    expect(nested).not.toContain("@keyframes");
    // Names the theme doesn't define (and keywords) stay as they are.
    expect(scopedThemeCss("t-abc", "& { animation: spin 2s ease infinite }")).toContain("animation: spin 2s ease infinite");
  });

  it("two themes' keyframes never clash", () => {
    const css = "& { animation: fall 9s infinite } @keyframes fall { to { opacity: 0 } }";
    expect(scopedThemeCss("t-one", css)).toContain("@keyframes t-one-fall");
    expect(scopedThemeCss("t-two", css)).toContain("@keyframes t-two-fall");
    expect(scopedThemeCss("t-two", css)).not.toContain("t-one");
  });

  it("still cleans what's inside keyframes", () => {
    const out = scopedThemeCss("t-abc", "& { animation: x 2s } @keyframes x { to { background: url(https://x.test/a.png) } }");
    expect(out).toContain("@keyframes t-abc-x { to { background: none } }");
    expect(out).not.toContain("https");
  });

  it("animations rest with StephsCal, at Light, and with Windows' animations off", () => {
    const out = scopedThemeCss("t-abc", "&::before { animation: x 2s infinite } @keyframes x { to { opacity: 0 } }");
    expect(out).toContain('[data-paused="1"] .widget[data-theme-id="t-abc"]:not(.bare)::before');
    expect(out).toMatch(/animation-play-state: paused !important/);
    expect(out).toContain('[data-animation="light"] .widget[data-theme-id="t-abc"]:not(.bare) *::after');
    expect(out).toContain("@media (prefers-reduced-motion: reduce)");
    // A still theme gets none of that.
    expect(scopedThemeCss("t-abc", "& { color: red }")).not.toContain("data-paused");
  });

  it("knows which themes move", () => {
    expect(isAnimated("& { animation: x 2s }")).toBe(true);
    expect(isAnimated("@keyframes x { to { opacity: 0 } }")).toBe(true);
    expect(isAnimated("& { transition: opacity 1s; color: red }")).toBe(false);
  });

  it("ready-made themes are valid and need no cleaning", () => {
    expect(new Set(THEME_PRESETS.map((p) => p.key)).size).toBe(THEME_PRESETS.length);
    for (const p of THEME_PRESETS) {
      expect(p.theme.css.length).toBeLessThanOrEqual(MAX_THEME_CSS);
      expect(cleanThemeCss(p.theme.css)).toBe(p.theme.css.trim());
      expect(customThemeOf({ ...p.theme, name: p.name }, "t-test")).toEqual({ ...p.theme, id: "t-test", name: p.name });
    }
  });
});
