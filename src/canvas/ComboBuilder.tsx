import { msg, t } from "../i18n";
import { useState } from "react";
import { THEMES, type Theme, type WidgetSize } from "../settings/schema";
import {
  comboSize,
  MAX_SLOTS,
  moveSlot,
  parseCombo,
  serializeCombo,
  SLOT_KIND_LIST,
  SLOT_KINDS,
  type ComboConfig,
  type ComboLayout,
  type SlotKind,
} from "../widgets/combo/model";
import type { WidgetOptions } from "../widgets/registry";
import { Select } from "../ui/Select";

interface Props {
  values: WidgetOptions;
  /** Extra classes from the frame: " left" and/or " up". */
  placement: string;
  onChange: (options: WidgetOptions, size: WidgetSize) => void;
  onClose: () => void;
}

const THEME_LABEL: Record<Theme, string> = {
  dark: msg("Dark"),
  midnight: msg("Midnight"),
  glass: msg("Glass"),
  frost: msg("Frost"),
  paper: msg("Paper"),
  solid: msg("Solid color"),
  minimal: msg("Minimal"),
  system: msg("Match Windows"),
};

/** Edit-mode panel for a combo: layout, slots (reorder by drag or arrows), cards and per-slot theme. */
export function ComboBuilder({ values, placement, onChange, onClose }: Props) {
  const combo = parseCombo(values);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const apply = (next: ComboConfig) => onChange(serializeCombo(next), comboSize(next.layout, next.slots.length));

  const setLayout = (layout: ComboLayout) => apply({ ...combo, layout });
  const setSlot = (i: number, kind: SlotKind) => apply({ ...combo, slots: combo.slots.map((s, j) => (j === i ? kind : s)) });
  const setTheme = (i: number, theme: Theme | "") =>
    apply({ ...combo, themes: combo.slots.map((_, j) => (j === i ? theme : (combo.themes[j] ?? ""))) });
  const remove = (i: number) =>
    apply({ ...combo, slots: combo.slots.filter((_, j) => j !== i), themes: combo.themes.filter((_, j) => j !== i) });
  const add = () => {
    const unused = SLOT_KIND_LIST.find((k) => !combo.slots.includes(k)) ?? "up-next";
    apply({ ...combo, slots: [...combo.slots, unused], themes: [...combo.themes, ""] });
  };

  return (
    <div className={`options-panel combo-builder${placement}`} role="dialog" aria-label={t("Combo options")}>
      <div className="op-field">
        <span>{t("Layout")}</span>
        <div className="seg wide" role="radiogroup" aria-label={t("Layout")}>
          {(["row", "column", "grid"] as const).map((l) => (
            <button key={l} role="radio" aria-checked={combo.layout === l} className={combo.layout === l ? "on" : ""} onClick={() => setLayout(l)}>
              {l === "row" ? t("Side by side") : l === "column" ? t("Stacked") : t("Grid")}
            </button>
          ))}
        </div>
      </div>

      <div className="op-field">
        <span>{t("Slots (drag to reorder)")}</span>
        <ol className="slot-list">
          {combo.slots.map((kind, i) => (
            <li
              key={`${kind}-${i}`}
              className={`slot-item${dragFrom === i ? " dragging" : ""}`}
              draggable
              onDragStart={(e) => {
                setDragFrom(i);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom !== null) apply(moveSlot(combo, dragFrom, i));
                setDragFrom(null);
              }}
              onDragEnd={() => setDragFrom(null)}
            >
              <span className="drag-handle" aria-hidden="true">
                ⋮⋮
              </span>
              <Select
                tone="canvas"
                label={t("Slot {n}", { n: i + 1 })}
                value={kind}
                onChange={(v) => setSlot(i, v as SlotKind)}
                options={SLOT_KIND_LIST.map((k) => ({ value: k as string, label: t(SLOT_KINDS[k].label) }))}
              />
              <button className="bar-btn" aria-label={t("Move up")} disabled={i === 0} onClick={() => apply(moveSlot(combo, i, i - 1))}>
                ↑
              </button>
              <button
                className="bar-btn"
                aria-label={t("Move down")}
                disabled={i === combo.slots.length - 1}
                onClick={() => apply(moveSlot(combo, i, i + 1))}
              >
                ↓
              </button>
              <button className="bar-btn" aria-label={t("Remove slot")} disabled={combo.slots.length === 1} onClick={() => remove(i)}>
                ×
              </button>
              {combo.separate && (
                <Select
                  tone="canvas"
                  className="slot-theme"
                  label={t("Slot {n} style", { n: i + 1 })}
                  value={(combo.themes[i] ?? "") as string}
                  onChange={(v) => setTheme(i, v as Theme | "")}
                  options={[{ value: "", label: t("Same as other widgets") }, ...THEMES.map((th) => ({ value: th as string, label: t(THEME_LABEL[th]) }))]}
                />
              )}
            </li>
          ))}
        </ol>
        <div className="builder-actions">
          {combo.slots.length < MAX_SLOTS && (
            <button className="btn-tool" onClick={add}>
              {t("+ Add slot")}
            </button>
          )}
          {combo.slots.length === 2 && (
            <button className="btn-tool" onClick={() => apply(moveSlot(combo, 0, 1))}>
              {t("⇄ Swap")}
            </button>
          )}
        </div>
      </div>

      <label className="op-check">
        <input type="checkbox" checked={combo.separate} onChange={(e) => apply({ ...combo, separate: e.target.checked })} />
        <span>{t("Separate cards (each slot can have its own style)")}</span>
      </label>

      <button className="btn-primary small" onClick={onClose}>
        {t("Done")}
      </button>
    </div>
  );
}
