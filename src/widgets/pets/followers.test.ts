import { describe, expect, it } from "vitest";
import { FollowSlots } from "./followers";

describe("pets following you at once", () => {
  it("one at a time: the others leave you be until it's done", () => {
    const slots = new FollowSlots();
    expect(slots.claim("a", 1, () => undefined)).toBe(true);
    expect(slots.full("b", 1)).toBe(true);
    expect(slots.full("a", 1)).toBe(false);
    expect(slots.claim("b", 1, () => undefined)).toBe(false);
    slots.release("a");
    expect(slots.claim("b", 1, () => undefined)).toBe(true);
  });

  it("clicking a pet takes the place of the one that's followed longest", () => {
    const slots = new FollowSlots();
    const gone: string[] = [];
    slots.claim("a", 2, () => gone.push("a"));
    slots.claim("b", 2, () => gone.push("b"));
    expect(slots.claim("c", 2, () => gone.push("c"))).toBe(false);
    expect(slots.claim("c", 2, () => gone.push("c"), true)).toBe(true);
    expect(gone).toEqual(["a"]);
    expect(slots.full("a", 2)).toBe(true);
  });

  it("with no limit everyone may follow", () => {
    const slots = new FollowSlots();
    for (const id of ["a", "b", "c", "d"]) expect(slots.claim(id, 0, () => undefined)).toBe(true);
    expect(slots.full("e", 0)).toBe(false);
  });
});
