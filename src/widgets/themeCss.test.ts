import { describe, expect, it } from "vitest";
import { customThemeOf, MAX_THEME_CSS } from "../settings/schema";
import { cleanThemeCss, scopedThemeCss } from "./themeCss";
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

  it("ready-made themes are valid and need no cleaning", () => {
    expect(new Set(THEME_PRESETS.map((p) => p.key)).size).toBe(THEME_PRESETS.length);
    for (const p of THEME_PRESETS) {
      expect(p.theme.css.length).toBeLessThanOrEqual(MAX_THEME_CSS);
      expect(cleanThemeCss(p.theme.css)).toBe(p.theme.css.trim());
      expect(customThemeOf({ ...p.theme, name: p.name }, "t-test")).toEqual({ ...p.theme, id: "t-test", name: p.name });
    }
  });
});
