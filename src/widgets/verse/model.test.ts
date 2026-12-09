import { describe, expect, it } from "vitest";
import kjv from "./data/kjv.json";
import web from "./data/web.json";
import bsb from "./data/bsb.json";
import asv from "./data/asv.json";
import { displayRef, VERSES, VERSE_TOPICS, BOOK_NAMES } from "./catalog";
import {
  chooseVerse,
  DEFAULT_VERSE,
  maxLengthFor,
  refsFor,
  rotationIndex,
  verseOptions,
  verseSlot,
} from "./model";

const texts: Record<string, string> = bsb;

describe("verse catalog", () => {
  it("every translation has every verse, without leftover markup", () => {
    for (const data of [kjv, web, bsb, asv] as Array<Record<string, string>>) {
      expect(Object.keys(data).sort()).toEqual(VERSES.map(([r]) => r).sort());
      for (const text of Object.values(data)) {
        expect(text.length).toBeGreaterThan(10);
        expect(text).not.toMatch(
          /[[\]¶\\|]|strong=|Psalm of|Chief Musician|chief Musician|choirmaster/,
        );
      }
    }
  });

  it("references are unique, known books, and every topic has verses", () => {
    const refs = VERSES.map(([r]) => r);
    expect(new Set(refs).size).toBe(refs.length);
    for (const r of refs) expect(BOOK_NAMES[r.slice(0, 3)]).toBeTruthy();
    for (const t of VERSE_TOPICS)
      expect(refsFor(t).length).toBeGreaterThanOrEqual(9);
  });

  it("1 Corinthians 13 is all there, in order", () => {
    expect(refsFor("cor13")).toEqual([
      "1CO 13:1",
      "1CO 13:2",
      "1CO 13:3",
      "1CO 13:4-7",
      "1CO 13:8",
      "1CO 13:9-10",
      "1CO 13:11",
      "1CO 13:12",
      "1CO 13:13",
    ]);
    expect(bsb["1CO 13:4-7"]).toMatch(/^Love is patient, love is kind\./);
    expect(kjv["1CO 13:13"]).toMatch(/charity\.$/);
    // The love chapter is part of Love too.
    expect(refsFor("love")).toEqual(expect.arrayContaining(refsFor("cor13")));
  });

  it("ends every verse cleanly", () => {
    for (const data of [kjv, web, bsb, asv] as Array<Record<string, string>>)
      for (const text of Object.values(data)) expect(text).toMatch(/[.!?…][’”"\s]*\)?$/);
  });

  it("shows references the usual way", () => {
    expect(displayRef("1CO 13:4-7")).toBe("1 Corinthians 13:4–7");
    expect(displayRef("PSA 23:1")).toBe("Psalm 23:1");
    expect(displayRef("odd")).toBe("odd");
  });
});

describe("rotation", () => {
  it("changes at local midnight or on the hour", () => {
    const a = verseSlot(new Date(2026, 9, 19, 0, 5), "day");
    expect(verseSlot(new Date(2026, 9, 19, 23, 59), "day")).toBe(a);
    expect(verseSlot(new Date(2026, 9, 20, 0, 0), "day")).toBe(a + 1);
    expect(verseSlot(new Date(2026, 9, 19, 9, 59), "hour") + 1).toBe(
      verseSlot(new Date(2026, 9, 19, 10, 0), "hour"),
    );
  });

  it("walks every verse once before repeating", () => {
    for (const n of [1, 2, 3, 10, 48, 60, 373]) {
      for (const ordered of [true, false]) {
        const seen = new Set(
          Array.from({ length: n }, (_, i) =>
            rotationIndex(1000 + i, n, ordered),
          ),
        );
        expect(seen.size).toBe(n);
      }
    }
    expect(rotationIndex(5, 0, false)).toBe(-1);
    expect(rotationIndex(-3, 10, true)).toBe(7);
  });

  it("small widgets get short verses", () => {
    for (let day = 0; day < 60; day++) {
      const v = chooseVerse(
        { ...DEFAULT_VERSE, source: "all" },
        new Date(2026, 0, 1 + day),
        "s",
        texts,
        [],
      );
      expect(v!.text.length).toBeLessThanOrEqual(maxLengthFor("s"));
    }
  });
});

describe("chooseVerse", () => {
  const now = new Date(2026, 9, 19, 9, 0);

  it("keeps the verse you picked", () => {
    expect(
      chooseVerse(
        { ...DEFAULT_VERSE, change: "keep", pick: "1CO 13:4-7" },
        now,
        "l",
        texts,
        [],
      ),
    ).toEqual({
      text: bsb["1CO 13:4-7"],
      ref: "1 Corinthians 13:4–7",
      version: "BSB",
    });
  });

  it("rotates within the topic", () => {
    const v = chooseVerse(
      { ...DEFAULT_VERSE, source: "hope" },
      now,
      "l",
      texts,
      [],
    );
    expect(refsFor("hope").map(displayRef)).toContain(v!.ref);
  });

  it("uses your own verses", () => {
    const mine = [
      {
        id: "v-a",
        ref: "1 Corinthians 13:13 (NKJV)",
        text: "And now abide faith, hope, love.",
      },
      { id: "v-b", ref: "", text: "Be kind." },
    ];
    expect(
      chooseVerse(
        { ...DEFAULT_VERSE, source: "mine", change: "keep", pick: "v-b" },
        now,
        "m",
        null,
        mine,
      ),
    ).toEqual({ text: "Be kind.", ref: "", version: "" });
    expect(
      chooseVerse({ ...DEFAULT_VERSE, source: "mine" }, now, "m", null, mine),
    ).not.toBeNull();
    expect(
      chooseVerse({ ...DEFAULT_VERSE, source: "mine" }, now, "m", null, []),
    ).toBeNull();
  });

  it("waits for the text to load", () => {
    expect(chooseVerse(DEFAULT_VERSE, now, "m", null, [])).toBeNull();
  });

  it("cleans up options", () => {
    expect(verseOptions({})).toEqual(DEFAULT_VERSE);
    expect(
      verseOptions({
        source: "nope",
        change: "weekly",
        version: "esv",
        pick: 3,
      }),
    ).toEqual(DEFAULT_VERSE);
    expect(
      verseOptions({
        source: "mine",
        change: "hour",
        version: "kjv",
        pick: "v-a",
        layout: "quote",
        show: "ref",
      }),
    ).toEqual({ source: "mine", change: "hour", version: "kjv", pick: "v-a", layout: "quote", show: "ref" });
    expect(verseOptions({ layout: "sideways", show: "nothing" })).toMatchObject({ layout: "book", show: "both" });
  });
});
