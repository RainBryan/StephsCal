import { locale, t } from "../i18n";
import { useLayoutEffect, useRef, useState, type WheelEvent } from "react";
import { useNow } from "../lib/useNow";
import { eventsOnDay, timelineLayout } from "./lib/dates";
import { useEventClick as useEventClickProps, useInteraction } from "./interaction";
import { Caption, EmptyNote, EventChip, evVars } from "./parts";
import type { WidgetProps } from "./registry";

const HOUR_PX = 28;
/** Room above the first visible hour so its label isn't clipped. */
const TOP_PAD = 8;

/** #8: today hour by hour, scrolled so the current time sits near the top. */
export function TimelineWidget({ settings, calendar }: WidgetProps) {
  const now = useNow(60_000);
  const hour12 = settings.general.timeFormat === "12h";
  const items = timelineLayout(calendar.events, now);
  const allDay = eventsOnDay(calendar.events, now).filter((e) => e.allDay);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const viewport = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  // Interactive: the mouse wheel scrolls through the day (offset in px).
  const { interactive } = useInteraction();
  const [scroll, setScroll] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Show from one hour before now, but never past the end of the day.
  const totalPx = 24 * HOUR_PX;
  const maxOffset = Math.max(0, totalPx - height + TOP_PAD * 2);
  const autoOffset = Math.max(0, Math.min(((nowMin - 60) / 60) * HOUR_PX, maxOffset));
  const offset = interactive && scroll !== null ? Math.max(0, Math.min(scroll, maxOffset)) : autoOffset;
  const onWheel = (e: WheelEvent) => {
    if (!interactive) return;
    setScroll(Math.max(0, Math.min((scroll ?? autoOffset) + e.deltaY * 0.5, maxOffset)));
  };
  const hourLabel = (h: number) =>
    new Date(2000, 0, 1, h).toLocaleTimeString(locale(), { hour: "numeric", hour12 }).replace(/\s?([AP])M$/i, (_, a) => a.toLowerCase());

  return (
    <div className="col timeline" style={{ position: "relative" }}>
      <Caption>{t("Today")}</Caption>
      {allDay.length > 0 && (
        <div className="tl-allday">
          {allDay.slice(0, 2).map((e) => {
            const c = calendar.colors[e.calendarId];
            return (
              <EventChip key={e.key} event={e} color={c}>
                <div className="ec-title">{e.title}</div>
              </EventChip>
            );
          })}
          {allDay.length > 2 && <div className="more">+{allDay.length - 2} more</div>}
        </div>
      )}
      {!calendar.hasCalendars && <EmptyNote>{t("Add a calendar to get started")}</EmptyNote>}
      {calendar.hasCalendars && !items.some((it) => it.event.end > now) && (
        <div className="tl-empty muted small">{t("Nothing else today")}</div>
      )}
      <div className="tl-viewport" ref={viewport} onWheel={onWheel} onDoubleClick={() => setScroll(null)}>
        <div className="tl-track" style={{ height: totalPx, transform: `translateY(${TOP_PAD - offset}px)` }}>
          {Array.from({ length: 24 }, (_, h) => (
            <div key={h} className="tl-hour" style={{ top: h * HOUR_PX }}>
              <span className="tl-label">{hourLabel(h)}</span>
            </div>
          ))}
          <div className="tl-now" style={{ top: (nowMin / 60) * HOUR_PX }} />
          {items.map((it) => {
            const c = calendar.colors[it.event.calendarId];
            const h = Math.max(13, (it.height / 60) * HOUR_PX - 2);
            return (
              <TimelineEvent
                key={it.event.key}
                event={it.event}
                className={`tl-event${h < 22 ? " short" : ""}`}
                style={{
                  top: (it.top / 60) * HOUR_PX + 1,
                  height: h,
                  left: `calc(34px + (100% - 34px) * ${it.column / it.columns})`,
                  width: `calc((100% - 34px) / ${it.columns} - 2px)`,
                  ...evVars(c),
                }}
              >
                <span className="ec-title">{it.event.title}</span>
              </TimelineEvent>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TimelineEvent({ event, className, style, children }: { event: import("../calendar/ics").CalendarEvent; className: string; style: React.CSSProperties; children: React.ReactNode }) {
  const click = useEventClickProps(event);
  return (
    <div className={className} style={style} {...click}>
      {children}
    </div>
  );
}
