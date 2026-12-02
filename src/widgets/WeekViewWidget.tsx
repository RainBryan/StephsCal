import { locale, t } from "../i18n";
import type { CSSProperties, ReactNode } from "react";
import type { CalendarEvent } from "../calendar/ics";
import { useNow } from "../lib/useNow";
import { addDays, eventsOnDay, sameDay, startOfDay, timelineLayout, weekdayLabels, weekHourRange } from "./lib/dates";
import { useEventClick } from "./interaction";
import { Caption, EmptyNote, evVars } from "./parts";
import type { WidgetProps } from "./registry";

function Block({ event, style, children }: { event: CalendarEvent; style: CSSProperties; children: ReactNode }) {
  const click = useEventClick(event);
  return (
    <div className="wv-event" style={style} title={event.title} {...click}>
      {children}
    </div>
  );
}

/** #15: this week as seven columns with events as blocks by time of day. */
export function WeekViewWidget({ settings, calendar }: WidgetProps) {
  const now = useNow(60_000);
  const ws = settings.general.weekStartsOn;
  const first = addDays(startOfDay(now), -((now.getDay() - ws + 7) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const labels = weekdayLabels(ws);
  const { start, end } = weekHourRange(calendar.events, days);
  const span = (end - start) * 60;
  const pct = (minutes: number) => `${Math.max(0, Math.min(100, ((minutes - start * 60) / span) * 100))}%`;
  const hourLabel = (h: number) =>
    new Date(2000, 0, 1, h).toLocaleTimeString(locale(), { hour: "numeric", hour12: settings.general.timeFormat === "12h" }).replace(/\s?([AP])M$/i, (_, a) => a.toLowerCase());
  const hours = Array.from({ length: end - start + 1 }, (_, i) => start + i).filter((h) => (h - start) % 2 === 0 && h < end);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="col week-view">
      <Caption>{t("This week")}</Caption>
      <div className="wv-head">
        <span />
        {days.map((d, i) => (
          <span key={i} className={`wv-day${sameDay(d, now) ? " today" : ""}`}>
            <span className="wv-wd">{labels[i]}</span>
            <span className="wv-num">{d.getDate()}</span>
          </span>
        ))}
      </div>
      <div className="wv-allday">
        <span />
        {days.map((d, i) => {
          const allDay = eventsOnDay(calendar.events, d).filter((e) => e.allDay);
          return (
            <span key={i} className="wv-allday-cell">
              {allDay.slice(0, 2).map((e) => (
                <Block key={e.key} event={e} style={{ ...evVars(calendar.colors[e.calendarId]), position: "relative" }}>
                  <span className="wv-title">{e.title}</span>
                </Block>
              ))}
            </span>
          );
        })}
      </div>
      {!calendar.hasCalendars ? (
        <EmptyNote>{t("Add a calendar to get started")}</EmptyNote>
      ) : (
        <div className="wv-grid">
          <div className="wv-hours">
            {hours.map((h) => (
              <span key={h} className="wv-hour" style={{ top: pct(h * 60) }}>
                {hourLabel(h)}
              </span>
            ))}
          </div>
          {days.map((d, i) => {
            const today = sameDay(d, now);
            const items = timelineLayout(calendar.events, d);
            return (
              <div key={i} className={`wv-col${today ? " today" : ""}`}>
                {hours.map((h) => (
                  <span key={h} className="wv-line" style={{ top: pct(h * 60) }} />
                ))}
                {items.map((it) => {
                  const top = it.top;
                  const bottom = it.top + it.height;
                  if (bottom <= start * 60 || top >= end * 60) return null;
                  return (
                    <Block
                      key={it.event.key}
                      event={it.event}
                      style={{
                        ...evVars(calendar.colors[it.event.calendarId]),
                        top: pct(top),
                        height: `calc(${pct(bottom)} - ${pct(top)} - 1px)`,
                        left: `${(it.column / it.columns) * 100}%`,
                        width: `calc(${100 / it.columns}% - 1px)`,
                      }}
                    >
                      <span className="wv-title">{it.event.title}</span>
                    </Block>
                  );
                })}
                {today && nowMin >= start * 60 && nowMin <= end * 60 && <span className="wv-now" style={{ top: pct(nowMin) }} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
