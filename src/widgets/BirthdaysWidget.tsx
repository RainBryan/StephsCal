import { t } from "../i18n";
import { useNow } from "../lib/useNow";
import { dayLabel, daysBetween, upcoming } from "./lib/dates";
import { Caption, EmptyNote } from "./parts";
import { opt, widgetRegistry, type WidgetProps } from "./registry";

/** #12: upcoming birthdays, from a chosen calendar or events whose name matches. */
export function BirthdaysWidget({ calendar, options, size }: WidgetProps) {
  const now = useNow(60_000);
  const def = widgetRegistry["birthdays"];
  const calId = opt<string>(def, options, "calendar");
  const query = opt<string>(def, options, "query").trim().toLowerCase();

  const list = upcoming(calendar.events, now)
    .filter((e) => (calId ? e.calendarId === calId : query ? e.title.toLowerCase().includes(query) : false))
    .slice(0, size === "m" ? 4 : 2);

  return (
    <div className="col">
      <Caption>{t("Birthdays")}</Caption>
      {list.length === 0 ? (
        <EmptyNote>{calendar.hasCalendars ? t("None coming up") : t("Add a calendar to get started")}</EmptyNote>
      ) : (
        <div className={size === "m" ? "grid-2" : "stack"}>
          {list.map((e) => {
            const days = daysBetween(now, e.start);
            return (
              <div key={e.key} className="bd-item">
                <div className="ec-title" style={{ color: "var(--text)" }}>
                  {cleanName(e.title, query)}
                </div>
                <div className="muted small">{days <= 1 ? dayLabel(e.start, now) : `${dayLabel(e.start, now)} · in ${days} days`}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** "Jordan's birthday" -> "Jordan" when matching by name. */
function cleanName(title: string, query: string): string {
  if (!query) return title;
  const cleaned = title
    .replace(new RegExp(`['’]s\\s+${escape(query)}`, "i"), "")
    .replace(new RegExp(`\\s*${escape(query)}\\s*`, "i"), " ")
    .replace(/[-–:·]\s*$/, "")
    .trim();
  return cleaned || title;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
