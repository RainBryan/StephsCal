import { t } from "../i18n";
import { useEffect, useMemo, useState } from "react";
import { ipc, on, type CalendarData, type CalendarStatus } from "../lib/ipc";
import { useNow } from "../lib/useNow";
import type { Settings } from "../settings/schema";
import { occurrences, parseIcs, type CalendarEvent, type ParsedCalendar } from "./ics";

/** How far ahead widgets can look. */
export const LOOKAHEAD_DAYS = 62;

export interface CalendarState {
  /** Occurrences from enabled calendars, from the start of today, sorted. */
  events: CalendarEvent[];
  /** Calendar colors by id, for widgets. */
  colors: Record<string, string>;
  hasCalendars: boolean;
  /** True until the first cached data has been read. */
  loading: boolean;
  statuses: Record<string, CalendarStatus>;
  /** Calendars whose data couldn't be read. */
  parseErrors: Record<string, string>;
}

/** Raw ICS per calendar, kept fresh from Rust events. */
export function useCalendarData() {
  const [data, setData] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, CalendarStatus>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let disposed = false;
    const unlisten: Array<() => void> = [];
    const apply = (list: CalendarData[]) => {
      setData((d) => {
        const next = { ...d };
        for (const c of list) if (c.ics) next[c.id] = c.ics;
        return next;
      });
      setStatuses((s) => {
        const next = { ...s };
        for (const c of list) next[c.id] = c.status;
        return next;
      });
    };
    ipc
      .calendarData()
      .then((list) => !disposed && apply(list))
      .catch((e) => console.error("couldn't read calendars", e))
      .finally(() => !disposed && setLoading(false));
    const subs = [
      on<CalendarData>("calendar-data", (c) => apply([c])),
      on<CalendarStatus>("calendar-status", (st) => setStatuses((s) => ({ ...s, [st.id]: st }))),
    ];
    subs.forEach((p) => p.then((u) => (disposed ? u() : unlisten.push(u))));
    return () => {
      disposed = true;
      unlisten.forEach((u) => u());
    };
  }, []);

  return { data, statuses, loading };
}

export function useCalendars(settings: Settings | null): CalendarState {
  const { data, statuses, loading } = useCalendarData();
  const now = useNow(60_000);
  const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

  // Parse each calendar once per download.
  const parsed = useMemo(() => {
    const out: Record<string, ParsedCalendar | string> = {};
    for (const [id, ics] of Object.entries(data)) {
      try {
        out[id] = parseIcs(ics, id);
      } catch {
        out[id] = t("This calendar's data couldn't be read.");
      }
    }
    return out;
  }, [data]);

  return useMemo(() => {
    const calendars = settings?.calendars ?? [];
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + LOOKAHEAD_DAYS);
    const events: CalendarEvent[] = [];
    const parseErrors: Record<string, string> = {};
    const colors: Record<string, string> = {};
    for (const cal of calendars) {
      colors[cal.id] = cal.color;
      if (!cal.enabled) continue;
      const p = parsed[cal.id];
      if (typeof p === "string") parseErrors[cal.id] = p;
      else if (p) events.push(...occurrences(p, start, end));
    }
    events.sort((a, b) => a.start.getTime() - b.start.getTime());
    return { events, colors, hasCalendars: calendars.length > 0, loading, statuses, parseErrors };
    // dayKey re-expands at midnight; `now` itself changes every minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.calendars, parsed, dayKey, loading, statuses]);
}
