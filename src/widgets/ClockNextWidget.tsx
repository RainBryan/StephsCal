import { locale, t } from "../i18n";
import { formatTime } from "../lib/format";
import { useNow } from "../lib/useNow";
import { dayLabel, eventDay, relativeStart, sameDay, upcoming } from "./lib/dates";
import { EmptyNote, EventRow } from "./parts";
import type { WidgetProps } from "./registry";

/** #6: big clock and date with the next event(s). */
export function ClockNextWidget({ settings, calendar, size }: WidgetProps) {
  // Shows hours and minutes only, so a once-a-minute tick (on the minute) is enough.
  const now = useNow(60_000);
  const hour12 = settings.general.timeFormat === "12h";
  const [main, suffix] = splitSuffix(formatTime(now, hour12));
  const list = upcoming(calendar.events, now).slice(0, size === "m" ? 3 : 1);

  const when = (e: (typeof list)[number]) =>
    e.allDay || !sameDay(e.start, now)
      ? dayLabel(eventDay(e, now), now)
      : e.start <= now
        ? t("Now")
        : relativeStart(e.start, now) || formatTime(e.start, hour12);

  const clock = (
    <div className="cn-clock">
      <div className="clock-time">
        {main}
        {suffix && <span className="clock-suffix">{suffix}</span>}
      </div>
      <div className="muted">{now.toLocaleDateString(locale(), { weekday: "short", month: "short", day: "numeric" })}</div>
    </div>
  );

  const events = !calendar.hasCalendars ? (
    <EmptyNote>{t("Add a calendar to get started")}</EmptyNote>
  ) : list.length === 0 ? (
    <EmptyNote>{t("Nothing coming up")}</EmptyNote>
  ) : (
    <div className="stack">
      {list.map((e) => (
        <EventRow key={e.key} event={e} color={calendar.colors[e.calendarId]} hour12={hour12} meta={when(e)} />
      ))}
    </div>
  );

  return <div className={`cn cn-${size}`}>{clock}{events}</div>;
}

function splitSuffix(t: string): [string, string] {
  const i = t.lastIndexOf(" ");
  return i > 0 ? [t.slice(0, i), t.slice(i + 1)] : [t, ""];
}
