/**
 * Combo widget model: up to 4 slots in a row, a column, or a 2x2 grid. Each
 * slot shows a compact version of another widget. Stored in the widget's
 * `options` as flat values (layout, slots "a,b", themes "dark,", separate).
 */
import { msg } from "../../i18n";
import { THEMES, type Theme, type WidgetSize } from "../../settings/schema";

export type ComboLayout = "row" | "column" | "grid";

/** What can go in a slot, and which widget renders it. */
export const SLOT_KINDS = {
  month: { label: msg("This month"), widget: "small-month", options: { offset: 0 } },
  "next-month": { label: msg("Next month"), widget: "small-month", options: { offset: 1 } },
  "next-day": { label: msg("Next day's events"), widget: "next-day", options: {} },
  "up-next": { label: msg("Up next"), widget: "up-next", options: {} },
  "big-date": { label: msg("Big date"), widget: "big-date", options: {} },
  clock: { label: msg("Clock + next event"), widget: "clock-next", options: {} },
  agenda: { label: msg("Upcoming"), widget: "agenda", options: {} },
  timeline: { label: msg("Today timeline"), widget: "timeline", options: {} },
  countdown: { label: msg("Countdown"), widget: "countdown", options: {} },
  "free-time": { label: msg("Free time"), widget: "free-time", options: {} },
  birthdays: { label: msg("Birthdays"), widget: "birthdays", options: {} },
  verse: { label: msg("Verse"), widget: "verse", options: {} },
} as const satisfies Record<string, { label: string; widget: string; options: Record<string, number | string> }>;

export type SlotKind = keyof typeof SLOT_KINDS;
export const SLOT_KIND_LIST = Object.keys(SLOT_KINDS) as SlotKind[];
export const MAX_SLOTS = 4;

export interface ComboConfig {
  layout: ComboLayout;
  slots: SlotKind[];
  /** Separate cards (each with its own background) instead of one shared frame. */
  separate: boolean;
  /** Per-slot theme when separate; "" means the global theme. */
  themes: Array<Theme | "">;
}

export const DEFAULT_COMBO: ComboConfig = { layout: "row", slots: ["month", "next-day"], separate: false, themes: ["", ""] };

type Opts = Record<string, string | number | boolean>;

export function parseCombo(options: Opts): ComboConfig {
  const layout: ComboLayout = options.layout === "column" || options.layout === "grid" ? options.layout : "row";
  const slots = (typeof options.slots === "string" ? options.slots.split(",") : [])
    .map((s) => s.trim())
    .filter((s): s is SlotKind => s in SLOT_KINDS)
    .slice(0, MAX_SLOTS);
  const rawThemes = typeof options.themes === "string" ? options.themes.split(",") : [];
  const finalSlots = slots.length ? slots : [...DEFAULT_COMBO.slots];
  return {
    layout,
    slots: finalSlots,
    separate: options.separate === true,
    themes: finalSlots.map((_, i) => (THEMES.includes(rawThemes[i] as Theme) ? (rawThemes[i] as Theme) : "")),
  };
}

export function serializeCombo(c: ComboConfig): Opts {
  return {
    layout: c.layout,
    slots: c.slots.join(","),
    separate: c.separate,
    themes: c.slots.map((_, i) => c.themes[i] ?? "").join(","),
  };
}

/** Footprint for a layout and slot count. */
export function comboSize(layout: ComboLayout, count: number): WidgetSize {
  const n = Math.max(1, Math.min(MAX_SLOTS, count));
  if (n === 1) return "s";
  if (layout === "grid") return n <= 2 ? "m" : "l";
  if (layout === "column") return (["s", "t", "t3", "t4"] as const)[n - 1];
  return (["s", "m", "w3", "w4"] as const)[n - 1];
}

/** CSS grid placement per slot (1-based lines). In a 3-slot grid the last slot spans the bottom row. */
export function slotAreas(layout: ComboLayout, count: number): Array<{ col: string; row: string }> {
  const n = Math.max(1, Math.min(MAX_SLOTS, count));
  return Array.from({ length: n }, (_, i) => {
    if (layout === "row" || (layout === "grid" && n <= 2)) return { col: `${i + 1}`, row: "1" };
    if (layout === "column") return { col: "1", row: `${i + 1}` };
    if (n === 3 && i === 2) return { col: "1 / span 2", row: "2" };
    return { col: `${(i % 2) + 1}`, row: `${Math.floor(i / 2) + 1}` };
  });
}

/** Moves a slot (and its theme) from one index to another. */
export function moveSlot(c: ComboConfig, from: number, to: number): ComboConfig {
  if (from === to || from < 0 || to < 0 || from >= c.slots.length || to >= c.slots.length) return c;
  const slots = [...c.slots];
  const themes = [...c.themes];
  const [s] = slots.splice(from, 1);
  const [t] = themes.splice(from, 1);
  slots.splice(to, 0, s);
  themes.splice(to, 0, t);
  return { ...c, slots, themes };
}

export interface ComboPreset {
  id: string;
  name: string;
  config: ComboConfig;
}

export const COMBO_PRESETS: ComboPreset[] = [
  { id: "month-next", name: msg("Month + next day"), config: DEFAULT_COMBO },
  { id: "month-next-v", name: msg("Month + next day (vertical)"), config: { ...DEFAULT_COMBO, layout: "column" } },
  { id: "two-months", name: msg("Two months"), config: { layout: "row", slots: ["month", "next-month"], separate: false, themes: ["", ""] } },
  { id: "two-months-v", name: msg("Two months (vertical)"), config: { layout: "column", slots: ["month", "next-month"], separate: false, themes: ["", ""] } },
  { id: "clock-agenda", name: msg("Clock + upcoming"), config: { layout: "row", slots: ["clock", "agenda"], separate: false, themes: ["", ""] } },
  { id: "date-countdown", name: msg("Date + countdown"), config: { layout: "row", slots: ["big-date", "countdown"], separate: true, themes: ["", ""] } },
  { id: "dashboard", name: msg("Dashboard (2×2)"), config: { layout: "grid", slots: ["month", "up-next", "clock", "free-time"], separate: true, themes: ["", "", "", ""] } },
];
