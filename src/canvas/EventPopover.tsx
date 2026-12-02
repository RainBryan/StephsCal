import { calendarName } from "../calendar/holidays";
import { locale, t } from "../i18n";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { CalendarEvent } from "../calendar/ics";
import { formatTime } from "../lib/format";
import { ipc } from "../lib/ipc";
import type { PinnedEvent, Settings } from "../settings/schema";

/** Web address that opens the event's day in the calendar's own site. */
export function providerDayUrl(provider: string, day: Date): string | null {
  const y = day.getFullYear();
  const m = day.getMonth() + 1;
  const d = day.getDate();
  if (provider === "google") return `https://calendar.google.com/calendar/r/day/${y}/${m}/${d}`;
  if (provider === "outlook") return `https://outlook.live.com/calendar/view/day/${y}/${m}/${d}`;
  return null;
}

/** Sites the Open button may go to (the Rust side checks this again). */
const CALENDAR_SITE = /^https:\/\/(calendar\.google\.com|outlook\.live\.com|outlook\.office\.com|outlook\.office365\.com)\//;

/** The event's own page when the calendar gives one, else its day in Google Calendar or Outlook. */
export function eventLink(e: CalendarEvent, provider: string | undefined): string | null {
  if (e.url && CALENDAR_SITE.test(e.url)) return e.url;
  return provider ? providerDayUrl(provider, e.start) : null;
}

export function whenText(e: CalendarEvent, hour12: boolean): string {
  const day = (d: Date) => d.toLocaleDateString(locale(), { weekday: "long", month: "long", day: "numeric" });
  if (e.allDay) {
    const last = new Date(e.end.getFullYear(), e.end.getMonth(), e.end.getDate() - 1);
    return last > e.start ? `${day(e.start)} – ${day(last)}` : `${day(e.start)} · ${t("All day")}`;
  }
  const sameDay = e.start.toDateString() === e.end.toDateString();
  return sameDay
    ? `${day(e.start)} · ${formatTime(e.start, hour12)} – ${formatTime(e.end, hour12)}`
    : `${day(e.start)} ${formatTime(e.start, hour12)} – ${day(e.end)} ${formatTime(e.end, hour12)}`;
}

const WIDTH = 300;

function PinIcon({ on }: { on: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
      <path d="M6 1.5h4l-.6 4.2 2.6 2.3v1.2H4V8l2.6-2.3L6 1.5Z" />
      <path d="M8 9.2V14.5" strokeLinecap="round" />
    </svg>
  );
}

interface BodyProps {
  event: CalendarEvent;
  settings: Settings;
  color: string;
  pinned: boolean;
  onPin: () => void;
  onClose: () => void;
}

/** What both the popup and a pinned card show. */
function EventCardBody({ event, settings, color, pinned, onPin, onClose }: BodyProps) {
  const [error, setError] = useState<string | null>(null);
  const calendar = settings.calendars.find((c) => c.id === event.calendarId);
  const hour12 = settings.general.timeFormat === "12h";
  const link = eventLink(event, calendar?.provider);
  // Free/busy-only calendars already call every event "Busy"; don't say it twice.
  const showStatus = event.title !== "Busy" && event.title !== "Free";

  const open = (url: string) =>
    ipc
      .openEventLink(url)
      .then(() => setError(null))
      .catch((e) => setError(typeof e === "string" ? t(e) : t("Couldn't open your browser.")));

  return (
    <>
      <div className="ep-head">
        <span className="ep-dot" style={{ background: color }} />
        <span className="ep-cal">{calendar ? calendarName(calendar) : t("Calendar")}</span>
        <button
          className={`ep-icon ep-pin${pinned ? " on" : ""}`}
          aria-label={pinned ? t("Unpin") : t("Pin to desktop")}
          title={pinned ? t("Unpin") : t("Pin to desktop")}
          onClick={onPin}
        >
          <PinIcon on={pinned} />
        </button>
        <button className="ep-icon ep-close" aria-label={t("Close")} title={t("Close")} onClick={onClose}>
          ×
        </button>
      </div>
      <div className="ep-title" title={event.title}>
        {event.title}
      </div>
      {showStatus && <div className="ep-status">{event.free ? t("Free") : t("Busy")}</div>}
      <div className="ep-when">{whenText(event, hour12)}</div>
      {event.location && <div className="ep-location">{event.location}</div>}
      {event.description && <div className="ep-desc">{event.description}</div>}
      {link && (
        <button className="btn-primary small ep-open" onClick={() => void open(link)}>
          {calendar?.provider === "outlook" ? t("Open in Outlook") : calendar?.provider === "google" ? t("Open in Google Calendar") : t("Open event")}
        </button>
      )}
      {error && <div className="ep-error">{error}</div>}
    </>
  );
}

interface PopoverProps {
  event: CalendarEvent;
  anchor: DOMRect;
  settings: Settings;
  color: string;
  onClose: () => void;
  /** Pins the card where it is (top-left, in canvas pixels). */
  onPin: (x: number, y: number) => void;
}

/** Details card for a clicked event. Closes on ×, a second click, or when the mouse leaves for a moment. */
export function EventPopover({ event, anchor, settings, color, onClose, onPin }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: anchor.right + 10, top: anchor.top });
  const leaveTimer = useRef<number>(0);

  // Keep the card on screen: prefer the right of the event, else the left; clamp vertically.
  useEffect(() => {
    const h = ref.current?.offsetHeight ?? 200;
    let left = anchor.right + 10;
    if (left + WIDTH > window.innerWidth - 8) left = Math.max(8, anchor.left - WIDTH - 10);
    const top = Math.max(8, Math.min(anchor.top, window.innerHeight - h - 8));
    setPos({ left, top });
  }, [anchor]);

  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  return (
    <div
      ref={ref}
      className="event-popover"
      style={{ left: pos.left, top: pos.top, width: WIDTH }}
      role="dialog"
      aria-label={event.title}
      onMouseEnter={() => window.clearTimeout(leaveTimer.current)}
      onMouseLeave={() => {
        leaveTimer.current = window.setTimeout(onClose, 1500);
      }}
    >
      <EventCardBody event={event} settings={settings} color={color} pinned={false} onPin={() => onPin(pos.left, pos.top)} onClose={onClose} />
    </div>
  );
}

interface PinnedProps {
  pin: PinnedEvent;
  event: CalendarEvent;
  settings: Settings;
  color: string;
  /** Saves where the card was dropped. */
  onMove: (x: number, y: number) => void;
  onUnpin: () => void;
}

/**
 * An event card pinned to the desktop. Drag it anywhere; its buttons only
 * show while the pointer is over it.
 */
export function PinnedEventCard({ pin, event, settings, color, onMove, onUnpin }: PinnedProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ dx: number; dy: number; x: number; y: number } | null>(null);

  // Stay on screen, even after a resolution change.
  const clamp = (x: number, y: number) => {
    const h = ref.current?.offsetHeight ?? 160;
    return {
      x: Math.round(Math.max(0, Math.min(x, window.innerWidth - WIDTH))),
      y: Math.round(Math.max(0, Math.min(y, window.innerHeight - h))),
    };
  };
  const at = drag ? { x: drag.x, y: drag.y } : clamp(pin.x, pin.y);

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Buttons, links and selectable text keep working normally.
    if (e.button !== 0 || (e.target as HTMLElement).closest("button, .ep-desc")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ dx: e.clientX - at.x, dy: e.clientY - at.y, x: at.x, y: at.y });
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag) setDrag({ ...drag, ...clamp(e.clientX - drag.dx, e.clientY - drag.dy) });
  };
  const up = () => {
    if (!drag) return;
    if (drag.x !== pin.x || drag.y !== pin.y) onMove(drag.x, drag.y);
    setDrag(null);
  };

  return (
    <div
      ref={ref}
      className={`event-popover pinned-card${drag ? " dragging" : ""}`}
      style={{ left: at.x, top: at.y, width: WIDTH }}
      role="dialog"
      aria-label={t("{title} (pinned)", { title: event.title })}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <EventCardBody event={event} settings={settings} color={color} pinned onPin={onUnpin} onClose={onUnpin} />
    </div>
  );
}
