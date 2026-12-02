import { t } from "../i18n";
import { useNow } from "../lib/useNow";
import { dayLabel, eventsOnDay, groupByDay, startOfDay, upcoming } from "./lib/dates";
import { Caption, EmptyNote, EventCard, EventRow, MonthGrid, monthName } from "./parts";
import { useMonthNav } from "./interaction";
import type { WidgetProps } from "./registry";

/** #1: month grid with the next day's events beside (m), below (t) or below as a list (l). */
export function MonthNextWidget({ settings, calendar, size }: WidgetProps) {
  const now = useNow(60_000);
  const hour12 = settings.general.timeFormat === "12h";
  const next = upcoming(calendar.events, now)[0];
  const day = next ? (next.start < now ? startOfDay(now) : startOfDay(next.start)) : null;
  const dayEvents = day ? upcoming(eventsOnDay(calendar.events, day), now) : [];

  const nav = useMonthNav();
  const shown = new Date(now.getFullYear(), now.getMonth() + nav.offset, 1);
  const month = (
    <div className="mn-month">
      <Caption>
        {monthName(shown.getFullYear(), shown.getMonth())}
        {shown.getFullYear() !== now.getFullYear() && <span className="muted"> {shown.getFullYear()}</span>}
        {nav.controls}
      </Caption>
      <MonthGrid
        year={shown.getFullYear()}
        month={shown.getMonth()}
        today={now}
        weekStartsOn={settings.general.weekStartsOn}
        look={settings.appearance}
            colors={calendar.colors}
        events={calendar.events}
      />
    </div>
  );

  const nextPanel = (
    <div className="mn-next">
      {/* Large lists several days: the first is the heading, later ones get their own. */}
      <Caption>{day ? dayLabel(day, now) : t("Up next")}</Caption>
      {!calendar.hasCalendars ? (
        <EmptyNote>{t("Add a calendar to get started")}</EmptyNote>
      ) : !next ? (
        <EmptyNote>{t("Nothing coming up")}</EmptyNote>
      ) : size === "l" ? (
        <div className="stack fade-out clip-y">
          {firstEvents(groupByDay(calendar.events, now, 62), 4).map((g, i) => (
            <div key={g.day.getTime()} className="ag-group">
              {i > 0 && <div className="ag-day">{dayLabel(g.day, now)}</div>}
              {g.events.map((e) => (
                <EventRow key={e.key} event={e} color={calendar.colors[e.calendarId]} hour12={hour12} />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="stack">
          {dayEvents.slice(0, size === "t" ? 1 : dayEvents.length > 1 ? 2 : 1).map((e, _i, arr) => (
            <EventCard
              key={e.key}
              event={e}
              color={calendar.colors[e.calendarId]}
              hour12={hour12}
              lines={arr.length > 1 ? 2 : 3}
              style={arr.length === 1 ? { minHeight: 80 } : undefined}
            />
          ))}
          {dayEvents.length > 2 && size === "m" && <div className="more">{t("+{n} more", { n: dayEvents.length - 2 })}</div>}
        </div>
      )}
    </div>
  );

  return (
    <div className={`mn mn-${size}`}>
      {month}
      {nextPanel}
    </div>
  );
}

/** The first `n` events, still grouped by day. */
function firstEvents(groups: ReturnType<typeof groupByDay>, n: number): ReturnType<typeof groupByDay> {
  const out: ReturnType<typeof groupByDay> = [];
  let left = n;
  for (const g of groups) {
    if (left <= 0) break;
    out.push({ day: g.day, events: g.events.slice(0, left) });
    left -= g.events.length;
  }
  return out;
}
