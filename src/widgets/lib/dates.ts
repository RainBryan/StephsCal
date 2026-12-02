/** Pure date helpers shared by widgets. Everything is in local time. */
import { locale, t, tn } from "../../i18n";
import type { CalendarEvent } from "../../calendar/ics";

export const DAY_MS = 86_400_000;

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Whole calendar days from a to b (DST-safe). */
export function daysBetween(a: Date, b: Date): number {
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / DAY_MS);
}

export interface MonthCell {
  date: Date;
  inMonth: boolean;
}

/** 6 rows x 7 days covering `month` (0-11), starting on `weekStartsOn` (0 = Sunday). */
export function monthMatrix(year: number, month: number, weekStartsOn: 0 | 1): MonthCell[][] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() - weekStartsOn + 7) % 7;
  const start = addDays(first, -lead);
  const rows: MonthCell[][] = [];
  for (let r = 0; r < 6; r++) {
    const row: MonthCell[] = [];
    for (let c = 0; c < 7; c++) {
      const date = addDays(start, r * 7 + c);
      row.push({ date, inMonth: date.getMonth() === month });
    }
    rows.push(row);
  }
  // Drop trailing rows that are entirely next month (keeps short months compact).
  while (rows.length > 4 && rows[rows.length - 1].every((c) => !c.inMonth)) rows.pop();
  return rows;
}

/** Narrow weekday labels ("S", "M", …) in the user's locale, starting on weekStartsOn. */
export function weekdayLabels(weekStartsOn: 0 | 1, style: "narrow" | "short" = "narrow"): string[] {
  const fmt = new Intl.DateTimeFormat(locale(), { weekday: style });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2023, 0, 1 + ((i + weekStartsOn) % 7))));
}

/** Events that touch the given local day. */
export function eventsOnDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  const from = startOfDay(day).getTime();
  const to = addDays(day, 1).getTime();
  return events.filter((e) => e.start.getTime() < to && Math.max(e.end.getTime(), e.start.getTime() + 1) > from);
}

/** Set of "y-m-d" keys for days that have at least one event. */
export function busyDays(events: CalendarEvent[]): Set<string> {
  const out = new Set<string>();
  for (const e of events) {
    let d = startOfDay(e.start);
    const last = e.allDay ? addDays(startOfDay(e.end), -1) : startOfDay(new Date(Math.max(e.end.getTime() - 1, e.start.getTime())));
    for (let i = 0; d <= last && i < 62; i++, d = addDays(d, 1)) out.add(dayKey(d));
  }
  return out;
}

export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Upcoming = not finished yet. */
export function upcoming(events: CalendarEvent[], now: Date): CalendarEvent[] {
  return events.filter((e) => e.end.getTime() > now.getTime() || (e.end.getTime() === e.start.getTime() && e.start >= now));
}

/**
 * The day an event belongs to from today's point of view: its start day, or
 * today if it started earlier and is still going (a 3-day trip, an all-day
 * holiday that began at midnight).
 */
export function eventDay(e: CalendarEvent, now: Date): Date {
  const today = startOfDay(now);
  return e.start < today ? today : startOfDay(e.start);
}

/** "Today", "Tomorrow", weekday (within a week) or "Mon, Dec 7". */
export function dayLabel(day: Date, now: Date): string {
  const diff = daysBetween(now, day);
  if (diff === 0) return t("Today");
  if (diff === 1) return t("Tomorrow");
  if (diff === -1) return t("Yesterday");
  if (diff > 1 && diff < 7) return day.toLocaleDateString(locale(), { weekday: "long" });
  return day.toLocaleDateString(locale(), { weekday: "short", month: "short", day: "numeric" });
}

export interface DayGroup {
  day: Date;
  events: CalendarEvent[];
}

/** Upcoming events grouped by day, all-day first, for `days` days from today. */
export function groupByDay(events: CalendarEvent[], now: Date, days: number): DayGroup[] {
  const groups: DayGroup[] = [];
  const list = upcoming(events, now);
  for (let i = 0; i < days; i++) {
    const day = addDays(now, i);
    const onDay = eventsOnDay(list, day).sort(
      (a, b) => Number(b.allDay) - Number(a.allDay) || a.start.getTime() - b.start.getTime(),
    );
    if (onDay.length) groups.push({ day, events: onDay });
  }
  return groups;
}

export type FreeState =
  | { kind: "busy"; until: Date; title: string }
  | { kind: "free-until"; until: Date; minutes: number }
  | { kind: "free-day" };

/**
 * Free/busy right now, looking only at the rest of today's timed events.
 * Events marked Free in the calendar don't make you busy.
 */
export function freeTime(events: CalendarEvent[], now: Date): FreeState {
  const end = addDays(startOfDay(now), 1);
  const timed = events
    .filter((e) => !e.allDay && !e.free && e.end > now && e.start < end)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const current = timed.filter((e) => e.start <= now);
  if (current.length) {
    // Busy until the end of back-to-back/overlapping events.
    let until = new Date(Math.max(...current.map((e) => e.end.getTime())));
    for (const e of timed) {
      if (e.start <= until && e.end > until) until = e.end;
    }
    const title = current.sort((a, b) => b.start.getTime() - a.start.getTime())[0].title;
    return { kind: "busy", until, title };
  }
  const next = timed[0];
  if (!next) return { kind: "free-day" };
  return { kind: "free-until", until: next.start, minutes: Math.round((next.start.getTime() - now.getTime()) / 60_000) };
}

/** "45 min", "2 hr", "2 hr 49 min". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return t("{n} min", { n: Math.max(0, minutes) });
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? t("{h} hr {m} min", { h, m }) : t("{n} hr", { n: h });
}

/** "in 19 min", "in 2 hr", "now". */
export function relativeStart(start: Date, now: Date): string {
  const min = Math.round((start.getTime() - now.getTime()) / 60_000);
  if (min <= 0) return t("now");
  if (min < 60) return t("in {time}", { time: t("{n} min", { n: min }) });
  if (min < 24 * 60) return t("in {time}", { time: formatDuration(Math.round(min / 15) * 15) });
  return "";
}

export interface TimelineItem {
  event: CalendarEvent;
  /** Minutes from the start of the day. */
  top: number;
  height: number;
  column: number;
  columns: number;
}

/** Lays out today's timed events into side-by-side columns where they overlap. */
export function timelineLayout(events: CalendarEvent[], day: Date): TimelineItem[] {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = addDays(day, 1).getTime();
  const timed = events
    .filter((e) => !e.allDay && e.start.getTime() < dayEnd && e.end.getTime() > dayStart)
    .sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime());

  const items: TimelineItem[] = [];
  let cluster: TimelineItem[] = [];
  let clusterEnd = -Infinity;
  let colEnds: number[] = [];

  const flush = () => {
    const n = Math.max(1, colEnds.length);
    for (const it of cluster) it.columns = n;
    items.push(...cluster);
    cluster = [];
    colEnds = [];
  };

  for (const e of timed) {
    const s = Math.max(e.start.getTime(), dayStart);
    const en = Math.max(Math.min(e.end.getTime(), dayEnd), s + 15 * 60_000);
    if (s >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    let col = colEnds.findIndex((end) => end <= s);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(en);
    } else colEnds[col] = en;
    clusterEnd = Math.max(clusterEnd, en);
    cluster.push({ event: e, top: (s - dayStart) / 60_000, height: (en - s) / 60_000, column: col, columns: 1 });
  }
  flush();
  return items;
}

/** Finds the next event whose title matches (case-insensitive), or null. */
export function findEvent(events: CalendarEvent[], now: Date, query: string): CalendarEvent | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  return upcoming(events, now).find((e) => e.title.toLowerCase().includes(q)) ?? null;
}

/** Calendar ids with events on each day ("y-m-d" key), in first-seen order. */
export function dayCalendars(events: CalendarEvent[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const e of events) {
    let d = startOfDay(e.start);
    const last = e.allDay ? addDays(startOfDay(e.end), -1) : startOfDay(new Date(Math.max(e.end.getTime() - 1, e.start.getTime())));
    for (let i = 0; d <= last && i < 62; i++, d = addDays(d, 1)) {
      const k = dayKey(d);
      const list = out.get(k) ?? [];
      if (!list.includes(e.calendarId)) list.push(e.calendarId);
      out.set(k, list);
    }
  }
  return out;
}

/** ISO 8601 week number (weeks start Monday; week 1 contains Jan 4). */
export function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
}

export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

// ---------------------------------------------------------------------------
// Days together / days since
// ---------------------------------------------------------------------------

/** `d` plus whole months, kept inside short months (Jan 31 + 1 month = Feb 28/29). */
function addMonthsClamped(d: Date, months: number): Date {
  const y = d.getFullYear();
  const m = d.getMonth() + months;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(d.getDate(), last));
}

/** Whole years, months and days from `from` to `to` (calendar-aware). */
export function elapsedParts(from: Date, to: Date): { years: number; months: number; days: number } {
  const a = startOfDay(from);
  const b = startOfDay(to);
  if (b <= a) return { years: 0, months: 0, days: 0 };
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (addMonthsClamped(a, months) > b) months -= 1;
  const days = daysBetween(addMonthsClamped(a, months), b);
  return { years: Math.floor(months / 12), months: months % 12, days };
}

/** "3 years, 5 months, 2 days" (zero parts left out). */
export function formatElapsed(p: { years: number; months: number; days: number }): string {
  const parts = [
    p.years ? tn(p.years, "{n} year", "{n} years") : "",
    p.months ? tn(p.months, "{n} month", "{n} months") : "",
    p.days ? tn(p.days, "{n} day", "{n} days") : "",
  ];
  return parts.filter(Boolean).join(", ") || tn(0, "{n} day", "{n} days");
}

/** The next round number of days: every 100 below 1,000, then every 500. */
export function nextMilestone(days: number): number {
  const step = days < 1000 ? 100 : 500;
  return (Math.floor(days / step) + 1) * step;
}

/** The next yearly anniversary of `from` on or after today (Feb 29 falls on Feb 28). */
export function nextAnniversary(from: Date, now: Date): Date {
  const today = startOfDay(now);
  const on = (year: number) => {
    const d = new Date(year, from.getMonth(), from.getDate());
    return d.getMonth() === from.getMonth() ? d : new Date(year, from.getMonth() + 1, 0);
  };
  const thisYear = on(today.getFullYear());
  return thisYear >= today ? thisYear : on(today.getFullYear() + 1);
}

// ---------------------------------------------------------------------------
// Week view
// ---------------------------------------------------------------------------

/**
 * Hours to show in the week view: the working day (8 to 18) stretched to
 * fit every timed event in the week, at least 8 hours.
 */
export function weekHourRange(events: CalendarEvent[], days: Date[]): { start: number; end: number } {
  let start = 8;
  let end = 18;
  const from = startOfDay(days[0]).getTime();
  const to = addDays(days[days.length - 1], 1).getTime();
  for (const e of events) {
    if (e.allDay || e.end.getTime() <= from || e.start.getTime() >= to) continue;
    const s = Math.max(e.start.getTime(), startOfDay(e.start).getTime());
    const sh = new Date(s).getHours();
    const en = new Date(Math.min(e.end.getTime(), addDays(startOfDay(e.start), 1).getTime()));
    const eh = sameDay(en, e.start) ? en.getHours() + (en.getMinutes() > 0 ? 1 : 0) : 24;
    start = Math.min(start, sh);
    end = Math.max(end, eh);
  }
  if (end - start < 8) end = Math.min(24, start + 8);
  return { start, end };
}
