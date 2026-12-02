/**
 * Liquid glass math (pure, tested): the displacement map that bends the
 * wallpaper at a widget's rounded edges, and the filter strengths for the
 * Appearance sliders.
 *
 * The map is an RGBA image for SVG's feDisplacementMap: red and green hold how
 * far to look sideways and down (128 = stay put). Inside the rim (the bezel)
 * each pixel looks inward, more the closer it is to the edge, so the edge
 * magnifies and curves the wallpaper the way a glass lens does. The middle is
 * left alone. The map is `pad` px larger than the widget on every side (no
 * bending there) so the frost blur has real wallpaper to blur at the edges.
 */
import type { Settings } from "../../settings/schema";

/** Extra wallpaper drawn around each widget so the blur doesn't fade at the edges (CSS px). */
export const GLASS_PAD = 16;

/** Signed distance from a point (relative to the rectangle's center) to a rounded rectangle; negative inside. */
export function roundedRectDistance(px: number, py: number, halfW: number, halfH: number, radius: number): number {
  const r = Math.min(radius, halfW, halfH);
  const qx = Math.abs(px) - (halfW - r);
  const qy = Math.abs(py) - (halfH - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** How wide the bending rim is for a widget of this size and corner radius (px). */
export const bezelWidth = (w: number, h: number, radius: number) => Math.max(10, Math.min(radius * 1.4 + 8, Math.min(w, h) / 3));

/**
 * The displacement map for a `w` x `h` widget with `radius` corners, padded by
 * `pad` px: (w + 2 pad) x (h + 2 pad) RGBA pixels.
 */
export function displacementMap(w: number, h: number, radius: number, pad = GLASS_PAD): Uint8ClampedArray {
  const W = Math.max(1, Math.round(w + pad * 2));
  const H = Math.max(1, Math.round(h + pad * 2));
  const out = new Uint8ClampedArray(W * H * 4);
  const halfW = w / 2;
  const halfH = h / 2;
  const bezel = bezelWidth(w, h, radius);
  const sd = (x: number, y: number) => roundedRectDistance(x, y, halfW, halfH, radius);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const px = i + 0.5 - pad - halfW;
      const py = j + 0.5 - pad - halfH;
      const inside = -sd(px, py);
      let ox = 0;
      let oy = 0;
      if (inside > 0 && inside < bezel) {
        const gx = sd(px + 0.5, py) - sd(px - 0.5, py);
        const gy = sd(px, py + 0.5) - sd(px, py - 0.5);
        const len = Math.hypot(gx, gy) || 1;
        const t = 1 - inside / bezel;
        const strength = t * t * (3 - 2 * t); // smooth: strongest right at the edge
        ox = (-gx / len) * strength;
        oy = (-gy / len) * strength;
      }
      const k = (j * W + i) * 4;
      out[k] = Math.round(128 + 127 * ox);
      out[k + 1] = Math.round(128 + 127 * oy);
      out[k + 2] = 128;
      out[k + 3] = 255;
    }
  }
  return out;
}

export interface GlassParams {
  /** feDisplacementMap scale for red (green and blue a little less for the color fringe). */
  scale: [number, number, number];
  /** Frost: Gaussian blur, px. */
  blur: number;
  /** Rim light, 0-1. */
  shine: number;
  /** White tint over the glass, 0-1 (from the background opacity setting). */
  tint: number;
}

/** Appearance sliders -> filter strengths, for a widget drawn at `scale`. */
export function glassParams(a: Pick<Settings["appearance"], "glassBend" | "glassFrost" | "glassFringe" | "glassShine" | "opacity">, scale: number): GlassParams {
  // The map holds ±0.5, so a scale of 2 × px bends the edge by up to px.
  const bend = (a.glassBend / 100) * 36 * scale * 2;
  const fringe = (a.glassFringe / 100) * 0.35;
  const r = Math.round(bend * 10) / 10;
  return {
    scale: [r, Math.round(bend * (1 - fringe / 2) * 10) / 10, Math.round(bend * (1 - fringe) * 10) / 10],
    blur: Math.round((a.glassFrost / 100) * 14 * 10) / 10,
    shine: a.glassShine / 100,
    tint: 0.03 + (a.opacity / 100) * 0.13,
  };
}
