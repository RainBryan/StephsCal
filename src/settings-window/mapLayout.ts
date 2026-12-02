import type { MonitorSummary } from "../lib/ipc";
import { clampToBounds } from "../canvas/layout";
import { effectiveScale, isAutoPlaced, widgetPx, type Settings, type WidgetInstance } from "../settings/schema";

/** A box in percent of its parent (0–100). */
export interface MapBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MapMonitor {
  id: string;
  /** 1-based, in the order given (the Widgets page sorts left to right). */
  number: number;
  primary: boolean;
  /** Where the monitor sits in the whole map. */
  box: MapBox;
  /** Where each widget sits on that monitor. */
  widgets: Array<{ id: string; box: MapBox }>;
}

export interface MonitorMapLayout {
  /** Width ÷ height of the whole arrangement. */
  aspect: number;
  monitors: MapMonitor[];
}

const pct = (v: number, of: number) => (of > 0 ? (v / of) * 100 : 0);

/**
 * Lays out a miniature of the user's displays (as arranged in Windows display
 * settings) with every widget where it really is. Monitor rectangles are in
 * physical pixels; widget positions are in CSS pixels (physical ÷ display
 * scale), and widgets are clamped on screen just like the canvases do.
 */
export function layoutMonitorMap(
  monitors: MonitorSummary[],
  widgets: WidgetInstance[],
  appearance: Settings["appearance"],
  monitorOf: (w: WidgetInstance) => string,
): MonitorMapLayout {
  if (monitors.length === 0) return { aspect: 16 / 9, monitors: [] };
  const minX = Math.min(...monitors.map((m) => m.x));
  const minY = Math.min(...monitors.map((m) => m.y));
  const maxX = Math.max(...monitors.map((m) => m.x + m.width));
  const maxY = Math.max(...monitors.map((m) => m.y + m.height));
  const totalW = maxX - minX;
  const totalH = maxY - minY;

  return {
    aspect: totalH > 0 ? totalW / totalH : 16 / 9,
    monitors: monitors.map((m, i) => {
      const scale = m.scale > 0 ? m.scale : 1;
      const screen = { width: m.width / scale, height: m.height / scale };
      const s = effectiveScale(appearance, screen);
      return {
        id: m.id,
        number: i + 1,
        primary: m.primary,
        box: { left: pct(m.x - minX, totalW), top: pct(m.y - minY, totalH), width: pct(m.width, totalW), height: pct(m.height, totalH) },
        widgets: widgets
          .filter((w) => !isAutoPlaced(w) && monitorOf(w) === m.id)
          .map((w) => {
            const px = widgetPx(w, s, screen);
            const r = clampToBounds(
              { x: w.x, y: w.y, width: Math.min(px.width, screen.width), height: Math.min(px.height, screen.height) },
              screen,
            );
            return {
              id: w.id,
              box: { left: pct(r.x, screen.width), top: pct(r.y, screen.height), width: pct(r.width, screen.width), height: pct(r.height, screen.height) },
            };
          }),
      };
    }),
  };
}
