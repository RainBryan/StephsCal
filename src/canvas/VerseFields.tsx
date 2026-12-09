/** The Verse widget's own option fields: pick one verse, and your own verses. */
import { useState } from "react";
import { t } from "../i18n";
import {
  MAX_MY_VERSES,
  MAX_VERSE_REF,
  MAX_VERSE_TEXT,
} from "../settings/schema";
import { Select } from "../ui/Select";
import { displayRef } from "../widgets/verse/catalog";
import { useVerseLibrary } from "../widgets/verse/library";
import { refsFor, verseOptions } from "../widgets/verse/model";
import { useVerseTexts } from "../widgets/verse/texts";
import type { WidgetOptions } from "../widgets/registry";

const preview = (text: string, n = 48) =>
  text.length > n ? `${text.slice(0, n).trimEnd()}…` : text;

/** A list of the verses the widget shows (its topic, or yours), with their first words. */
export function VersePickerField({
  label,
  values,
  value,
  onPick,
}: {
  label: string;
  values: WidgetOptions;
  value: string;
  onPick: (v: string) => void;
}) {
  const opts = verseOptions(values);
  const lib = useVerseLibrary();
  const texts = useVerseTexts(opts.version, opts.source !== "mine");
  const options =
    opts.source === "mine"
      ? lib.mine.map((v) => ({
          value: v.id,
          label: v.ref || preview(v.text, 32),
          hint: v.ref ? preview(v.text) : undefined,
        }))
      : refsFor(opts.source).map((r) => ({
          value: r,
          label: displayRef(r),
          hint: texts?.[r] ? preview(texts[r]) : undefined,
        }));
  if (!options.length)
    return <span className="op-note">{t("Add a verse first.")}</span>;
  const current = options.some((o) => o.value === value)
    ? value
    : options[0].value;
  return (
    <Select
      tone="canvas"
      label={label}
      value={current}
      onChange={onPick}
      options={options}
    />
  );
}

/** Your own verses: add one by pasting its text, or remove one. */
export function MyVersesField({ onAdded }: { onAdded: (id: string) => void }) {
  const lib = useVerseLibrary();
  const [ref, setRef] = useState("");
  const [text, setText] = useState("");
  const full = lib.mine.length >= MAX_MY_VERSES;
  const add = () => {
    if (!text.trim() || full) return;
    onAdded(lib.add(ref, text));
    setRef("");
    setText("");
  };
  return (
    <div className="op-verses">
      {lib.mine.length > 0 && (
        <ul className="op-verse-list">
          {lib.mine.map((v) => (
            <li key={v.id}>
              <span className="op-verse-name" title={v.text}>
                {v.ref || preview(v.text, 30)}
              </span>
              <button
                className="op-verse-remove"
                aria-label={t("Remove")}
                title={t("Remove")}
                onClick={() => lib.remove(v.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        className="text"
        value={ref}
        maxLength={MAX_VERSE_REF}
        placeholder={t("Reference, like John 3:16 (NKJV)")}
        aria-label={t("Reference")}
        onChange={(e) => setRef(e.target.value)}
      />
      <textarea
        className="text op-verse-text"
        value={text}
        maxLength={MAX_VERSE_TEXT}
        rows={4}
        placeholder={t("Paste or type the verse")}
        aria-label={t("Verse text")}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) add();
        }}
      />
      <button
        className="btn-tool"
        disabled={!text.trim() || full}
        onClick={add}
      >
        {t("Add verse")}
      </button>
    </div>
  );
}
