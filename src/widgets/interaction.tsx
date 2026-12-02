/**
 * Interactive widgets (on the front canvas) can be clicked. Widgets read this
 * context instead of taking extra props, so combo slots get it for free.
 */
import { t } from "../i18n";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { CalendarEvent } from "../calendar/ics";

export interface Interaction {
  interactive: boolean;
  /** Opens the event details card next to `anchor` (viewport coordinates). */
  openEvent: (event: CalendarEvent, anchor: DOMRect) => void;
}

const Ctx = createContext<Interaction>({ interactive: false, openEvent: () => undefined });

export function InteractionProvider({ value, children }: { value: Interaction; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useInteraction = () => useContext(Ctx);

/** Props that make an event element open its details when interactive. */
export function useEventClick(event: CalendarEvent | undefined) {
  const { interactive, openEvent } = useInteraction();
  if (!interactive || !event) return {};
  return {
    role: "button",
    tabIndex: 0,
    "data-clickable": "1",
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      e.stopPropagation();
      openEvent(event, e.currentTarget.getBoundingClientRect());
    },
  };
}

/** Month offset with ‹ › and Today controls, only when interactive. */
export function useMonthNav() {
  const { interactive } = useInteraction();
  const [offset, setOffset] = useState(0);
  const controls = interactive ? (
    <span className="month-nav">
      {offset !== 0 && (
        <button className="mn-btn today-btn" onClick={() => setOffset(0)} aria-label={t("Back to this month")}>
          {t("Today")}
        </button>
      )}
      <button className="mn-btn" onClick={() => setOffset((o) => o - 1)} aria-label={t("Previous month")}>
        ‹
      </button>
      <button className="mn-btn" onClick={() => setOffset((o) => o + 1)} aria-label={t("Next month")}>
        ›
      </button>
    </span>
  ) : null;
  return { offset: interactive ? offset : 0, controls };
}
