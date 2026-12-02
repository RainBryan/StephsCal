import { t } from "../i18n";
import { useNow } from "../lib/useNow";
import { formatTime } from "../lib/format";
import { dayLabel, eventDay, relativeStart, sameDay, upcoming } from "./lib/dates";
import { Caption, EmptyNote, EventCard } from "./parts";
import type { WidgetProps } from "./registry";

/** #2: next event card with a countdown, and what follows. */
export function UpNextWidget({ settings, calendar, size }: WidgetProps) {
  const now = useNow(30_000);
  const hour12 = settings.general.timeFormat === "12h";
  const list = upcoming(calendar.events, now);
  const [next, then, after] = list;

  if (!calendar.hasCalendars) return <EmptyNote>{t("Add a calendar to get started")}</EmptyNote>;
  if (!next) return <EmptyNote>{t("Nothing coming up")}</EmptyNote>;

  // All-day events (a holiday, a trip) are "Today", not "Now".
  const when =
    next.allDay || !sameDay(next.start, now)
      ? dayLabel(eventDay(next, now), now)
      : next.start <= now
        ? t("Now")
        : relativeStart(next.start, now);
  const thenLine = (e: typeof then) =>
    e && t("Then: {title} {when}", { title: e.title, when: sameDay(e.start, now) && !e.allDay ? formatTime(e.start, hour12) : dayLabel(eventDay(e, now), now) });
  // The second card names its day when it isn't the heading's day.
  const thenDay = then && !sameDay(eventDay(then, now), eventDay(next, now)) ? dayLabel(eventDay(then, now), now) : undefined;

  return (
    <div className="col">
      <Caption>{size === "s" ? when[0].toUpperCase() + when.slice(1) : `${t("Up next")} · ${when}`}</Caption>
      {size === "m" ? (
        <div className="row-2">
          <EventCard event={next} color={calendar.colors[next.calendarId]} hour12={hour12} />
          {then && <EventCard event={then} color={calendar.colors[then.calendarId]} hour12={hour12} day={thenDay} />}
        </div>
      ) : (
        <EventCard event={next} color={calendar.colors[next.calendarId]} hour12={hour12} lines={2} />
      )}
      {(size === "m" ? after : then) && <div className="muted small clip">{thenLine(size === "m" ? after : then)}</div>}
    </div>
  );
}
