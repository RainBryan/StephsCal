import { useNow } from "../lib/useNow";
import { Caption, MonthGrid, monthName } from "./parts";
import { useMonthNav } from "./interaction";
import type { WidgetProps } from "./registry";

/** #11: a month calendar on its own. Large adds event dots and bigger days. */
export function SmallMonthWidget({ settings, calendar, size, options }: WidgetProps) {
  const now = useNow(60_000);
  const nav = useMonthNav();
  const offset = (Number(options.offset) || 0) + nav.offset;
  const shown = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return (
    <div className={`col small-month sm-${size}`}>
      <Caption>
        {monthName(shown.getFullYear(), shown.getMonth())}
        {(size === "l" || shown.getFullYear() !== now.getFullYear()) && <span className="muted"> {shown.getFullYear()}</span>}
        {nav.controls}
      </Caption>
      <MonthGrid
        year={shown.getFullYear()}
        month={shown.getMonth()}
        today={now}
        weekStartsOn={settings.general.weekStartsOn}
        look={settings.appearance}
            colors={calendar.colors}
        events={calendar.events}
        hideOutside={size === "s"}
      />
    </div>
  );
}
