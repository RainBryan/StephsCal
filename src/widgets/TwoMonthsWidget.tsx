import { locale } from "../i18n";
import { useNow } from "../lib/useNow";
import { dayLabel, eventDay, upcoming } from "./lib/dates";
import { Caption, EventRow, MonthGrid, monthName } from "./parts";
import { useMonthNav } from "./interaction";
import type { WidgetProps } from "./registry";

/** #9: this month and next, side by side (m), stacked (t), or side by side with upcoming events below (l). */
export function TwoMonthsWidget({ settings, calendar, size }: WidgetProps) {
  const now = useNow(60_000);
  const hour12 = settings.general.timeFormat === "12h";
  const nav = useMonthNav();
  const months = [0, 1].map((i) => new Date(now.getFullYear(), now.getMonth() + nav.offset + i, 1));

  const grids = months.map((m) => (
    <div key={m.getMonth()} className="tm-month">
      <Caption>
        {monthName(m.getFullYear(), m.getMonth())}
        {m.getFullYear() !== now.getFullYear() && <span className="muted"> {m.getFullYear()}</span>}
        {m === months[1] && nav.controls}
      </Caption>
      <MonthGrid
        year={m.getFullYear()}
        month={m.getMonth()}
        today={now}
        weekStartsOn={settings.general.weekStartsOn}
        look={settings.appearance}
        colors={calendar.colors}
        events={calendar.events}
        hideOutside
      />
    </div>
  ));

  if (size !== "l") return <div className={`two-months tm-${size}`}>{grids}</div>;

  const next = upcoming(calendar.events, now).slice(0, 3);
  return (
    <div className="tm-large">
      <div className="two-months tm-m">{grids}</div>
      {next.length > 0 && (
        <div className="tm-list">
          {next.map((e) => (
            <EventRow
              key={e.key}
              event={e}
              color={calendar.colors[e.calendarId]}
              hour12={hour12}
              meta={`${dayLabel(eventDay(e, now), now)}${e.allDay ? "" : ` · ${e.start.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit", hour12 })}`}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
