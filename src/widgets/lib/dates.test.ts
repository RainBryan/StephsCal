import { describe, expect, it } from "vitest";
import type { CalendarEvent } from "../../calendar/ics";
import {
  busyDays,
  dayCalendars,
  isoWeek,
  dayKey,
  dayLabel,
  daysBetween,
  elapsedParts,
  eventDay,
  formatElapsed,
  nextAnniversary,
  nextMilestone,
  weekHourRange,
  findEvent,
  formatDuration,
  freeTime,
  groupByDay,
  monthMatrix,
  relativeStart,
  timelineLayout,
  upcoming,
} from "./dates";

let n = 0;
function ev(title: string, start: Date, end: Date, allDay = false): CalendarEvent {
  return { key: `k${n++}`, uid: title, calendarId: "c", title, location: null, description: null, url: null, start, end, allDay, recurring: false, free: false };
}
const at = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m); // November 2026

describe("monthMatrix", () => {
  it("starts on the chosen weekday and covers the month", () => {
    const sun = monthMatrix(2026, 10, 0);
    expect(sun[0][0].date.getDay()).toBe(0);
    expect(sun[0][0].date.getDate()).toBe(1); // Nov 1 2026 is a Sunday
    expect(sun.flat().filter((c) => c.inMonth)).toHaveLength(30);
    const mon = monthMatrix(2026, 10, 1);
    expect(mon[0][0].date.getDay()).toBe(1);
    expect(mon[0][0].inMonth).toBe(false);
  });
  it("drops an all-next-month trailing row", () => {
    expect(monthMatrix(2026, 1, 0)).toHaveLength(4); // Feb 2026 fits exactly in 4 rows
  });
});

describe("day helpers", () => {
  it("counts days across DST", () => {
    expect(daysBetween(at(1, 12), at(2, 12))).toBe(1);
    expect(daysBetween(new Date(2026, 2, 7), new Date(2026, 2, 9))).toBe(2);
  });
  it("labels days", () => {
    const now = at(19, 9);
    expect(dayLabel(at(19, 20), now)).toBe("Today");
    expect(dayLabel(at(20, 1), now)).toBe("Tomorrow");
  });
  it("marks every day of multi-day events as busy", () => {
    const days = busyDays([ev("Trip", new Date(2026, 10, 26), new Date(2026, 10, 29), true)]);
    expect([...days]).toEqual([26, 27, 28].map((d) => dayKey(new Date(2026, 10, d))));
  });
});

describe("groupByDay and upcoming", () => {
  const now = at(19, 12);
  const list = [
    ev("Done", at(19, 8), at(19, 9)),
    ev("Lunch", at(19, 12, 30), at(19, 13)),
    ev("Holiday", new Date(2026, 10, 19), new Date(2026, 10, 20), true),
    ev("Tomorrow thing", at(20, 10), at(20, 11)),
  ];
  it("skips finished events", () => {
    expect(upcoming(list, now).map((e) => e.title)).not.toContain("Done");
  });
  it("groups by day with all-day first", () => {
    const g = groupByDay(list, now, 7);
    expect(g.map((x) => x.events.map((e) => e.title))).toEqual([["Holiday", "Lunch"], ["Tomorrow thing"]]);
  });
});

describe("freeTime", () => {
  it("is free until the next event", () => {
    expect(freeTime([ev("A", at(19, 12, 30), at(19, 13))], at(19, 9, 41))).toEqual({
      kind: "free-until",
      until: at(19, 12, 30),
      minutes: 169,
    });
  });
  it("is busy through back-to-back events", () => {
    const s = freeTime([ev("A", at(19, 9), at(19, 10)), ev("B", at(19, 10), at(19, 11))], at(19, 9, 30));
    expect(s).toMatchObject({ kind: "busy", until: at(19, 11), title: "A" });
  });
  it("ignores all-day events", () => {
    expect(freeTime([ev("Holiday", new Date(2026, 10, 19), new Date(2026, 10, 20), true)], at(19, 9))).toEqual({
      kind: "free-day",
    });
  });
});

describe("timelineLayout", () => {
  it("puts overlapping events side by side", () => {
    const items = timelineLayout(
      [ev("A", at(19, 9), at(19, 10)), ev("B", at(19, 9, 30), at(19, 11)), ev("C", at(19, 12), at(19, 13))],
      at(19, 0),
    );
    const byTitle = Object.fromEntries(items.map((i) => [i.event.title, i]));
    expect(byTitle.A).toMatchObject({ top: 540, height: 60, column: 0, columns: 2 });
    expect(byTitle.B).toMatchObject({ column: 1, columns: 2 });
    expect(byTitle.C).toMatchObject({ column: 0, columns: 1 });
  });
  it("clips events that cross midnight and gives tiny events a minimum height", () => {
    const items = timelineLayout([ev("Late", at(18, 23), at(19, 1)), ev("Ping", at(19, 8), at(19, 8))], at(19, 0));
    expect(items[0]).toMatchObject({ top: 0, height: 60 });
    expect(items[1].height).toBe(15);
  });
});

describe("formatting", () => {
  it("formats durations and relative starts", () => {
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(120)).toBe("2 hr");
    expect(formatDuration(169)).toBe("2 hr 49 min");
    expect(relativeStart(at(19, 10), at(19, 9, 41))).toBe("in 19 min");
    expect(relativeStart(at(19, 9), at(19, 9, 41))).toBe("now");
  });
  it("finds events by title", () => {
    const list = [ev("Thanksgiving", new Date(2026, 10, 26), new Date(2026, 10, 27), true)];
    expect(findEvent(list, at(19, 9), "thanks")?.title).toBe("Thanksgiving");
    expect(findEvent(list, at(19, 9), "")).toBeNull();
  });
});

describe("month helpers", () => {
  it("computes ISO week numbers", () => {
    expect(isoWeek(new Date(2026, 0, 1))).toBe(1);
    expect(isoWeek(new Date(2026, 10, 19))).toBe(47);
    expect(isoWeek(new Date(2027, 0, 1))).toBe(53); // 2026 has 53 ISO weeks
  });
  it("lists calendars per day without duplicates", () => {
    const a = ev("A", at(19, 9), at(19, 10));
    const b = { ...ev("B", at(19, 11), at(19, 12)), calendarId: "other" };
    const c = ev("C", at(19, 13), at(19, 14));
    expect(dayCalendars([a, b, c]).get(dayKey(at(19, 0)))).toEqual(["c", "other"]);
  });
});

describe("freeTime, rest of today", () => {
  it("ignores tomorrow's events and events marked Free", () => {
    const tomorrow = ev("Early meeting", at(20, 8), at(20, 9));
    expect(freeTime([tomorrow], at(19, 23))).toEqual({ kind: "free-day" });
    const lunch = { ...ev("Lunch", at(19, 12), at(19, 13)), free: true };
    expect(freeTime([lunch], at(19, 12, 30))).toEqual({ kind: "free-day" });
  });
});

describe("eventDay", () => {
  it("is today for events already underway, else their start day", () => {
    const trip = ev("Trip", new Date(2026, 10, 17), new Date(2026, 10, 22), true);
    expect(eventDay(trip, at(19, 9))).toEqual(new Date(2026, 10, 19));
    expect(dayLabel(eventDay(trip, at(19, 9)), at(19, 9))).toBe("Today");
    const later = ev("Dinner", at(21, 19), at(21, 21));
    expect(eventDay(later, at(19, 9))).toEqual(new Date(2026, 10, 21));
  });
});

describe("days together", () => {
  it("counts whole years, months and days", () => {
    expect(elapsedParts(new Date(2021, 5, 4), new Date(2024, 10, 21))).toEqual({ years: 3, months: 5, days: 17 });
    expect(elapsedParts(new Date(2024, 0, 31), new Date(2024, 2, 1))).toEqual({ years: 0, months: 1, days: 1 });
    expect(formatElapsed({ years: 1, months: 0, days: 2 })).toBe("1 year, 2 days");
    expect(formatElapsed({ years: 0, months: 0, days: 0 })).toBe("0 days");
  });

  it("finds the next milestone and anniversary", () => {
    expect(nextMilestone(0)).toBe(100);
    expect(nextMilestone(999)).toBe(1000);
    expect(nextMilestone(1247)).toBe(1500);
    expect(nextAnniversary(new Date(2021, 5, 4), new Date(2026, 10, 21))).toEqual(new Date(2027, 5, 4));
    expect(nextAnniversary(new Date(2021, 10, 21), new Date(2026, 10, 21))).toEqual(new Date(2026, 10, 21));
    expect(nextAnniversary(new Date(2020, 1, 29), new Date(2026, 0, 10))).toEqual(new Date(2026, 1, 28));
  });
});

describe("weekHourRange", () => {
  const week = Array.from({ length: 7 }, (_, i) => new Date(2026, 10, 15 + i));
  it("shows the working day by default and stretches to fit events", () => {
    expect(weekHourRange([], week)).toEqual({ start: 8, end: 18 });
    const early = ev("Run", at(17, 6, 30), at(17, 7, 15));
    const late = ev("Show", at(19, 20), at(19, 22, 30));
    expect(weekHourRange([early, late], week)).toEqual({ start: 6, end: 23 });
    expect(weekHourRange([ev("Holiday", new Date(2026, 10, 18), new Date(2026, 10, 19), true)], week)).toEqual({ start: 8, end: 18 });
  });
});
