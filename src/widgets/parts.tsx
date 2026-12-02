/** Building blocks shared by widgets (and, in Phase 4, combo slots). */
import { locale, t, tn } from "../i18n";
import type { CSSProperties } from "react";
import type { CalendarEvent } from "../calendar/ics";
import { formatTime } from "../lib/format";
import { useEventClick } from "./interaction";
import type { Settings } from "../settings/schema";
import { dayCalendars, dayKey, isoWeek, isWeekend, monthMatrix, sameDay, weekdayLabels } from "./lib/dates";

/** CSS vars for an event's color; `.event-card`, `.chip` and `.tl-event` use them. */
export function evVars(color: string): CSSProperties {
  return { "--ev": color, "--ev-text": textOn(color) } as CSSProperties;
}

/** Dark or light text, whichever reads better on `hex`. */
export function textOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.32 ? "#10151d" : "#ffffff";
}

export function Caption({ children, accent = false, style }: { children: React.ReactNode; accent?: boolean; style?: CSSProperties }) {
  return (
    <div className={`caption${accent ? " accent" : ""}`} style={style}>
      {children}
    </div>
  );
}

interface MonthGridProps {
  year: number;
  month: number;
  today: Date;
  look: Settings["appearance"];
  weekStartsOn: 0 | 1;
  events?: CalendarEvent[];
  colors?: Record<string, string>;
  /** Force-hide days from neighbouring months (e.g. two-month view). */
  hideOutside?: boolean;
}

/**
 * Month calendar that sizes itself to the space it's given: rows never grow
 * much taller than a cell is wide, and numbers, today marker and dots scale
 * from the cell size (see .month-grid in widgets.css).
 */
export function MonthGrid({ year, month, today, look, weekStartsOn, events = [], colors = {}, hideOutside }: MonthGridProps) {
  const rows = monthMatrix(year, month, weekStartsOn);
  const byDay = dayCalendars(events);
  const showOutside = !hideOutside && look.showOtherMonths;
  const weekNumbers = look.weekNumbers;
  const cols = weekNumbers ? 8 : 7;
  return (
    <div className="mg-wrap">
      <div
        className={`month-grid${weekNumbers ? " with-weeks" : ""}`}
        style={{ "--rows": rows.length, "--cols": cols } as CSSProperties}
      >
        {weekNumbers && <span className="mg-head mg-wk" />}
        {weekdayLabels(weekStartsOn).map((d, i) => (
          <span key={`h${i}`} className={`mg-head${(i + weekStartsOn) % 7 === 0 || (i + weekStartsOn) % 7 === 6 ? " weekend" : ""}`}>
            {d}
          </span>
        ))}
        {rows.map((row) => [
          weekNumbers ? (
            <span key={`w${row[0].date.getTime()}`} className="mg-wk">
              {isoWeek(row[(1 - weekStartsOn + 7) % 7].date)}
            </span>
          ) : null,
          ...row.map(({ date, inMonth }) => {
            const isToday = inMonth && sameDay(date, today);
            const cals = inMonth ? (byDay.get(dayKey(date)) ?? []) : [];
            const dots = look.dotColor === "calendar" ? cals.slice(0, 3).map((c) => colors[c] ?? look.accent) : cals.length ? [look.accent] : [];
            return (
              <span
                key={date.getTime()}
                className={`mg-day${inMonth ? "" : " outside"}${isWeekend(date) ? " weekend" : ""}`}
              >
                {(inMonth || showOutside) && (
                  <span className={`mg-num${isToday ? ` today marker-${look.todayMarker}` : ""}`}>{date.getDate()}</span>
                )}
                {!isToday && dots.length > 0 && (
                  <span className="mg-dots">
                    {dots.map((c, i) => (
                      <i key={i} style={{ background: c }} />
                    ))}
                  </span>
                )}
              </span>
            );
          }),
        ])}
      </div>
    </div>
  );
}

export function monthName(year: number, month: number, style: "long" | "short" = "long"): string {
  return new Date(year, month, 1).toLocaleDateString(locale(), { month: style });
}

/** "12–2 PM", "9:00–9:15 AM", "All day". */
export function timeRange(e: CalendarEvent, hour12: boolean): string {
  if (e.allDay) {
    const days = Math.round((e.end.getTime() - e.start.getTime()) / 86_400_000);
    return days > 1 ? `${t("All day")} · ${tn(days, "{n} day", "{n} days")}` : t("All day");
  }
  const s = formatTime(e.start, hour12);
  const en = formatTime(e.end, hour12);
  if (e.end.getTime() === e.start.getTime()) return s;
  if (hour12) {
    const [st, sa] = splitAmPm(s);
    const [et, ea] = splitAmPm(en);
    if (sa && sa === ea) return `${trimZero(st)}–${trimZero(et)} ${ea}`;
  }
  return `${s}–${en}`;
}

function splitAmPm(t: string): [string, string] {
  const i = t.lastIndexOf(" ");
  return i > 0 ? [t.slice(0, i), t.slice(i + 1)] : [t, ""];
}

const trimZero = (t: string) => t.replace(/:00$/, "");

interface EventCardProps {
  event: CalendarEvent;
  color: string;
  hour12: boolean;
  /** How many text lines fit: 1 = title, 2 = + time, 3 = + location. */
  lines?: 1 | 2 | 3;
  style?: CSSProperties;
  /** Shown before the time when the card isn't on the day its heading names ("Thu, Nov 26"). */
  day?: string;
}

/** Filled card in the calendar's color, like the reference design. */
export function EventCard({ event, color, hour12, lines = 3, style, day }: EventCardProps) {
  const click = useEventClick(event);
  return (
    <div className="event-card" style={{ ...evVars(color), ...style }} {...click}>
      <div className="ec-title">{event.title}</div>
      {lines >= 2 && <div className="ec-line">{day ? `${day} · ${timeRange(event, hour12)}` : timeRange(event, hour12)}</div>}
      {lines >= 3 && event.location && <div className="ec-line">{event.location}</div>}
    </div>
  );
}

/** Compact row with a color bar: title, then time. */
export function EventRow({ event, color, hour12, meta }: { event: CalendarEvent; color: string; hour12: boolean; meta?: string }) {
  const click = useEventClick(event);
  return (
    <div className="event-row" {...click}>
      <span className="er-bar" style={{ background: color }} />
      <div className="er-text">
        <div className="er-title">{event.title}</div>
        <div className="er-meta">{meta ?? timeRange(event, hour12)}</div>
      </div>
    </div>
  );
}

/** A chip (small filled event) that opens details when interactive. */
export function EventChip({ event, color, children, className = "chip" }: { event: CalendarEvent; color: string; children: React.ReactNode; className?: string }) {
  const click = useEventClick(event);
  return (
    <div className={className} style={evVars(color)} {...click}>
      {children}
    </div>
  );
}

export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <div className="empty-note">{children}</div>;
}
