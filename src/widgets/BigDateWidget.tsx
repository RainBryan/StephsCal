import { locale, t, tn } from "../i18n";
import { useNow } from "../lib/useNow";
import { eventsOnDay, upcoming } from "./lib/dates";
import type { WidgetProps } from "./registry";

/** #3: weekday and a large date number. */
export function BigDateWidget({ calendar }: WidgetProps) {
  const now = useNow(60_000);
  const today = eventsOnDay(calendar.events, now);
  const left = upcoming(today, now).length;
  return (
    <div className="col">
      <div className="caption accent">{now.toLocaleDateString(locale(), { weekday: "long" })}</div>
      <div className="big-number">{now.getDate()}</div>
      <div className="muted small">
        {!calendar.hasCalendars
          ? now.toLocaleDateString(locale(), { month: "long", year: "numeric" })
          : today.length === 0
            ? t("No events today")
            : left === 0
              ? t("All done for today")
              : tn(left, "{n} event left today", "{n} events left today")}
      </div>
    </div>
  );
}
