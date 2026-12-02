import type { PxRect, WallpaperPosition } from "../lib/ipc";

/**
 * Where Windows draws a wallpaper image on a monitor, in that monitor's
 * physical pixels (x/y relative to its top-left). `tile` repeats a w x h tile
 * from 0, 0. Mirrors Windows' fit modes, including `span` (one image across
 * every monitor; this monitor shows its slice).
 */
export interface WallpaperDraw {
  x: number;
  y: number;
  w: number;
  h: number;
  tile: boolean;
}

export function wallpaperRect(position: WallpaperPosition, natural: { w: number; h: number }, monitor: PxRect, virtualRect: PxRect): WallpaperDraw {
  const mw = monitor.width;
  const mh = monitor.height;
  const nw = Math.max(1, natural.w);
  const nh = Math.max(1, natural.h);
  const centered = (w: number, h: number): WallpaperDraw => ({ x: (mw - w) / 2, y: (mh - h) / 2, w, h, tile: false });
  switch (position) {
    case "fill": {
      const s = Math.max(mw / nw, mh / nh);
      return centered(nw * s, nh * s);
    }
    case "fit": {
      const s = Math.min(mw / nw, mh / nh);
      return centered(nw * s, nh * s);
    }
    case "stretch":
      return { x: 0, y: 0, w: mw, h: mh, tile: false };
    case "center":
      return centered(nw, nh);
    case "tile":
      return { x: 0, y: 0, w: nw, h: nh, tile: true };
    case "span": {
      const s = Math.max(virtualRect.width / nw, virtualRect.height / nh);
      const w = nw * s;
      const h = nh * s;
      return { x: (virtualRect.width - w) / 2 - (monitor.x - virtualRect.x), y: (virtualRect.height - h) / 2 - (monitor.y - virtualRect.y), w, h, tile: false };
    }
  }
}
