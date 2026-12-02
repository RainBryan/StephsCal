import { describe, expect, it } from "vitest";
import { clampToBounds, dragTo, snap } from "./layout";

const bounds = { width: 1000, height: 600 };

describe("snap", () => {
  it("rounds to the nearest grid line", () => {
    expect(snap(23, 16)).toBe(16);
    expect(snap(25, 16)).toBe(32);
    expect(snap(-9, 16)).toBe(-16);
  });
  it("only rounds when the grid is zero", () => {
    expect(snap(12.4, 0)).toBe(12);
  });
});

describe("clampToBounds", () => {
  it("keeps widgets on screen", () => {
    expect(clampToBounds({ x: -50, y: 900, width: 100, height: 100 }, bounds)).toMatchObject({ x: 0, y: 500 });
  });
  it("pins oversized widgets to the top-left", () => {
    expect(clampToBounds({ x: 30, y: 30, width: 2000, height: 2000 }, bounds)).toMatchObject({ x: 0, y: 0 });
  });
});

describe("dragTo", () => {
  const start = { x: 100, y: 100, width: 150, height: 150 };
  it("moves freely without snapping", () => {
    expect(dragTo(start, 7, 3, { snapToGrid: false, gridSize: 16, bounds })).toMatchObject({ x: 107, y: 103 });
  });
  it("snaps to the grid", () => {
    expect(dragTo(start, 7, 3, { snapToGrid: true, gridSize: 16, bounds })).toMatchObject({ x: 112, y: 96 });
  });
  it("never leaves the canvas", () => {
    expect(dragTo(start, 5000, -5000, { snapToGrid: true, gridSize: 16, bounds })).toMatchObject({ x: 850, y: 0 });
  });
});

import { findFreeSpot } from "./layout";

describe("findFreeSpot", () => {
  const size = { width: 158, height: 158 };
  const screen = { width: 1920, height: 1080 };
  it("starts at the top center", () => {
    expect(findFreeSpot(size, [], screen)).toEqual({ x: 880, y: 48 });
  });
  it("avoids existing widgets", () => {
    const spot = findFreeSpot(size, [{ x: 794, y: 48, width: 332, height: 158 }], screen);
    const overlaps = spot.x < 794 + 332 + 16 && spot.x + 158 + 16 > 794 && spot.y < 48 + 158 + 16;
    expect(overlaps).toBe(false);
  });
  it("can start lower to stay clear of the edit toolbar", () => {
    expect(findFreeSpot(size, [], screen, { top: 112 })).toEqual({ x: 880, y: 112 });
  });
  it("falls back to the center when the screen is full", () => {
    const full = [{ x: 0, y: 0, width: 1920, height: 1080 }];
    expect(findFreeSpot(size, full, screen)).toEqual({ x: 881, y: 48 });
  });
});
