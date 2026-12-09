/**
 * Turns appearance settings into the CSS variables and data attributes a
 * widget frame needs. Used by the desktop, the gallery, the settings preview
 * and the dev preview so they always match.
 */
import { msg, t } from "../i18n";
import type { CSSProperties } from "react";
import { activeCustomTheme, FONT_STACKS, FONTS, THEMES, type CustomTheme, type Decor, type FontGroup, type Settings, type Theme } from "../settings/schema";

type Appearance = Settings["appearance"];

const NUM_WEIGHT = { light: 200, regular: 300, bold: 600 } as const;

function rgbTriple(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

/** Relative luminance (0 dark … 1 light) of a #rrggbb color. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const GROUP_LABEL: Record<FontGroup, string> = { Windows: "Windows", Popular: msg("Popular"), Cute: msg("Cute") };

/** Every font for a picker, grouped (Windows, Popular, Cute), each shown in itself. */
export const fontOptions = () =>
  FONTS.map((f) => ({ value: f, label: FONT_STACKS[f].label, group: t(GROUP_LABEL[FONT_STACKS[f].group]), style: { fontFamily: FONT_STACKS[f].body } }));

export interface WidgetLook {
  className: string;
  style: CSSProperties;
  data: Record<string, string>;
  /** The built-in theme underneath (a custom theme's base). */
  theme: Theme;
}

/** What's laid over the appearance: a custom theme and a background tint. */
export interface LookExtras {
  custom?: CustomTheme;
  /** "" = no tint. */
  tint?: string;
  tintStrength?: number;
}

/** `scale` is the final on-screen scale (auto-fit × user size). */
export function widgetLook(a: Appearance, scale: number, x: LookExtras = {}): WidgetLook {
  const custom = x.custom;
  const theme = custom?.base ?? a.theme;
  const accent = custom?.accent || a.accent;
  const font = FONT_STACKS[a.font] ?? FONT_STACKS.segoe;
  const style: Record<string, string | number> = {
    "--radius": `${a.radius * scale}px`,
    "--radius-inner": `${a.radius}px`,
    "--accent": accent,
    "--bg-alpha": a.opacity / 100,
    "--fs": `${a.textScale}px`,
    "--font": font.body,
    "--font-display": font.display,
    "--num-weight": NUM_WEIGHT[a.numberWeight],
    "--border-color": a.borderColor,
  };
  // Light backgrounds need a darker accent for text and thin lines to stay readable.
  const lightTheme = custom?.background
    ? luminance(custom.background) > 0.4
    : theme === "paper" || theme === "frost" || (theme === "solid" && luminance(a.background) > 0.4);
  style["--accent-ink"] = lightTheme && luminance(accent) > 0.2 ? `color-mix(in srgb, ${accent} 62%, #000)` : accent;
  if (theme === "solid") {
    style["--surface"] = rgbTriple(a.background);
    const light = luminance(a.background) > 0.4;
    style["--text"] = light ? "#1b1f27" : "#f4f5f8";
    style["--muted"] = light ? "rgba(27, 31, 39, 0.62)" : "rgba(244, 245, 248, 0.62)";
  }
  if (a.textColor) {
    style["--text"] = a.textColor;
    style["--muted"] = `color-mix(in srgb, ${a.textColor} 62%, transparent)`;
  }
  // A custom theme's colors go over its base theme's ("" keeps the base's).
  let border = a.border;
  if (custom) {
    if (custom.background) {
      style["--surface"] = rgbTriple(custom.background);
      // Light or dark text to match, unless the theme says.
      if (!custom.text && !a.textColor) {
        const light = luminance(custom.background) > 0.4;
        style["--text"] = light ? "#1b1f27" : "#f4f5f8";
        style["--muted"] = light ? "rgba(27, 31, 39, 0.62)" : "rgba(244, 245, 248, 0.62)";
      }
    }
    if (custom.text) {
      style["--text"] = custom.text;
      style["--muted"] = `color-mix(in srgb, ${custom.text} 62%, transparent)`;
    }
    if (custom.muted) style["--muted"] = custom.muted;
    // Glass: the color shows through the glass as a tint.
    if (custom.background && theme === "glass") {
      style["--glass-color"] = `rgba(${rgbTriple(custom.background)}, ${(0.12 + (a.opacity / 100) * 0.3).toFixed(2)})`;
    }
    if (custom.border) {
      style["--border-color"] = custom.border;
      border = "custom";
    }
  }
  // The background tint: a see-through color over the theme's background.
  if (x.tint) style["--tint"] = `rgba(${rgbTriple(x.tint)}, ${((x.tintStrength ?? 30) / 100).toFixed(2)})`;
  if (a.shadow > 0) {
    const s = a.shadow / 100;
    style["--shadow"] = `0 ${Math.round(4 + s * 10)}px ${Math.round(10 + s * 30)}px rgba(0, 0, 0, ${(0.18 + s * 0.4).toFixed(2)})`;
  }
  const data: Record<string, string> = {
    "data-es": a.eventStyle,
    "data-ds": a.dotStyle,
    "data-upper": a.uppercaseHeadings ? "1" : "0",
    "data-border": border,
    "data-density": a.density,
    "data-weekend": a.highlightWeekends ? "1" : "0",
  };
  if (x.tint) data["data-tint"] = "1";
  if (custom) data["data-theme-id"] = custom.id;
  if (custom?.background && theme === "glass") data["data-glass-color"] = "1";
  return {
    className: `widget theme-${theme}${custom ? " theme-custom" : ""}`,
    style: style as CSSProperties,
    data,
    theme,
  };
}

/**
 * A widget's look from the settings: the appearance, the custom theme in use,
 * and the background tint (the widget's own from its Look panel, else the
 * Appearance one).
 */
export function lookFor(s: Pick<Settings, "appearance" | "customThemes">, scale: number, decor?: Partial<Pick<Decor, "tint" | "tintStrength" | "theme" | "card">>): WidgetLook {
  let a = s.appearance;
  let custom = activeCustomTheme(s, a);
  // The widget's own theme (Look panel), if it picked one: built in, or one of yours.
  const ownTheme = decor?.theme ?? "";
  if ((THEMES as readonly string[]).includes(ownTheme)) {
    a = { ...a, theme: ownTheme as Theme, customTheme: "" };
    custom = undefined;
  } else if (ownTheme) {
    custom = s.customThemes.find((c) => c.id === ownTheme) ?? custom;
  }
  const own = decor?.tint ?? "";
  const tint = own === "none" ? "" : own || a.tint;
  const look = widgetLook(a, scale, { custom, tint, tintStrength: decor?.tintStrength ?? a.tintStrength });
  if (decor?.card === false) look.data["data-card"] = "off";
  return look;
}

/** Built-in theme names for pickers (Appearance shows them as tiles). */
export const THEME_NAMES: Record<Theme, string> = {
  dark: msg("Dark"),
  midnight: msg("Midnight"),
  glass: msg("Glass"),
  frost: msg("Frost"),
  paper: msg("Paper"),
  solid: msg("Solid color"),
  minimal: msg("Minimal"),
  system: msg("Match Windows"),
};
