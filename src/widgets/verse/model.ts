/**
 * Which verse the Verse widget shows: pure functions, tested.
 *
 * Options (all strings): `source` ("all", a topic, or "mine"), `change`
 * ("day", "hour" or "keep"), `pick` (the kept verse: a reference or one of
 * your verses' ids), `version` (a built-in translation), `layout` ("book":
 * the reference as a heading above the verse; "quote": the verse beside an
 * accent line, the reference below) and `show` ("both", "text" or "ref").
 */
import type { MyVerse, WidgetSize } from "../../settings/schema";
import {
  displayRef,
  VERSES,
  VERSE_TOPICS,
  VERSIONS,
  VERSION_INFO,
  type BibleVersion,
  type VerseTopic,
} from "./catalog";

export type VerseSource = "all" | VerseTopic | "mine";
export type VerseChange = "day" | "hour" | "keep";
export type VerseLayout = "book" | "quote";
export type VerseShow = "both" | "text" | "ref";

export interface VerseOptions {
  source: VerseSource;
  change: VerseChange;
  pick: string;
  version: BibleVersion;
  layout: VerseLayout;
  show: VerseShow;
}

export const DEFAULT_VERSE: VerseOptions = {
  source: "love",
  change: "day",
  pick: "1CO 13:4-7",
  version: "bsb",
  layout: "book",
  show: "both",
};

export function verseOptions(
  o: Record<string, string | number | boolean>,
): VerseOptions {
  const source =
    o.source === "all" ||
    o.source === "mine" ||
    (VERSE_TOPICS as readonly unknown[]).includes(o.source)
      ? (o.source as VerseSource)
      : DEFAULT_VERSE.source;
  const change =
    o.change === "hour" || o.change === "keep" || o.change === "day"
      ? o.change
      : DEFAULT_VERSE.change;
  const version = (VERSIONS as readonly unknown[]).includes(o.version)
    ? (o.version as BibleVersion)
    : DEFAULT_VERSE.version;
  const pick =
    typeof o.pick === "string" && o.pick ? o.pick : DEFAULT_VERSE.pick;
  const layout = o.layout === "quote" ? "quote" : "book";
  const show = o.show === "text" || o.show === "ref" ? o.show : "both";
  return { source, change, pick, version, layout, show };
}

/** Built-in references for a source, in catalog order (1 Corinthians 13 reads in order and is part of Love too). */
export function refsFor(source: Exclude<VerseSource, "mine">): string[] {
  return VERSES.filter(([, topic]) => source === "all" || topic === source || (source === "love" && topic === "cor13")).map(([ref]) => ref);
}

/** A time slot that changes at local midnight (day) or on the hour. */
export function verseSlot(now: Date, change: "day" | "hour"): number {
  const day = Math.round(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
  );
  return change === "hour" ? day * 24 + now.getHours() : day;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * The index to show in a list of `n` for a slot. In order when `ordered`
 * (a chapter read through); otherwise a fixed stride that is coprime with
 * `n`, so neighbors in the list don't follow each other and every verse
 * comes up once every `n` slots.
 */
export function rotationIndex(
  slot: number,
  n: number,
  ordered: boolean,
): number {
  if (n <= 0) return -1;
  if (ordered || n < 3) return ((slot % n) + n) % n;
  let step = Math.max(2, Math.round(n * 0.618));
  while (gcd(step, n) !== 1) step++;
  return (((slot * step) % n) + n) % n;
}

/** Longest verse (characters) a size rotates through, so small widgets get short ones. */
export function maxLengthFor(size: WidgetSize): number {
  return size === "s"
    ? 150
    : size === "m" || size === "t" || size === "w3"
      ? 260
      : Infinity;
}

export interface ShownVerse {
  text: string;
  /** "1 Corinthians 13:4–7", or what you typed. */
  ref: string;
  /** "BSB"; empty for your own verses. */
  version: string;
}

/**
 * The verse to show. `texts` is the chosen translation's text by reference
 * (null while it loads). Returns null when there's nothing to show yet.
 */
export function chooseVerse(
  opts: VerseOptions,
  now: Date,
  size: WidgetSize,
  texts: Record<string, string> | null,
  mine: MyVerse[],
): ShownVerse | null {
  if (opts.source === "mine") {
    if (!mine.length) return null;
    const kept =
      opts.change === "keep" ? mine.find((v) => v.id === opts.pick) : undefined;
    const v =
      kept ??
      mine[
        rotationIndex(
          verseSlot(now, opts.change === "hour" ? "hour" : "day"),
          mine.length,
          true,
        )
      ];
    return { text: v.text, ref: v.ref, version: "" };
  }
  if (!texts) return null;
  const short = VERSION_INFO[opts.version].short;
  if (opts.change === "keep" && texts[opts.pick])
    return {
      text: texts[opts.pick],
      ref: displayRef(opts.pick),
      version: short,
    };
  const all = refsFor(opts.source).filter((r) => texts[r]);
  const limit = maxLengthFor(size);
  const fitting = all.filter((r) => texts[r].length <= limit);
  const list = fitting.length ? fitting : all;
  if (!list.length) return null;
  const ref =
    list[
      rotationIndex(
        verseSlot(now, opts.change === "hour" ? "hour" : "day"),
        list.length,
        opts.source === "cor13",
      )
    ];
  return { text: texts[ref], ref: displayRef(ref), version: short };
}
