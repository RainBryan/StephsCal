/**
 * Widget registry. A widget renders content only; `WidgetFrame` owns
 * position, theme, scale and edit-mode controls.
 */
import { msg } from "../i18n";
import type { ComponentType } from "react";
import type { CalendarState } from "../calendar/useCalendars";
import type { Decor, Settings, WidgetSize } from "../settings/schema";
import { AgendaWidget } from "./AgendaWidget";
import { BigDateWidget } from "./BigDateWidget";
import { BirthdaysWidget } from "./BirthdaysWidget";
import { ClockNextWidget } from "./ClockNextWidget";
import { ComboWidget } from "./combo/ComboWidget";
import { CountdownWidget } from "./CountdownWidget";
import { FreeTimeWidget } from "./FreeTimeWidget";
import { MonthNextWidget } from "./MonthNextWidget";
import { NextDayWidget } from "./NextDayWidget";
import { SmallMonthWidget } from "./SmallMonthWidget";
import { TimelineWidget } from "./TimelineWidget";
import { TwoMonthsWidget } from "./TwoMonthsWidget";
import { UpNextWidget } from "./UpNextWidget";
import { WeekStripWidget } from "./WeekStripWidget";
import { DaysSinceWidget } from "./DaysSinceWidget";
import { NextHolidayWidget } from "./NextHolidayWidget";
import { PhotoFrameWidget } from "./PhotoFrameWidget";
import { WeekViewWidget } from "./WeekViewWidget";
import { PetWidget } from "./pets/PetWidget";
import { PET_ANIMALS, PET_NAMES } from "./pets/behavior";
import { petHasArt } from "./pets/sheets";
import { StickerWidget } from "./decor/StickerWidget";
import { VerseWidget } from "./verse/VerseWidget";
import { TOPIC_LABELS, VERSE_TOPICS, VERSIONS, VERSION_INFO } from "./verse/catalog";

export type WidgetOptions = Record<string, string | number | boolean>;

export interface WidgetProps {
  settings: Settings;
  calendar: CalendarState;
  size: WidgetSize;
  options: WidgetOptions;
}

type Field =
  | { key: string; label: string; type: "select"; choices: Array<{ value: string | number; label: string }>; default: string | number }
  | { key: string; label: string; type: "text"; placeholder?: string; default: string }
  | { key: string; label: string; type: "date"; default: string }
  | { key: string; label: string; type: "calendar"; default: string }
  /** A folder on this PC, chosen with Windows' folder picker. */
  | { key: string; label: string; type: "folder"; default: string }
  /** A sticker: built in, or one of yours (picked from a grid). */
  | { key: string; label: string; type: "sticker"; default: string }
  /** An angle in degrees, -180 to 180 (a slider). */
  | { key: string; label: string; type: "angle"; default: number }
  /** One verse for the Verse widget, from its chosen verses (a reference or one of yours). */
  | { key: string; label: string; type: "verse"; default: string }
  /** Your own verses: a list to add to and remove from (settings.myVerses, not an option). */
  | { key: string; label: string; type: "my-verses"; default: string };

/** An option; `showIf` hides it unless the widget's other options call for it. */
export type OptionField = Field & { showIf?: (values: WidgetOptions) => boolean };

export interface WidgetDefinition {
  type: string;
  name: string;
  description: string;
  sizes: WidgetSize[];
  defaultSize: WidgetSize;
  component: ComponentType<WidgetProps>;
  options?: OptionField[];
  /** Only used inside combos; not offered in the gallery. */
  hidden?: boolean;
  /** Starts out interactive (clickable) when added. */
  interactive?: boolean;
  /** No card, background or border outside edit mode: just the content on the desktop. */
  bare?: boolean;
  /** The look a new one starts with (changed in the Look panel like any other). */
  decor?: Partial<Decor>;
}

const defs: WidgetDefinition[] = [
  {
    type: "month-next",
    name: msg("Month + next event"),
    description: msg("This month with your next event beside it."),
    sizes: ["m", "t", "l"],
    defaultSize: "m",
    component: MonthNextWidget,
  },
  {
    type: "up-next",
    name: msg("Up next"),
    description: msg("Your next event with a countdown."),
    sizes: ["s", "m"],
    defaultSize: "s",
    component: UpNextWidget,
  },
  {
    type: "big-date",
    name: msg("Big date"),
    description: msg("Today's day and date, large."),
    sizes: ["s"],
    defaultSize: "s",
    component: BigDateWidget,
  },
  {
    type: "week-strip",
    name: msg("Week"),
    description: msg("This week at a glance with today's events."),
    sizes: ["m", "l"],
    defaultSize: "m",
    component: WeekStripWidget,
  },
  {
    type: "countdown",
    name: msg("Countdown"),
    description: msg("Days until an event or date you choose."),
    sizes: ["s", "m"],
    defaultSize: "s",
    component: CountdownWidget,
    options: [
      {
        key: "mode",
        label: msg("Count down to"),
        type: "select",
        choices: [
          { value: "event", label: msg("An event (by name)") },
          { value: "date", label: msg("A date") },
        ],
        default: "event",
      },
      { key: "query", label: msg("Event name contains"), type: "text", placeholder: msg("Thanksgiving"), default: "" },
      { key: "date", label: msg("Date"), type: "date", default: "" },
      { key: "label", label: msg("Label"), type: "text", placeholder: msg("Our trip"), default: "" },
    ],
  },
  {
    type: "clock-next",
    name: msg("Clock + next event"),
    description: msg("The time and date with what's next."),
    sizes: ["s", "m"],
    defaultSize: "s",
    component: ClockNextWidget,
  },
  {
    type: "agenda",
    name: msg("Upcoming"),
    description: msg("Your events grouped by day."),
    sizes: ["m", "t", "l"],
    defaultSize: "l",
    component: AgendaWidget,
    options: [
      {
        key: "days",
        label: msg("Show"),
        type: "select",
        choices: [
          { value: 1, label: msg("Today") },
          { value: 3, label: msg("3 days") },
          { value: 7, label: msg("1 week") },
          { value: 14, label: msg("2 weeks") },
          { value: 31, label: msg("1 month") },
        ],
        default: 7,
      },
    ],
  },
  {
    type: "timeline",
    name: msg("Today"),
    description: msg("Today hour by hour, with the current time."),
    sizes: ["t", "l"],
    defaultSize: "l",
    component: TimelineWidget,
  },
  {
    type: "two-months",
    name: msg("Two months"),
    description: msg("This month and next."),
    sizes: ["m", "t", "l"],
    defaultSize: "m",
    component: TwoMonthsWidget,
  },
  {
    type: "free-time",
    name: msg("Free time"),
    description: msg("How long until your next event."),
    sizes: ["s"],
    defaultSize: "s",
    component: FreeTimeWidget,
  },
  {
    type: "small-month",
    name: msg("Month"),
    description: msg("A month calendar."),
    sizes: ["s", "l"],
    defaultSize: "s",
    component: SmallMonthWidget,
  },
  {
    type: "birthdays",
    name: msg("Birthdays"),
    description: msg("Upcoming birthdays and anniversaries."),
    sizes: ["s", "m"],
    defaultSize: "s",
    component: BirthdaysWidget,
    options: [
      { key: "calendar", label: msg("From calendar"), type: "calendar", default: "" },
      { key: "query", label: msg("Or events named"), type: "text", placeholder: msg("birthday"), default: "birthday" },
    ],
  },
  {
    type: "days-since",
    name: msg("Days together"),
    description: msg("Counts the days since a date you pick, like a wedding or a first date."),
    sizes: ["s", "m"],
    defaultSize: "s",
    component: DaysSinceWidget,
    options: [
      { key: "label", label: msg("Label"), type: "text", placeholder: msg("Together"), default: "" },
      { key: "date", label: msg("Since"), type: "date", default: "" },
    ],
  },
  {
    type: "next-holiday",
    name: msg("Next holiday"),
    description: msg("Days until the next holiday, from your holiday calendars."),
    sizes: ["s", "m"],
    defaultSize: "s",
    component: NextHolidayWidget,
  },
  {
    type: "week-view",
    name: msg("Week view"),
    description: msg("This week hour by hour, with events as blocks."),
    sizes: ["l"],
    defaultSize: "l",
    component: WeekViewWidget,
  },
  {
    type: "photos",
    name: msg("Photo frame"),
    description: msg("Photos from a folder on this PC, changing every few minutes."),
    sizes: ["s", "m", "t", "l"],
    defaultSize: "m",
    component: PhotoFrameWidget,
    options: [
      { key: "folder", label: msg("Folder"), type: "folder", default: "" },
      {
        key: "interval",
        label: msg("Change every"),
        type: "select",
        default: 5,
        choices: [
          { value: 1, label: msg("1 minute") },
          { value: 5, label: msg("5 minutes") },
          { value: 15, label: msg("15 minutes") },
          { value: 30, label: msg("30 minutes") },
          { value: 60, label: msg("Hour") },
        ],
      },
      { key: "order", label: msg("Order"), type: "select", default: "shuffle", choices: [{ value: "shuffle", label: msg("Shuffle") }, { value: "order", label: msg("By name") }] },
      { key: "fit", label: msg("Photo"), type: "select", default: "fill", choices: [{ value: "fill", label: msg("Fill the widget") }, { value: "fit", label: msg("Show all of it") }] },
    ],
  },
  {
    type: "verse",
    name: msg("Verse"),
    description: msg("A Bible verse that changes every day or hour, or one you keep: built-in verses in four free translations, or your own."),
    sizes: ["s", "m", "t", "l", "w3"],
    defaultSize: "m",
    component: VerseWidget,
    decor: { font: "crimson" },
    options: [
      {
        key: "source",
        label: msg("Verses"),
        type: "select",
        default: "love",
        choices: [
          { value: "all", label: msg("All topics") },
          ...VERSE_TOPICS.map((topic) => ({ value: topic, label: TOPIC_LABELS[topic] })),
          { value: "mine", label: msg("My verses") },
        ],
      },
      { key: "myVerses", label: msg("My verses"), type: "my-verses", default: "", showIf: (o) => o.source === "mine" },
      {
        key: "change",
        label: msg("New verse"),
        type: "select",
        default: "day",
        choices: [
          { value: "day", label: msg("Every day") },
          { value: "hour", label: msg("Every hour") },
          { value: "keep", label: msg("Keep one") },
        ],
      },
      { key: "pick", label: msg("Verse"), type: "verse", default: "1CO 13:4-7", showIf: (o) => o.change === "keep" },
      {
        key: "show",
        label: msg("Show"),
        type: "select",
        default: "both",
        choices: [
          { value: "both", label: msg("Verse and reference") },
          { value: "text", label: msg("Verse only") },
          { value: "ref", label: msg("Reference only") },
        ],
      },
      {
        key: "layout",
        label: msg("Layout"),
        type: "select",
        default: "book",
        choices: [
          { value: "book", label: msg("Reference above") },
          { value: "quote", label: msg("Quote with a line") },
        ],
        showIf: (o) => o.show === "both" || o.show === "text",
      },
      {
        key: "version",
        label: msg("Translation"),
        type: "select",
        default: "bsb",
        choices: VERSIONS.map((v) => ({ value: v, label: `${VERSION_INFO[v].name} (${VERSION_INFO[v].short})` })),
        showIf: (o) => o.source !== "mine",
      },
    ],
  },
  {
    type: "pet",
    name: msg("Pet"),
    description: msg("A little panda, otter, cat, Yorkie, Chihuahua or pug that wanders about, naps, plays and follows your pointer for a while. As a row it has the whole width of the screen; as a box it stays inside it."),
    sizes: ["row", "m"],
    defaultSize: "row",
    component: PetWidget,
    interactive: true,
    bare: true,
    options: [
      {
        key: "animal",
        label: msg("Animal"),
        type: "select",
        default: "panda",
        // Only animals whose sprite sheet is in assets/pets.
        choices: PET_ANIMALS.filter(petHasArt).map((a) => ({ value: a, label: PET_NAMES[a] })),
      },
      { key: "name", label: msg("Name"), type: "text", placeholder: "Bao", default: "" },
    ],
  },
  {
    type: "sticker",
    name: msg("Sticker"),
    description: msg("A cute sticker on its own on your desktop: a heart, a bow, a sparkle, or one of your own pictures."),
    sizes: ["s"],
    defaultSize: "s",
    component: StickerWidget,
    bare: true,
    options: [
      { key: "kind", label: msg("Sticker"), type: "sticker", default: "heart" },
      { key: "rotate", label: msg("Turn"), type: "angle", default: 0 },
      {
        key: "size",
        label: msg("Size"),
        type: "select",
        default: "medium",
        choices: [
          { value: "small", label: msg("Small") },
          { value: "medium", label: msg("Medium") },
          { value: "large", label: msg("Large") },
        ],
      },
      {
        key: "twinkle",
        label: msg("Twinkle"),
        type: "select",
        default: "on",
        choices: [
          { value: "on", label: msg("On (sparkles, stars, moon, crown)") },
          { value: "off", label: msg("Off") },
        ],
      },
    ],
  },
  {
    type: "combo",
    name: msg("Combo"),
    description: msg("Up to four widgets in one, side by side, stacked or as a grid."),
    sizes: ["s", "m", "t", "l", "w3", "w4", "t3", "t4"],
    defaultSize: "m",
    component: ComboWidget,
  },
  {
    type: "next-day",
    name: msg("Next day"),
    description: msg("The next day with events."),
    sizes: ["s", "m", "t"],
    defaultSize: "s",
    component: NextDayWidget,
    hidden: true,
  },
];

export const widgetRegistry: Record<string, WidgetDefinition> = Object.fromEntries(defs.map((d) => [d.type, d]));
/** Widgets offered in the gallery (combo is offered separately with presets). */
export const widgetList = defs.filter((d) => !d.hidden && d.type !== "combo");

/** Reads an option with its declared default. */
export function opt<T extends string | number>(def: WidgetDefinition | undefined, options: WidgetOptions, key: string): T {
  const field = def?.options?.find((f) => f.key === key);
  const v = options[key];
  return (v ?? field?.default ?? "") as T;
}
