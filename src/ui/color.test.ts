import { describe, expect, it } from "vitest";
import { hexToHsv, hexToRgb, hsvToHex, parseHex, rgbToHex, syncHsv } from "./color";

describe("parseHex", () => {
  it("accepts short and long codes, with or without #", () => {
    expect(parseHex("#FF6FA8")).toBe("#ff6fa8");
    expect(parseHex("ff6fa8")).toBe("#ff6fa8");
    expect(parseHex("#abc")).toBe("#aabbcc");
    expect(parseHex("  abc ")).toBe("#aabbcc");
  });

  it("rejects anything else", () => {
    for (const bad of ["", "#", "#abcd", "#ggg", "red", "rgb(1,2,3)", "#ff6fa8ff"]) expect(parseHex(bad)).toBeNull();
  });
});

describe("conversions", () => {
  it("round-trips hex through RGB and HSV", () => {
    for (const hex of ["#000000", "#ffffff", "#ff0000", "#00ff00", "#0000ff", "#ff6fa8", "#3a8be0", "#7f7f7f", "#123456"]) {
      expect(rgbToHex(hexToRgb(hex))).toBe(hex);
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });

  it("gives the expected hues", () => {
    expect(hexToHsv("#ff0000")).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv("#00ff00").h).toBe(120);
    expect(hexToHsv("#0000ff").h).toBe(240);
    expect(hexToHsv("#ff00ff").h).toBe(300);
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe("#ff0000");
  });

  it("clamps out-of-range channels", () => {
    expect(rgbToHex({ r: -5, g: 300, b: 127.6 })).toBe("#00ff80");
  });
});

describe("syncHsv", () => {
  it("keeps the current HSV when it already gives that color", () => {
    const hsv = { h: 200, s: 0, v: 1 };
    expect(syncHsv("#ffffff", hsv)).toBe(hsv);
  });

  it("keeps the hue for grays and hue and saturation for black", () => {
    expect(syncHsv("#808080", { h: 200, s: 0.5, v: 0.5 })).toEqual({ h: 200, s: 0, v: 128 / 255 });
    expect(syncHsv("#000000", { h: 200, s: 0.5, v: 0.5 })).toEqual({ h: 200, s: 0.5, v: 0 });
  });

  it("takes a new color's own hue", () => {
    expect(syncHsv("#00ff00", { h: 10, s: 1, v: 1 }).h).toBe(120);
  });
});
