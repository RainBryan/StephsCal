/**
 * Made-up calendars and events for the developer preview and README
 * screenshots. Everything here is fake on purpose: never put real names,
 * links or events in this file.
 */
import type { CalendarEvent } from "../calendar/ics";
import type { CalendarState } from "../calendar/useCalendars";
import type { CalendarRef } from "../settings/schema";

export const SAMPLE_CALENDARS: CalendarRef[] = [
  { id: "a", name: "Personal", color: "#5a9fd8", enabled: true, refreshMinutes: null, provider: "google", holiday: null },
  { id: "b", name: "Family", color: "#5cc6a0", enabled: true, refreshMinutes: null, provider: "google", holiday: null },
  { id: "c", name: "Work", color: "#afa9ec", enabled: true, refreshMinutes: 30, provider: "outlook", holiday: null },
  { id: "d", name: "Birthdays", color: "#f0997b", enabled: true, refreshMinutes: 60, provider: "ics", holiday: null },
  { id: "e", name: "Holidays", color: "#e5707e", enabled: true, refreshMinutes: 1440, provider: "google", holiday: "en.usa" },
];

/** Options so option-driven widgets have something to show in previews. */
export const SAMPLE_OPTIONS: Record<string, Record<string, string | number>> = {
  "days-since": { label: "Together", date: "2021-06-04" },
  photos: { folder: "Sample photos", interval: 1 },
  pet: { animal: "cat", name: "Mochi" },
};

/** A soft gradient "photo" for previews (no real pictures in the repo). */
export function samplePhotoUrl(name: string): string {
  const hues: Record<string, [number, number]> = { "lake.jpg": [200, 160], "sunset.jpg": [20, 330], "forest.jpg": [120, 80] };
  const [a, b] = hues[name] ?? [260, 300];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${a},55%,62%)"/><stop offset="1" stop-color="hsl(${b},55%,38%)"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><circle cx="300" cy="80" r="38" fill="rgba(255,255,255,0.55)"/><path d="M0 230 L110 150 L200 215 L290 140 L400 220 L400 300 L0 300Z" fill="rgba(0,0,0,0.28)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Events relative to now, so every widget always has something to show. */
export function sampleEvents(now = new Date()): CalendarEvent[] {
  const d = (days: number, h: number, m = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, h, m);
  const day = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  // Before 7 AM (like the README screenshots' 12:05 AM) the day's events start at 8:30.
  const h = now.getHours() < 7 ? 8 : now.getHours();
  const list: Array<[string, Date, Date, string, boolean, string | null]> = [
    ["Team standup", d(0, h, 30), d(0, h, 45), "a", false, null],
    ["Lunch with Sam", d(0, h + 2, 30), d(0, h + 3, 30), "b", false, "Corner Cafe"],
    ["Dentist", d(0, h + 4), d(0, h + 5), "a", false, "12 Main St"],
    ["Design review", d(0, h + 4, 30), d(0, h + 5, 30), "c", false, null],
    ["Coffee with Alex", d(1, 12), d(1, 14), "a", false, "Corner Cafe"],
    ["Movie night", d(1, 19, 30), d(1, 22), "c", false, null],
    ["Jordan's birthday", day(2), day(3), "d", true, null],
    ["Yoga", d(3, 8), d(3, 9), "b", false, null],
    ["Book club", d(3, 18), d(3, 19), "c", false, null],
    ["Family trip", day(7), day(10), "b", true, null],
    ["Mom's birthday", day(15), day(16), "d", true, null],
    ["Concert", d(18, 20), d(18, 23), "c", false, null],
    ["Harvest Day", day(5), day(6), "e", true, null],
    ["New Year's Day", day(12), day(13), "e", true, null],
    ["Spring Festival", day(30), day(31), "e", true, null],
  ];
  return list
    .map(([title, start, end, calendarId, allDay, location], i) => ({
      key: `k${i}`,
      uid: `u${i}`,
      calendarId,
      title,
      location,
      description: i === 1 ? "Booth by the window. Bring the book." : null,
      url: null,
      start,
      end,
      allDay,
      recurring: false,
      free: title === "Yoga" || title === "Family trip",
    }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export const sampleCalendar = (): CalendarState => ({
  events: sampleEvents(),
  colors: Object.fromEntries(SAMPLE_CALENDARS.map((c) => [c.id, c.color])),
  hasCalendars: true,
  loading: false,
  statuses: {},
  parseErrors: {},
});

const two = (n: number) => String(n).padStart(2, "0");
const icsDate = (d: Date) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`;
const icsTime = (d: Date) => `${icsDate(d)}T${two(d.getHours())}${two(d.getMinutes())}00`;

/** The sample events of one calendar as ICS text (what Rust would download). */
export function sampleIcs(calendarId: string): string {
  const cal = SAMPLE_CALENDARS.find((c) => c.id === calendarId);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//StephsCal//Sample//EN", `X-WR-CALNAME:${cal?.name ?? "Sample"}`];
  for (const e of sampleEvents().filter((x) => x.calendarId === calendarId)) {
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@sample.invalid`, `DTSTAMP:${icsTime(new Date())}`);
    if (e.allDay) lines.push(`DTSTART;VALUE=DATE:${icsDate(e.start)}`, `DTEND;VALUE=DATE:${icsDate(e.end)}`);
    else lines.push(`DTSTART:${icsTime(e.start)}`, `DTEND:${icsTime(e.end)}`);
    lines.push(`SUMMARY:${e.title}`);
    if (e.location) lines.push(`LOCATION:${e.location}`);
    if (e.description) lines.push(`DESCRIPTION:${e.description}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
