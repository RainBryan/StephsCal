import { t } from "../i18n";
import { useNow } from "../lib/useNow";
import { dayLabel, eventsOnDay, startOfDay, upcoming } from "./lib/dates";
import { Caption, EmptyNote, EventCard } from "./parts";
import type { WidgetProps } from "./registry";

/**
 * The next day that has events ("Today", "Tomorrow", "Thu, Nov 26") with its
 * events as cards. The right half of Month + next event; also a combo slot.
 */
export function NextDayWidget({ settings, calendar, size }: WidgetProps) {
  const now = useNow(60_000);
  const hour12 = settings.general.timeFormat === "12h";
  const next = upcoming(calendar.events, now)[0];
  const day = next ? (next.start < now ? startOfDay(now) : startOfDay(next.start)) : null;
  const dayEvents = day ? upcoming(eventsOnDay(calendar.events, day), now) : [];
  // Two cards fit side-by-side-tall slots; one card gets all three lines.
  const room = size === "s" ? 2 : size === "t" || size === "l" ? 4 : 2;
  const shown = dayEvents.slice(0, Math.min(room, dayEvents.length > 1 ? room : 1));

  return (
    <div className="col next-day">
      <Caption>{day ? dayLabel(day, now) : t("Up next")}</Caption>
      {!calendar.hasCalendars ? (
        <EmptyNote>{t("Add a calendar to get started")}</EmptyNote>
      ) : !next ? (
        <EmptyNote>{t("Nothing coming up")}</EmptyNote>
      ) : (
        <div className="stack">
          {shown.map((e) => (
            <EventCard
              key={e.key}
              event={e}
              color={calendar.colors[e.calendarId]}
              hour12={hour12}
              lines={shown.length > 1 ? 2 : 3}
              style={shown.length === 1 ? { minHeight: 80 } : undefined}
            />
          ))}
          {dayEvents.length > shown.length && <div className="more">{t("+{n} more", { n: dayEvents.length - shown.length })}</div>}
        </div>
      )}
    </div>
  );
}
