import { t } from "../i18n";
import type { MonitorSummary } from "../lib/ipc";
import type { Settings, WidgetInstance } from "../settings/schema";
import { addMenuItems, type MenuItem } from "../ui/ContextMenu";
import { layoutMonitorMap, type MapBox } from "./mapLayout";

interface Props {
  monitors: MonitorSummary[];
  widgets: WidgetInstance[];
  appearance: Settings["appearance"];
  monitorOf: (w: WidgetInstance) => string;
  nameOf: (w: WidgetInstance) => string;
  /** Widget highlighted on both the map and the list. */
  hot: string | null;
  onHot: (id: string | null) => void;
  /** Right-click menu for a widget's box. */
  menuFor?: (w: WidgetInstance) => MenuItem[];
}

/** Tallest the map gets, in CSS pixels. */
const MAX_HEIGHT = 190;

const place = (b: MapBox) => ({ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` });

/** A glass miniature of every display, numbered, with each widget where it sits. */
export function MonitorMap({ monitors, widgets, appearance, monitorOf, nameOf, hot, onHot, menuFor }: Props) {
  const map = layoutMonitorMap(monitors, widgets, appearance, monitorOf);
  if (map.monitors.length === 0) return null;
  const byId = new Map(widgets.map((w) => [w.id, w]));
  return (
    <div className="monitor-map" role="img" aria-label={map.monitors.length === 1 ? t("Your display and its widgets") : t("Your {n} displays and their widgets", { n: map.monitors.length })}>
      <div className="mm-stage" style={{ aspectRatio: String(map.aspect), width: `min(100%, ${Math.round(MAX_HEIGHT * map.aspect)}px)` }}>
        {map.monitors.map((m) => (
          <div key={m.id} className="mm-monitor" style={place(m.box)}>
            <div className="mm-screen">
              <span className="mm-number" aria-hidden>
                {m.number}
              </span>
              {m.primary && map.monitors.length > 1 && <span className="mm-main">{t("Main")}</span>}
              {m.widgets.map((w) => {
                const inst = byId.get(w.id);
                return (
                  <div
                    key={w.id}
                    className={`mm-widget${hot === w.id ? " hot" : ""}`}
                    style={place(w.box)}
                    title={inst ? nameOf(inst) : undefined}
                    onMouseEnter={() => onHot(w.id)}
                    onMouseLeave={() => onHot(null)}
                    onContextMenu={(e) => inst && menuFor && addMenuItems(e, menuFor(inst))}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
