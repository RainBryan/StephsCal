import { describe, expect, it } from "vitest";
import { displacementMap, glassParams, roundedRectDistance } from "./lens";

const at = (map: Uint8ClampedArray, width: number, x: number, y: number) => {
  const k = (y * width + x) * 4;
  return [map[k] - 128, map[k + 1] - 128];
};

describe("liquid glass lens", () => {
  it("measures distance to a rounded rectangle", () => {
    expect(roundedRectDistance(0, 0, 50, 30, 10)).toBe(-30);
    expect(roundedRectDistance(60, 0, 50, 30, 10)).toBeCloseTo(10);
    expect(roundedRectDistance(50, 30, 50, 30, 10)).toBeGreaterThan(0); // the cut corner is outside
  });

  it("leaves the middle and the padding alone and bends the rim inward", () => {
    const w = 200;
    const h = 120;
    const pad = 16;
    const map = displacementMap(w, h, 24, pad);
    const W = w + pad * 2;
    expect(map.length).toBe(W * (h + pad * 2) * 4);
    expect(at(map, W, pad + 100, pad + 60)).toEqual([0, 0]); // middle
    expect(at(map, W, 2, 2)).toEqual([0, 0]); // padding
    const [lx] = at(map, W, pad + 1, pad + 60); // just inside the left edge looks right (inward)
    const [rx] = at(map, W, pad + w - 2, pad + 60); // right edge looks left
    const [, ty] = at(map, W, pad + 100, pad + 1); // top edge looks down
    expect(lx).toBeGreaterThan(80);
    expect(rx).toBeLessThan(-80);
    expect(ty).toBeGreaterThan(80);
  });

  it("turns the sliders into filter strengths", () => {
    const p = glassParams({ glassBend: 50, glassFrost: 50, glassFringe: 0, glassShine: 60, opacity: 100 }, 1);
    expect(p.scale).toEqual([36, 36, 36]);
    expect(p.blur).toBe(7);
    expect(p.shine).toBe(0.6);
    const fringed = glassParams({ glassBend: 100, glassFrost: 0, glassFringe: 100, glassShine: 0, opacity: 0 }, 2);
    expect(fringed.scale[0]).toBeGreaterThan(fringed.scale[1]);
    expect(fringed.scale[1]).toBeGreaterThan(fringed.scale[2]);
    expect(fringed.blur).toBe(0);
  });
});
