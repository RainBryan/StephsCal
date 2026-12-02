import { locale, t } from "../i18n";
import { useNow } from "../lib/useNow";
import { dayLabel, daysBetween, eventDay, upcoming } from "./lib/dates";
import { Caption, EmptyNote } from "./parts";
import { useEventClick } from "./interaction";
import type { CalendarEvent } from "../calendar/ics";
import type { WidgetProps } from "./registry";

function HolidayRow({ event, now, color }: { event: CalendarEvent; now: Date; color: string }) {
  const click = useEventClick(event);
  const day = eventDay(event, now);
  return (
    <div className="nh-row" {...click}>
      <span className="dot" style={{ background: color }} />
      <span className="clip">{event.title}</span>
      <span className="muted nh-when">{day.toLocaleDateString(locale(), { month: "short", day: "numeric" })}</span>
    </div>
  );
}

/** #14: the next holiday from the built-in holiday calendars, and the ones after. */
export function NextHolidayWidget({ settings, calendar, size }: WidgetProps) {
  const now = useNow(60_000);
  const holidayCals = settings.calendars.filter((c) => c.holiday && c.enabled).map((c) => c.id);
  const list = upcoming(calendar.events, now).filter((e) => holidayCals.includes(e.calendarId));
  const [next, ...later] = list;
  const click = useEventClick(next);

  if (holidayCals.length === 0) {
    return (
      <div className="col">
        <Caption>{t("Next holiday")}</Caption>
        <EmptyNote>{t("Turn on holidays on the Calendars page")}</EmptyNote>
      </div>
    );
  }
  if (!next) {
    return (
      <div className="col">
        <Caption>{t("Next holiday")}</Caption>
        <EmptyNote>{t("No holidays in the next two months")}</EmptyNote>
      </div>
    );
  }

  const day = eventDay(next, now);
  const days = daysBetween(now, day);
  return (
    <div className={`col next-holiday nh-${size}`}>
      <Caption>{t("Next holiday")}</Caption>
      <div className="nh-main" {...click}>
        <div className="big-number">{days === 0 ? t("Today") : days}</div>
        <div className="nh-text">
          {days > 0 && <div>{days === 1 ? "day until" : "days until"}</div>}
          <div className="cd-name clip" style={{ color: calendar.colors[next.calendarId] }}>
            {next.title}
          </div>
          <div className="muted small">{days > 1 ? day.toLocaleDateString(locale(), { weekday: "long", month: "long", day: "numeric" }) : dayLabel(day, now)}</div>
        </div>
      </div>
      {size === "m" && later.length > 0 && (
        <div className="nh-later">
          {later.slice(0, 2).map((e) => (
            <HolidayRow key={e.key} event={e} now={now} color={calendar.colors[e.calendarId]} />
          ))}
        </div>
      )}
    </div>
  );
}
