import { t } from "../i18n";
import { formatTime } from "../lib/format";
import { useNow } from "../lib/useNow";
import { formatDuration, freeTime } from "./lib/dates";
import { Caption, EmptyNote } from "./parts";
import type { WidgetProps } from "./registry";

/** #10: free or busy right now, and until when. */
export function FreeTimeWidget({ settings, calendar }: WidgetProps) {
  const now = useNow(30_000);
  const hour12 = settings.general.timeFormat === "12h";
  if (!calendar.hasCalendars) {
    return (
      <div className="col">
        <Caption>{t("Free time")}</Caption>
        <EmptyNote>{t("Add a calendar to get started")}</EmptyNote>
      </div>
    );
  }
  const s = freeTime(calendar.events, now);
  return (
    <div className="col">
      <Caption>{s.kind === "busy" ? t("Busy") : t("Free time")}</Caption>
      {s.kind === "free-day" ? (
        <>
          <div className="ft-status free">{t("Free")}</div>
          <div className="ft-time">{t("rest of today")}</div>
          <div className="muted small">{t("No more events today")}</div>
        </>
      ) : s.kind === "free-until" ? (
        <>
          <div className="ft-status free">{t("Free until")}</div>
          <div className="ft-time">{formatTime(s.until, hour12)}</div>
          <div className="muted small">{t("{time} open", { time: formatDuration(s.minutes) })}</div>
        </>
      ) : (
        <>
          <div className="ft-status busy">{t("Busy until")}</div>
          <div className="ft-time">{formatTime(s.until, hour12)}</div>
          <div className="muted small clip">{s.title}</div>
        </>
      )}
    </div>
  );
}
