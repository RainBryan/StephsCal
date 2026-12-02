import { describe, expect, it } from "vitest";
import { occurrences, parseIcs } from "./ics";
import { resolveZone, zonedToDate } from "./timezones";

// All data here is made up.
const ICS = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Test//EN",
  "X-WR-CALNAME:Test calendar",
  "BEGIN:VTIMEZONE",
  "TZID:America/New_York",
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:-0500",
  "TZOFFSETTO:-0400",
  "TZNAME:EDT",
  "DTSTART:19700308T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:-0400",
  "TZOFFSETTO:-0500",
  "TZNAME:EST",
  "DTSTART:19701101T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
  // Weekly across the Nov 1 DST change, one skipped, one moved.
  "BEGIN:VEVENT",
  "UID:standup@test",
  "SUMMARY:Team standup",
  "DTSTART;TZID=America/New_York:20261019T090000",
  "DTEND;TZID=America/New_York:20261019T091500",
  "RRULE:FREQ=WEEKLY;COUNT=6",
  "EXDATE;TZID=America/New_York:20261026T090000",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:standup@test",
  "RECURRENCE-ID;TZID=America/New_York:20261102T090000",
  "SUMMARY:Team standup (moved)",
  "DTSTART;TZID=America/New_York:20261102T100000",
  "DTEND;TZID=America/New_York:20261102T101500",
  "END:VEVENT",
  // Multi-day all-day event (DTEND is exclusive).
  "BEGIN:VEVENT",
  "UID:trip@test",
  "SUMMARY:Family trip",
  "DTSTART;VALUE=DATE:20261126",
  "DTEND;VALUE=DATE:20261129",
  "END:VEVENT",
  // UTC time with a folded, escaped location.
  "BEGIN:VEVENT",
  "UID:coffee@test",
  "SUMMARY:Coffee with Alex",
  "LOCATION:Corner Cafe\\, 1 Main St",
  "DTSTART:20261120T200000Z",
  "DTEND:20261120T210000Z",
  "END:VEVENT",
  // Cancelled: must not show.
  "BEGIN:VEVENT",
  "UID:cancelled@test",
  "SUMMARY:Cancelled thing",
  "STATUS:CANCELLED",
  "DTSTART:20261120T180000Z",
  "DTEND:20261120T190000Z",
  "END:VEVENT",
  // Outlook-style Windows zone name with no VTIMEZONE.
  "BEGIN:VEVENT",
  "UID:outlook@test",
  "SUMMARY:Dentist",
  "DTSTART;TZID=Pacific Standard Time:20261121T100000",
  "DTEND;TZID=Pacific Standard Time:20261121T110000",
  "END:VEVENT",
  // Old daily series; only recent days should appear.
  "BEGIN:VEVENT",
  "UID:daily@test",
  "SUMMARY:Walk the dog",
  "DTSTART:20160101T150000Z",
  "DURATION:PT30M",
  "RRULE:FREQ=DAILY",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

const iso = (d: Date) => d.toISOString();

describe("parseIcs + occurrences", () => {
  const cal = parseIcs(ICS, "cal1");
  const all = occurrences(cal, new Date("2026-10-01T00:00:00Z"), new Date("2026-12-31T00:00:00Z"));
  const titled = (t: string) => all.filter((e) => e.title === t);

  it("reads the calendar name", () => {
    expect(cal.name).toBe("Test calendar");
  });

  it("expands weekly events across a DST change, with EXDATE and a moved occurrence", () => {
    const standups = all.filter((e) => e.uid === "standup@test");
    expect(standups.map((e) => iso(e.start))).toEqual([
      "2026-10-19T13:00:00.000Z", // 9:00 EDT
      // 26 Oct skipped by EXDATE
      "2026-11-02T15:00:00.000Z", // moved to 10:00 EST
      "2026-11-09T14:00:00.000Z", // 9:00 EST
      "2026-11-16T14:00:00.000Z",
      "2026-11-23T14:00:00.000Z",
    ]);
    expect(standups[1].title).toBe("Team standup (moved)");
    expect(standups.every((e) => e.recurring)).toBe(true);
    expect(standups[0].end.getTime() - standups[0].start.getTime()).toBe(15 * 60_000);
  });

  it("keeps all-day events on local dates with an exclusive end", () => {
    const [trip] = titled("Family trip");
    expect(trip.allDay).toBe(true);
    expect([trip.start.getFullYear(), trip.start.getMonth(), trip.start.getDate(), trip.start.getHours()]).toEqual([2026, 10, 26, 0]);
    expect(trip.end.getDate()).toBe(29);
  });

  it("handles UTC times and unescapes text", () => {
    const [coffee] = titled("Coffee with Alex");
    expect(iso(coffee.start)).toBe("2026-11-20T20:00:00.000Z");
    expect(coffee.location).toBe("Corner Cafe, 1 Main St");
  });

  it("drops cancelled events", () => {
    expect(titled("Cancelled thing")).toHaveLength(0);
  });

  it("resolves Windows zone names without a VTIMEZONE", () => {
    const [dentist] = titled("Dentist");
    expect(iso(dentist.start)).toBe("2026-11-21T18:00:00.000Z"); // 10:00 PST
  });

  it("only returns occurrences inside the range, even for old series", () => {
    const walks = occurrences(cal, new Date("2026-11-19T00:00:00Z"), new Date("2026-11-22T00:00:00Z")).filter(
      (e) => e.uid === "daily@test",
    );
    expect(walks.map((e) => iso(e.start))).toEqual([
      "2026-11-19T15:00:00.000Z",
      "2026-11-20T15:00:00.000Z",
      "2026-11-21T15:00:00.000Z",
    ]);
    expect(walks[0].end.getTime() - walks[0].start.getTime()).toBe(30 * 60_000);
  });

  it("returns events sorted by start with unique keys", () => {
    const times = all.map((e) => e.start.getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(new Set(all.map((e) => e.key)).size).toBe(all.length);
  });

  it("throws on text that isn't a calendar", () => {
    expect(() => parseIcs("<html>nope</html>", "x")).toThrow();
  });
});

describe("timezones", () => {
  it("maps names to IANA zones", () => {
    expect(resolveZone("Pacific Standard Time")).toBe("America/Los_Angeles");
    expect(resolveZone("Europe/Paris")).toBe("Europe/Paris");
    expect(resolveZone("/mozilla.org/20050126_1/America/Chicago")).toBe("America/Chicago");
    expect(resolveZone("Not/AZone")).toBeNull();
  });

  it("converts wall time on both sides of DST", () => {
    expect(zonedToDate(2026, 7, 1, 9, 0, 0, "America/New_York").toISOString()).toBe("2026-07-01T13:00:00.000Z");
    expect(zonedToDate(2026, 12, 1, 9, 0, 0, "America/New_York").toISOString()).toBe("2026-12-01T14:00:00.000Z");
    expect(zonedToDate(2026, 6, 1, 9, 0, 0, "Asia/Kolkata").toISOString()).toBe("2026-06-01T03:30:00.000Z");
  });
});
