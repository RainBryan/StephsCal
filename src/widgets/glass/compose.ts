/**
 * Liquid glass, the pure parts (tested): what the sliders mean to the shader,
 * and where a widget's picture lands in the widget (matching the CSS the
 * picture uses without glass: object-fit, object-position, zoom).
 */
import type { Decor, GlassStyle, Settings } from "../../settings/schema";

/**
 * What a Glass widget draws for each style. `wallpaper`: the layer behind the
 * content ("svg" bends the wallpaper copy, "shader" bends it with the shader,
 * "clear" is the shader's see-through rim over whatever's behind). `picture`:
 * how the widget's own photo is drawn (plain, through the SVG lens, or by the
 * shader along with the wallpaper). The shader styles need WebGL (`gpu`);
 * bending needs a wallpaper picture (`backdrop`) or the widget's photo.
 */
export interface GlassRender {
  wallpaper: "none" | "svg" | "shader" | "clear";
  picture: "plain" | "svg" | "shader";
}

export function glassRender(style: GlassStyle, gpu: boolean, backdrop: boolean, picture: boolean): GlassRender {
  const svg = (): GlassRender => ({ wallpaper: backdrop ? "svg" : "none", picture: picture ? "svg" : "plain" });
  switch (style) {
    case "classic":
      return { wallpaper: "none", picture: "plain" };
    case "svg":
      return svg();
    case "shader":
      if (!gpu) return svg();
      // Nothing to bend (a live wallpaper): clear glass, so the real wallpaper shows through.
      return backdrop || picture ? { wallpaper: "shader", picture: picture ? "shader" : "plain" } : { wallpaper: "clear", picture: "plain" };
    case "clear":
      return { wallpaper: gpu ? "clear" : "none", picture: "plain" };
  }
}

export interface ShaderParams {
  /** How strongly the rim bends light, 0-1.4. */
  refraction: number;
  /** Rim thickness, CSS px. */
  bezel: number;
  /** Frost blur radius, CSS px. */
  frost: number;
  /** Color fringe: how much red and blue bend more and less than green. */
  dispersion: number;
  /** Highlight, edge glint and rim light, 0-1.6. */
  shine: number;
  /** White mixed in, 0-1 (from the background opacity setting). */
  tint: number;
  /** Corner radius, CSS px. */
  radius: number;
}

type GlassAppearance = Pick<Settings["appearance"], "glassBend" | "glassFrost" | "glassFringe" | "glassShine" | "glassEdge" | "opacity">;

/** The Appearance sliders for a widget drawn at `scale` with `radius` px corners. */
export function shaderParams(a: GlassAppearance, scale: number, radius: number): ShaderParams {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    refraction: r2((a.glassBend / 100) * 1.4),
    bezel: r2((6 + (a.glassEdge / 100) * 54) * scale),
    frost: r2((a.glassFrost / 100) * 14 * scale),
    dispersion: r2((a.glassFringe / 100) * 0.4),
    shine: r2((a.glassShine / 100) * 1.6),
    tint: r2(0.02 + (a.opacity / 100) * 0.08),
    radius,
  };
}

export interface DrawRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where a picture of `natural` size draws in a `w` x `h` widget, like CSS object-fit + object-position + scale(). */
export function pictureRect(decor: Pick<Decor, "imageFit" | "imageX" | "imageY" | "imageZoom">, natural: { w: number; h: number }, w: number, h: number): DrawRect {
  const iw = Math.max(1, natural.w);
  const ih = Math.max(1, natural.h);
  const s = decor.imageFit === "fit" ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  const dx = (w - dw) * (decor.imageX / 100);
  const dy = (h - dh) * (decor.imageY / 100);
  // scale() about the object-position point.
  const z = decor.imageZoom / 100;
  const ox = w * (decor.imageX / 100);
  const oy = h * (decor.imageY / 100);
  return { x: ox + (dx - ox) * z, y: oy + (dy - oy) * z, w: dw * z, h: dh * z };
}
