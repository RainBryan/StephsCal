import { describe, expect, it } from "vitest";
import { frameEdges } from "./frames";
import { isSticker, myKind, myName, STICKERS } from "./stickers";

describe("frame edges", () => {
  it("lace and heart lace default to top and bottom, the garland to the top; picks win", () => {
    expect(frameEdges("lace", null)).toEqual(["top", "bottom"]);
    expect(frameEdges("garland", null)).toEqual(["top"]);
    expect(frameEdges("hearts", ["left"])).toEqual(["left"]);
    expect(frameEdges("ribbon", ["left"])).toEqual([]);
  });
});

describe("stickers", () => {
  it("has a picture for every built-in sticker", () => {
    for (const st of STICKERS) expect(isSticker(st.kind), st.kind).toBe(true);
    expect(isSticker("candy")).toBe(false);
  });

  it("your own stickers are only StephsCal's own picture copies", () => {
    expect(myName(myKind("3f2a1c9e-1b2c-4d5e.png"))).toBe("3f2a1c9e-1b2c-4d5e.png");
    expect(isSticker("my:3f2a1c9e-1b2c-4d5e.png")).toBe(true);
    expect(myName("my:..\\secret.png")).toBe(null);
    expect(isSticker("my:C:/x.png")).toBe(false);
  });
});
