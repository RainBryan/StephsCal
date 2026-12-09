import { describe, expect, it } from "vitest";
import { isThemeAnimationName } from "./themePace";

describe("theme animation pacing", () => {
  it("takes over only the themes' own animations", () => {
    expect(isThemeAnimationName("t-abc123-fall")).toBe(true);
    expect(isThemeAnimationName("t-sakuradrift-sway")).toBe(true);
    // The app's own animations (editor fades, stickers) are left alone.
    expect(isThemeAnimationName("fade-in")).toBe(false);
    expect(isThemeAnimationName("sticker-twinkle")).toBe(false);
    expect(isThemeAnimationName("t-")).toBe(false);
  });
});
