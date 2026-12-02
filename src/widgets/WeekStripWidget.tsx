import { t } from "../i18n";
import { useNow } from "../lib/useNow";
import { formatTime } from "../lib/format";
import { addDays, busyDays, dayKey, eventsOnDay, sameDay, startOfDay, upcoming, weekdayLabels } from "./lib/dates";
import { Caption, EmptyNote, EventChip } from "./parts";
import type { WidgetProps } from "./registry";

/** #4: this week's days; medium shows today's events as cards, large lists each day. */
export function WeekStripWidget({ settings, calendar, size }: WidgetProps) {
  const now = useNow(60_000);
  const hour12 = settings.general.timeFormat === "12h";
  const ws = settings.general.weekStartsOn;
  const start = addDays(startOfDay(now), -((now.getDay() - ws + 7) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const labels = weekdayLabels(ws);
  const shortLabels = weekdayLabels(ws, "short");
  const busy = busyDays(calendar.events);
  const marker = settings.appearance.todayMarker;

  const strip = (
    <div className="week-strip">
      {days.map((d, i) => {
        const today = sameDay(d, now);
        return (
          <div key={i} className="ws-day">
            <span className="mg-head">{labels[i]}</span>
            <span className={`mg-num${today ? ` today marker-${marker}` : ""}`}>{d.getDate()}</span>
            <span className="mg-dot" style={{ visibility: busy.has(dayKey(d)) && !today ? "visible" : "hidden" }} />
          </div>
        );
      })}
    </div>
  );

  if (size === "l") {
    return (
      <div className="col">
        <Caption>{t("This week")}</Caption>
        {strip}
        <div className="week-list">
          {days.map((d, i) => {
            const list = eventsOnDay(calendar.events, d);
            return (
              <div key={i} className={`wl-day${sameDay(d, now) ? " today" : ""}`}>
                <span className="wl-label">
                  {shortLabels[i]} {d.getDate()}
                </span>
                <div className="wl-events">
                  {list.length === 0 ? (
                    <span className="muted">—</span>
                  ) : (
                    list.slice(0, 2).map((e) => (
                      <span key={e.key} className="wl-event">
                        <span className="dot" style={{ background: calendar.colors[e.calendarId] }} />
                        <span className="clip">{e.title}</span>
                      </span>
                    ))
                  )}
                  {list.length > 2 && <span className="muted small">+{list.length - 2}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const today = upcoming(eventsOnDay(calendar.events, now), now).slice(0, 3);
  return (
    <div className="col">
      <Caption>{t("This week")}</Caption>
      {strip}
      {!calendar.hasCalendars ? (
        <EmptyNote>{t("Add a calendar to get started")}</EmptyNote>
      ) : today.length === 0 ? (
        <EmptyNote>{t("Nothing else today")}</EmptyNote>
      ) : (
        <div className="ws-today">
          <div className="ag-day">{t("Today")}</div>
          <div className="chips">
          {today.map((e) => {
            const c = calendar.colors[e.calendarId];
            return (
              <EventChip key={e.key} event={e} color={c}>
                <div className="ec-title">{e.title}</div>
                <div className="ec-line small">{e.allDay ? t("All day") : formatTime(e.start, hour12)}</div>
              </EventChip>
            );
          })}
          </div>
        </div>
      )}
    </div>
  );
}
