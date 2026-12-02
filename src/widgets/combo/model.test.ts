import { describe, expect, it } from "vitest";
import { SIZE_PX } from "../../settings/schema";
import { comboSize, DEFAULT_COMBO, moveSlot, parseCombo, serializeCombo, slotAreas, type ComboConfig } from "./model";

describe("combo model", () => {
  it("round-trips through widget options", () => {
    const c: ComboConfig = { layout: "grid", slots: ["month", "clock", "agenda"], separate: true, themes: ["paper", "", "midnight"] };
    expect(parseCombo(serializeCombo(c))).toEqual(c);
  });

  it("falls back to the default and drops unknown or extra slots", () => {
    expect(parseCombo({})).toEqual(DEFAULT_COMBO);
    const c = parseCombo({ layout: "diagonal", slots: "month,nope,clock,agenda,timeline,countdown", themes: "neon" });
    expect(c.layout).toBe("row");
    expect(c.slots).toEqual(["month", "clock", "agenda", "timeline"]);
    expect(c.themes).toEqual(["", "", "", ""]);
  });

  it("picks a footprint for each layout", () => {
    expect([1, 2, 3, 4].map((n) => comboSize("row", n))).toEqual(["s", "m", "w3", "w4"]);
    expect([1, 2, 3, 4].map((n) => comboSize("column", n))).toEqual(["s", "t", "t3", "t4"]);
    expect([1, 2, 3, 4].map((n) => comboSize("grid", n))).toEqual(["s", "m", "l", "l"]);
    expect(SIZE_PX.w4).toEqual({ width: 158 * 4 + 16 * 3, height: 158 });
    expect(SIZE_PX.l).toEqual({ width: 332, height: 332 });
  });

  it("places slots, with the third of a 3-slot grid spanning the bottom", () => {
    expect(slotAreas("grid", 3)).toEqual([
      { col: "1", row: "1" },
      { col: "2", row: "1" },
      { col: "1 / span 2", row: "2" },
    ]);
    expect(slotAreas("column", 2)).toEqual([
      { col: "1", row: "1" },
      { col: "1", row: "2" },
    ]);
  });

  it("moves slots together with their themes", () => {
    const c: ComboConfig = { ...DEFAULT_COMBO, slots: ["month", "clock", "agenda"], themes: ["paper", "", ""] };
    const moved = moveSlot(c, 0, 2);
    expect(moved.slots).toEqual(["clock", "agenda", "month"]);
    expect(moved.themes).toEqual(["", "", "paper"]);
    expect(moveSlot(c, 0, 9)).toBe(c);
  });
});
