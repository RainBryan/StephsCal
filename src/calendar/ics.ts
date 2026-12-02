/**
 * Parses ICS text and expands it into concrete event occurrences.
 *
 * Handles: recurring events (RRULE/RDATE/EXDATE), moved or edited single
 * occurrences (RECURRENCE-ID), cancelled occurrences, all-day and multi-day
 * events, VTIMEZONE blocks, and TZIDs that only exist as names (IANA or
 * Windows) via Intl.
 */
import { t } from "../i18n";
import ICAL from "ical.js";
import { resolveZone, zonedToDate } from "./timezones";

export interface CalendarEvent {
  /** Unique per occurrence: uid + original start. */
  key: string;
  uid: string;
  calendarId: string;
  title: string;
  location: string | null;
  description: string | null;
  /** Event link from the calendar (URL property), if any. */
  url: string | null;
  start: Date;
  /** Exclusive end. */
  end: Date;
  allDay: boolean;
  recurring: boolean;
  /** The event is marked Free (TRANSP:TRANSPARENT) rather than Busy. */
  free: boolean;
}

export interface ParsedCalendar {
  calendarId: string;
  name: string | null;
  masters: ICAL.Event[];
  singles: ICAL.Event[];
}

const MAX_ITERATIONS = 20000;
const DAY_MS = 86_400_000;

export function parseIcs(text: string, calendarId: string): ParsedCalendar {
  const root = new ICAL.Component(ICAL.parse(text));

  for (const tz of root.getAllSubcomponents("vtimezone")) {
    const tzid = tz.getFirstPropertyValue("tzid");
    if (typeof tzid === "string" && !ICAL.TimezoneService.has(tzid)) {
      try {
        ICAL.TimezoneService.register(tz);
      } catch {
        // A broken VTIMEZONE falls back to resolveZone() below.
      }
    }
  }

  const masters = new Map<string, ICAL.Event>();
  const exceptions: ICAL.Event[] = [];
  const singles: ICAL.Event[] = [];

  for (const comp of root.getAllSubcomponents("vevent")) {
    let ev: ICAL.Event;
    try {
      ev = new ICAL.Event(comp);
    } catch {
      continue;
    }
    if (!ev.startDate) continue;
    if (ev.isRecurrenceException()) exceptions.push(ev);
    else if (ev.isRecurring()) masters.set(ev.uid, ev);
    else singles.push(ev);
  }
  for (const ex of exceptions) {
    const master = masters.get(ex.uid);
    if (master) master.relateException(ex);
    else singles.push(ex); // orphaned override: show it as a one-off
  }

  const rawName = root.getFirstPropertyValue("x-wr-calname");
  return {
    calendarId,
    name: typeof rawName === "string" && rawName.trim() ? rawName.trim() : null,
    masters: [...masters.values()],
    singles,
  };
}

/** Occurrences overlapping [rangeStart, rangeEnd), sorted by start. */
export function occurrences(cal: ParsedCalendar, rangeStart: Date, rangeEnd: Date): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  const from = rangeStart.getTime();
  const to = rangeEnd.getTime();

  for (const ev of cal.singles) {
    const occ = build(cal.calendarId, ev, ev.startDate, ev.endDate, false);
    if (occ && overlaps(occ, from, to)) out.push(occ);
  }

  // Moved occurrences may land in range from slightly outside it.
  const scanUntil = to + 31 * DAY_MS;
  for (const master of cal.masters) {
    const it = master.iterator();
    const masterZone = tzidOf(master);
    for (let i = 0, next = it.next(); next && i < MAX_ITERATIONS; i++, next = it.next()) {
      const originalStart = toDate(next, masterZone);
      if (originalStart.getTime() > scanUntil) break;
      let details;
      try {
        details = master.getOccurrenceDetails(next);
      } catch {
        continue;
      }
      const occ = build(cal.calendarId, details.item, details.startDate, details.endDate, true, originalStart);
      if (occ && overlaps(occ, from, to)) out.push(occ);
    }
  }

  return out.sort((a, b) => a.start.getTime() - b.start.getTime() || a.title.localeCompare(b.title));
}

function overlaps(e: CalendarEvent, from: number, to: number): boolean {
  const s = e.start.getTime();
  const end = Math.max(e.end.getTime(), s + 1); // zero-length events still count at their start
  return s < to && end > from;
}

function build(
  calendarId: string,
  item: ICAL.Event,
  startT: ICAL.Time,
  endT: ICAL.Time | null,
  recurring: boolean,
  originalStart?: Date,
): CalendarEvent | null {
  const status = item.component.getFirstPropertyValue("status");
  if (typeof status === "string" && status.toUpperCase() === "CANCELLED") return null;

  const zone = tzidOf(item);
  const allDay = startT.isDate;
  const start = toDate(startT, zone);
  let end = endT ? toDate(endT, tzidOf(item, "dtend") ?? zone) : null;
  if (!end || end.getTime() < start.getTime()) {
    end = allDay ? addDays(start, 1) : start;
  }
  const title = typeof item.summary === "string" && item.summary.trim() ? item.summary.trim() : t("(No title)");
  const location = typeof item.location === "string" && item.location.trim() ? item.location.trim() : null;
  const description = typeof item.description === "string" && item.description.trim() ? item.description.trim().slice(0, 2000) : null;
  const rawUrl = item.component.getFirstPropertyValue("url");
  const url = typeof rawUrl === "string" && /^https:\/\//i.test(rawUrl) ? rawUrl : null;
  const uid = item.uid || `${title}-${start.getTime()}`;
  const transp = item.component.getFirstPropertyValue("transp");
  const free = typeof transp === "string" && transp.toUpperCase() === "TRANSPARENT";
  return {
    key: `${calendarId}:${uid}:${(originalStart ?? start).getTime()}`,
    uid,
    calendarId,
    title,
    location,
    description,
    url,
    start,
    end,
    allDay,
    recurring,
    free,
  };
}

function tzidOf(ev: ICAL.Event, prop: "dtstart" | "dtend" = "dtstart"): string | null {
  const p = ev.component.getFirstProperty(prop);
  const tzid = p?.getParameter("tzid");
  return typeof tzid === "string" ? tzid : null;
}

/** Converts an ICAL.Time to a JS Date, honouring its zone. */
export function toDate(t: ICAL.Time, tzid: string | null): Date {
  if (t.isDate) return new Date(t.year, t.month - 1, t.day);
  const zone = t.zone;
  if (zone === ICAL.Timezone.utcTimezone || zone?.tzid === "UTC" || zone?.tzid === "Z") {
    return new Date(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second));
  }
  const known = zone && zone.tzid !== "floating" && zone !== ICAL.Timezone.localTimezone;
  if (known) return new Date(t.toUnixTime() * 1000);
  if (tzid) {
    const iana = resolveZone(tzid);
    if (iana) return zonedToDate(t.year, t.month, t.day, t.hour, t.minute, t.second, iana);
  }
  // Floating time: same wall-clock time wherever you are.
  return new Date(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds());
}
