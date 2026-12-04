import { describe, expect, it } from "vitest";
import { joinGroups, type MenuItem } from "./ContextMenu";

const item = (label: string): MenuItem => ({ label, onSelect: () => undefined });
const labels = (items: MenuItem[]) => items.map((it) => (it === "separator" ? "---" : it.label));

describe("joinGroups", () => {
  it("puts one separator between groups", () => {
    expect(labels(joinGroups([[item("Look")], [item("Add widget"), item("Done")]]))).toEqual(["Look", "---", "Add widget", "Done"]);
  });

  it("skips empty groups and stray separators", () => {
    const groups: MenuItem[][] = [[], ["separator", item("A"), "separator", "separator", item("B"), "separator"], ["separator"], [item("C")]];
    expect(labels(joinGroups(groups))).toEqual(["A", "---", "B", "---", "C"]);
  });

  it("gives nothing for nothing", () => {
    expect(joinGroups([])).toEqual([]);
    expect(joinGroups([["separator"], []])).toEqual([]);
  });
});
