import { t } from "../i18n";
import { useNow } from "../lib/useNow";
import { dayLabel, groupByDay } from "./lib/dates";
import { useInteraction } from "./interaction";
import { Caption, EmptyNote, EventRow } from "./parts";
import { opt, widgetRegistry, type WidgetProps } from "./registry";

/** #7: upcoming events grouped by day. Lists as many as fit; the rest fade out. */
export function AgendaWidget({ settings, calendar, options }: WidgetProps) {
  const now = useNow(60_000);
  const hour12 = settings.general.timeFormat === "12h";
  const days = Number(opt<number>(widgetRegistry["agenda"], options, "days")) || 7;
  const groups = groupByDay(calendar.events, now, days);
  const { interactive } = useInteraction();

  return (
    <div className="col agenda">
      <Caption>{t("Upcoming")}</Caption>
      {!calendar.hasCalendars ? (
        <EmptyNote>{t("Add a calendar to get started")}</EmptyNote>
      ) : groups.length === 0 ? (
        <EmptyNote>{t("Nothing coming up")}</EmptyNote>
      ) : (
        <div className={`agenda-list fade-out${interactive ? " scrollable" : ""}`}>
          {groups.map((g) => (
            <div key={g.day.getTime()} className="ag-group">
              <div className="ag-day">{dayLabel(g.day, now)}</div>
              {g.events.map((e) => (
                <EventRow key={e.key} event={e} color={calendar.colors[e.calendarId]} hour12={hour12} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
