import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "../../i18n";
import { useNow } from "../../lib/useNow";
import type { WidgetSize } from "../../settings/schema";
import type { WidgetProps } from "../registry";
import { chooseVerse, verseOptions, type ShownVerse } from "./model";
import { useVerseTexts } from "./texts";

/** Largest text size (in --fs units) per widget size; the text shrinks from here until it fits. */
const MAX_SIZE: Partial<Record<WidgetSize, number>> = { s: 15, m: 17, t: 18, l: 23, w3: 18, w4: 19 };
const MIN_SIZE = 8.5;

/**
 * A Bible verse that changes every day or hour, or stays the one you picked.
 * Laid out like a book (the reference as a heading above the verse) or as a
 * quote (an accent line beside it, the reference below); either can show the
 * verse alone or the reference alone.
 */
export function VerseWidget({ settings, size, options }: WidgetProps) {
  const opts = verseOptions(options);
  // Checks once an hour; the verse only changes at midnight or on the hour.
  const now = useNow(3_600_000);
  const texts = useVerseTexts(opts.version, opts.source !== "mine");
  const verse = chooseVerse(opts, now, size, texts, settings.myVerses);
  const max = (MAX_SIZE[size] ?? 16) * (opts.show === "ref" ? 1.5 : 1);

  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(max);
  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => {
    let live = true;
    void document.fonts?.ready.then(() => live && setFontsReady((n) => n + 1));
    return () => {
      live = false;
    };
  }, []);

  // Largest size that fits, found by halving (about 6 layouts). Runs after each
  // render but only measures when what's shown, the size or the font (the
  // Appearance one or this widget's own from Look) changed.
  const fitted = useRef("");
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !verse) return;
    const css = getComputedStyle(el);
    const key = [verse.text, verse.ref, opts.layout, opts.show, size, css.fontFamily, css.getPropertyValue("--fs"), fontsReady].join("|");
    if (key === fitted.current) return;
    fitted.current = key;
    const fits = (v: number) => {
      el.style.setProperty("--vs", String(v));
      return el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
    };
    let lo = MIN_SIZE;
    let hi = max;
    if (fits(hi)) lo = hi;
    else
      while (hi - lo > 0.25) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid;
        else hi = mid;
      }
    el.style.setProperty("--vs", String(lo));
    setFit(lo);
  });

  if (!verse) {
    return (
      <div className="verse verse-empty">
        <div className="muted small">{opts.source === "mine" ? t("Add your own verses in this widget's options.") : ""}</div>
      </div>
    );
  }
  const vs = { ["--vs" as string]: fit };
  // Only the reference: a heading on its own, in the middle.
  if (opts.show === "ref" || !verse.text) {
    return (
      <div className="verse verse-ref-only">
        <div className="verse-fit" ref={box} style={vs}>
          <Heading verse={verse} version={false} />
        </div>
      </div>
    );
  }
  const withRef = opts.show === "both" && Boolean(verse.ref || verse.version);
  if (opts.layout === "book") {
    return (
      <div className="verse verse-book">
        <div className="verse-fit" ref={box} style={vs}>
          {withRef && <Heading verse={verse} />}
          <p className="verse-words">{verse.text}</p>
        </div>
      </div>
    );
  }
  return <Quote verse={verse} withRef={withRef} box={box} vs={vs} />;
}

/** The reference as a heading, with the translation small beside it (unless `version` is false). */
function Heading({ verse, version = true }: { verse: ShownVerse; version?: boolean }) {
  return (
    <div className="verse-head">
      {verse.ref && <span className="verse-head-ref">{verse.ref}</span>}
      {version && verse.version && <span className="verse-version">{verse.version}</span>}
    </div>
  );
}

/** The verse beside an accent line, the reference below it. */
function Quote({ verse, withRef, box, vs }: { verse: ShownVerse; withRef: boolean; box: React.RefObject<HTMLDivElement | null>; vs: React.CSSProperties }) {
  return (
    <div className="verse verse-quote">
      <div className="verse-text" ref={box} style={vs}>
        <p className="verse-words">{verse.text}</p>
      </div>
      {withRef && (
        <div className="verse-ref">
          {verse.ref && <span className="verse-where">{verse.ref}</span>}
          {verse.version && <span className="verse-version">{verse.version}</span>}
        </div>
      )}
    </div>
  );
}
