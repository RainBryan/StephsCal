import { describe, expect, it } from "vitest";
import { wallpaperRect } from "./wallpaperFit";

const mon = { x: 0, y: 0, width: 1920, height: 1080 };

describe("wallpaper placement", () => {
  it("fills, fits, stretches, centers and tiles like Windows", () => {
    // A 4:3 picture on a 16:9 screen.
    expect(wallpaperRect("fill", { w: 1600, h: 1200 }, mon, mon)).toEqual({ x: 0, y: -180, w: 1920, h: 1440, tile: false });
    expect(wallpaperRect("fit", { w: 1600, h: 1200 }, mon, mon)).toEqual({ x: 240, y: 0, w: 1440, h: 1080, tile: false });
    expect(wallpaperRect("stretch", { w: 1600, h: 1200 }, mon, mon)).toEqual({ x: 0, y: 0, w: 1920, h: 1080, tile: false });
    expect(wallpaperRect("center", { w: 800, h: 600 }, mon, mon)).toEqual({ x: 560, y: 240, w: 800, h: 600, tile: false });
    expect(wallpaperRect("tile", { w: 64, h: 64 }, mon, mon)).toEqual({ x: 0, y: 0, w: 64, h: 64, tile: true });
  });

  it("spans one picture across two monitors", () => {
    const left = { x: 0, y: 0, width: 1920, height: 1080 };
    const right = { x: 1920, y: 0, width: 1920, height: 1080 };
    const all = { x: 0, y: 0, width: 3840, height: 1080 };
    expect(wallpaperRect("span", { w: 3840, h: 1080 }, left, all)).toEqual({ x: 0, y: 0, w: 3840, h: 1080, tile: false });
    expect(wallpaperRect("span", { w: 3840, h: 1080 }, right, all)).toEqual({ x: -1920, y: 0, w: 3840, h: 1080, tile: false });
  });
});
