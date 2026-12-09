/**
 * Loads a translation's verse text (about 50 KB each) only when a Verse
 * widget needs it, and keeps it for the life of the window.
 */
import { useEffect, useState } from "react";
import type { BibleVersion } from "./catalog";

type Texts = Record<string, string>;
const loaders = import.meta.glob<{ default: Texts }>("./data/*.json");
const cache = new Map<BibleVersion, Texts>();

export function loadVerseTexts(version: BibleVersion): Promise<Texts> {
  const hit = cache.get(version);
  if (hit) return Promise.resolve(hit);
  const load = loaders[`./data/${version}.json`];
  if (!load) return Promise.resolve({});
  return load().then((m) => {
    cache.set(version, m.default);
    return m.default;
  });
}

/** The translation's text by reference, or null while it loads. */
export function useVerseTexts(
  version: BibleVersion,
  enabled = true,
): Texts | null {
  const [texts, setTexts] = useState<Texts | null>(
    () => cache.get(version) ?? null,
  );
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setTexts(cache.get(version) ?? null);
    void loadVerseTexts(version).then((t) => live && setTexts(t));
    return () => {
      live = false;
    };
  }, [version, enabled]);
  return enabled ? texts : null;
}
