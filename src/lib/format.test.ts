import { describe, expect, it } from "vitest";
import { timeAgo } from "./format";

describe("timeAgo", () => {
  const now = 1_800_000_000_000;
  it("describes recent times", () => {
    expect(timeAgo(now - 10_000, now)).toBe("just now");
    expect(timeAgo(now - 3 * 60_000, now)).toBe("3 min ago");
    expect(timeAgo(now - 2 * 3_600_000, now)).toBe("2 hr ago");
    expect(timeAgo(now - 30 * 3_600_000, now)).toBe("yesterday");
  });
  it("treats future times as now", () => {
    expect(timeAgo(now + 60_000, now)).toBe("just now");
  });
});
