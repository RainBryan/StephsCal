import { locale, t } from "../i18n";
import { useNow } from "../lib/useNow";
import { daysBetween, eventDay, findEvent, upcoming } from "./lib/dates";
import { Caption, EmptyNote } from "./parts";
import { opt, widgetRegistry, type WidgetProps } from "./registry";

/** #5: days until a chosen event (by name) or date. Defaults to the next all-day event. */
export function CountdownWidget({ calendar, options, size }: WidgetProps) {
  const now = useNow(60_000);
  const def = widgetRegistry["countdown"];
  const mode = opt<string>(def, options, "mode");
  const query = opt<string>(def, options, "query");
  const dateStr = opt<string>(def, options, "date");
  const label = opt<string>(def, options, "label");

  let target: Date | null = null;
  let name = label;
  let color: string | undefined;
  if (mode === "date" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split("-").map(Number);
    target = new Date(y, m - 1, d);
    name ||= target.toLocaleDateString(locale(), { month: "long", day: "numeric" });
  } else {
    const e = query ? findEvent(calendar.events, now, query) : upcoming(calendar.events, now).find((x) => x.allDay);
    if (e) {
      // Already underway (a multi-day event): it's today, not "already passed".
      target = eventDay(e, now);
      name ||= e.title;
      color = calendar.colors[e.calendarId];
    }
  }

  if (!target) {
    return (
      <div className="col">
        <Caption>{t("Countdown")}</Caption>
        <EmptyNote>{query ? t("No upcoming \"{name}\"", { name: query }) : t("Pick an event or date in edit mode")}</EmptyNote>
      </div>
    );
  }

  const days = daysBetween(now, target);
  return (
    <div className={`col countdown countdown-${size}`}>
      <Caption>{t("Countdown")}</Caption>
      <div className="cd-main">
        <div className="big-number">{days <= 0 ? (days === 0 ? "0" : "✓") : days}</div>
        <div className="cd-text">
          <div>{days === 0 ? t("Today is") : days < 0 ? t("Already passed") : days === 1 ? t("day until") : t("days until")}</div>
          <div className="cd-name clip" style={color ? { color } : undefined}>
            {name}
          </div>
          {size === "m" && (
            <div className="muted small">{target.toLocaleDateString(locale(), { weekday: "long", month: "long", day: "numeric" })}</div>
          )}
        </div>
      </div>
    </div>
  );
}
