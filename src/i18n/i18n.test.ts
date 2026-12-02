import { describe, expect, it } from "vitest";
import { CATALOGS, match, resolveLanguage, setLanguage, systemLanguage, t, tn, type Plural } from "./index";

/** The app's source (not tests, previews or the catalogs themselves). */
const SOURCES = import.meta.glob(["../**/*.ts", "../**/*.tsx", "!../**/*.test.*", "!../preview/**", "!./**"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;

/** Every English string the app passes to t(), tr(), msg() or tn() (its plural form is the key). */
function sourceStrings(): Set<string> {
  const keys = new Set<string>();
  const str = String.raw`"((?:[^"\\]|\\.)*)"`;
  const single = new RegExp(String.raw`\b(?:t|tr|msg)\(\s*` + str, "g");
  const plural = new RegExp(String.raw`\btn\([^,]+,\s*` + str + String.raw`\s*,\s*` + str, "g");
  for (const src of Object.values(SOURCES)) {
    for (const m of src.matchAll(single)) keys.add(JSON.parse(`"${m[1]}"`));
    for (const m of src.matchAll(plural)) keys.add(JSON.parse(`"${m[2]}"`));
  }
  return keys;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const forms = (v: string | Plural) => (typeof v === "string" ? [v] : Object.values(v).filter((x): x is string => typeof x === "string"));

describe("translations", () => {
  const keys = sourceStrings();

  it("finds the app's text", () => {
    expect(keys.size).toBeGreaterThan(300);
    expect(keys.has("Refresh calendars every")).toBe(true);
  });

  for (const [code, catalog] of Object.entries(CATALOGS)) {
    it(`${code} has every string, and nothing stale`, () => {
      const missing = [...keys].filter((k) => !(k in catalog));
      const stale = Object.keys(catalog).filter((k) => !keys.has(k));
      expect({ missing, stale }).toEqual({ missing: [], stale: [] });
    });

    it(`${code} keeps every {placeholder} and **bold** marker`, () => {
      const wrong: string[] = [];
      for (const [k, v] of Object.entries(catalog)) {
        for (const f of forms(v)) {
          // A plural form may leave {n} out ("one" in some languages), never add unknown ones.
          const want = placeholders(k).filter((p) => typeof v === "string" || p !== "n");
          const got = placeholders(f);
          if (!want.every((p) => got.includes(p)) || !got.every((p) => placeholders(k).includes(p))) wrong.push(`${k} -> ${f}`);
          if ((k.match(/\*\*/g) ?? []).length !== (f.match(/\*\*/g) ?? []).length) wrong.push(`${k} -> ${f}`);
          if ((k.match(/`/g) ?? []).length !== (f.match(/`/g) ?? []).length) wrong.push(`${k} -> ${f}`);
        }
      }
      expect(wrong).toEqual([]);
    });
  }
});

describe("language choice", () => {
  it("matches Windows' language to the closest one StephsCal speaks", () => {
    expect(match("pt-PT")).toBe("pt-BR");
    expect(match("zh-TW")).toBe("zh-CN");
    expect(match("en-GB")).toBe("en");
    expect(match("ar-SA")).toBeNull();
    expect(systemLanguage(["ar-SA", "fr-CA"])).toBe("fr");
    expect(systemLanguage(["ar-SA"])).toBe("en");
    expect(resolveLanguage("de")).toBe("de");
    expect(resolveLanguage("xx")).toBe("en");
  });

  it("translates, fills placeholders and picks plural forms", () => {
    setLanguage("en");
    expect(t("Version {v}", { v: "1.0" })).toBe("Version 1.0");
    expect(tn(1, "{n} day", "{n} days")).toBe("1 day");
    expect(tn(3, "{n} day", "{n} days")).toBe("3 days");
    setLanguage("ru");
    expect(tn(1, "{n} day", "{n} days")).toMatch(/1/);
    expect(tn(5, "{n} day", "{n} days")).not.toBe(tn(2, "{n} day", "{n} days"));
    setLanguage("en");
  });
});
