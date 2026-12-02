import { describe, expect, it } from "vitest";
import { anchorPosition, ANCHORS, snapToGuides } from "./layout";

const screen = { width: 1920, height: 1080 };
const box = (x: number, y: number, width = 158, height = 158) => ({ x, y, width, height });

describe("snapToGuides", () => {
  it("snaps to the screen margins and center", () => {
    expect(snapToGuides(box(29, 500), [], screen, { gap: 24 })).toMatchObject({ x: 24, y: null });
    const centered = snapToGuides(box(1920 / 2 - 79 + 5, 1080 / 2 - 79 - 6), [], screen, { gap: 24 });
    expect([centered.x, centered.y]).toEqual([881, 461]);
    expect(centered.guides.map((g) => g.axis).sort()).toEqual(["x", "y"]);
  });

  it("lines up with other widgets' edges and keeps the gap beside them", () => {
    const other = box(400, 300);
    // Tops nearly level: same top.
    expect(snapToGuides(box(700, 304), [other], screen, { gap: 24 }).y).toBe(300);
    // Just right of the other widget: lands exactly `gap` away.
    expect(snapToGuides(box(400 + 158 + 20, 600), [other], screen, { gap: 24 }).x).toBe(400 + 158 + 24);
  });

  it("leaves an axis alone when nothing is close", () => {
    expect(snapToGuides(box(700, 640), [box(100, 100)], screen, { gap: 24 })).toMatchObject({ x: null, y: null, guides: [] });
  });
});

describe("anchorPosition", () => {
  it("places widgets in the nine spots, gap from the edges", () => {
    const size = { width: 332, height: 158 };
    expect(anchorPosition("top-left", size, screen, 24)).toEqual({ x: 24, y: 24 });
    expect(anchorPosition("center", size, screen, 24)).toEqual({ x: 794, y: 461 });
    expect(anchorPosition("bottom-right", size, screen, 24)).toEqual({ x: 1920 - 332 - 24, y: 1080 - 158 - 24 });
    expect(anchorPosition("top", size, screen, 0)).toEqual({ x: 794, y: 0 });
    expect(ANCHORS).toHaveLength(9);
  });

  it("never goes off a small screen", () => {
    expect(anchorPosition("bottom-right", { width: 800, height: 600 }, { width: 700, height: 500 }, 24)).toEqual({ x: 0, y: 0 });
  });
});
