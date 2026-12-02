import { locale, t } from "../i18n";
import { useNow } from "../lib/useNow";
import { daysBetween, elapsedParts, formatElapsed, nextAnniversary, nextMilestone } from "./lib/dates";
import { Caption, EmptyNote } from "./parts";
import { opt, widgetRegistry, type WidgetProps } from "./registry";

const longDate = (d: Date) => d.toLocaleDateString(locale(), { month: "short", day: "numeric", year: "numeric" });

/** #13: days since (or until) a date you pick: "1,247 days together". */
export function DaysSinceWidget({ options, size }: WidgetProps) {
  const now = useNow(60_000);
  const def = widgetRegistry["days-since"];
  const dateStr = opt<string>(def, options, "date");
  const label = opt<string>(def, options, "label") || t("Together");

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return (
      <div className="col">
        <Caption>{label}</Caption>
        <EmptyNote>{t("Pick a date in edit mode")}</EmptyNote>
      </div>
    );
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const from = new Date(y, m - 1, d);
  const days = daysBetween(from, now);
  const future = days < 0;
  const count = Math.abs(days);

  return (
    <div className={`col days-since ds-${size}`}>
      <div className="caption accent">{label}</div>
      <div className="ds-main">
        {/* Five digits and up get smaller so they still fit the small size. */}
        <div className={`big-number${count >= 10000 ? " long" : ""}`}>{count.toLocaleString(locale())}</div>
        <div className="ds-unit">
          <div>{count === 1 ? "day" : "days"}</div>
          <div className="muted small">{future ? `until ${longDate(from)}` : `since ${longDate(from)}`}</div>
        </div>
      </div>
      {size === "m" && !future && (
        <div className="ds-more">
          <div className="small">{formatElapsed(elapsedParts(from, now))}</div>
          <div className="muted small clip">
            {(() => {
              const anniversary = nextAnniversary(from, now);
              const left = daysBetween(now, anniversary);
              const milestone = nextMilestone(days);
              const toGo = milestone - days;
              const next = toGo === 1 ? t("{n} days tomorrow", { n: milestone.toLocaleString(locale()) }) : t("{n} days in {left}", { n: milestone.toLocaleString(locale()), left: toGo.toLocaleString(locale()) });
              const anniv = left === 0 ? t("Happy anniversary") : left === 1 ? t("Anniversary tomorrow") : t("Anniversary in {n} days", { n: left });
              return `${anniv} · ${next}`;
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
