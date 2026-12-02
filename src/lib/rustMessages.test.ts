import { describe, expect, it } from "vitest";
import { RUST_MESSAGES } from "./rustMessages";

const RUST = import.meta.glob(["../../src-tauri/src/*.rs", "!../../src-tauri/src/i18n.rs"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;

describe("messages from Rust", () => {
  it("lists every sentence the Rust side can show, and nothing it no longer says", () => {
    const found = new Set<string>();
    for (const src of Object.values(RUST)) {
      for (const m of src.matchAll(/"([A-Z][^"{}]*[a-z][^"{}]*[.?])"/g)) found.add(m[1]);
    }
    expect(found.size).toBeGreaterThan(20);
    const listed = new Set<string>(RUST_MESSAGES);
    expect({ missing: [...found].filter((s) => !listed.has(s)), stale: [...listed].filter((s) => !found.has(s)) }).toEqual({ missing: [], stale: [] });
  });
});
