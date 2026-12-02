import { describe, expect, it } from "vitest";
import { photoIndex } from "./PhotoFrameWidget";

describe("photoIndex", () => {
  it("goes through the photos in order", () => {
    expect([0, 1, 2, 3, 4].map((s) => photoIndex(s, 3, false))).toEqual([0, 1, 2, 0, 1]);
  });

  it("shuffles without showing the same photo twice in a row", () => {
    const seq = Array.from({ length: 200 }, (_, s) => photoIndex(s + 1000, 7, true));
    expect(seq.every((i) => i >= 0 && i < 7)).toBe(true);
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
    expect(new Set(seq).size).toBe(7);
  });

  it("never repeats with two or three photos either", () => {
    for (const n of [2, 3]) {
      const seq = Array.from({ length: 60 }, (_, s) => photoIndex(s, n, true));
      for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
    }
  });

  it("copes with one or no photos", () => {
    expect(photoIndex(5, 1, true)).toBe(0);
    expect(photoIndex(5, 0, false)).toBe(0);
  });
});
