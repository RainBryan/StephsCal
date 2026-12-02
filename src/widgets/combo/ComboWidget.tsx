import type { CSSProperties } from "react";
import { SIZE_UNITS } from "../../settings/schema";
import { lookFor, widgetLook } from "../look";
import { widgetRegistry, type WidgetProps } from "../registry";
import { parseCombo, slotAreas, SLOT_KINDS } from "./model";

/**
 * #13 Combo: up to four compact widgets in one frame. Each slot renders the
 * real widget at small size, so every widget improvement shows up here too.
 */
export function ComboWidget({ settings, calendar, size, options }: WidgetProps) {
  const combo = parseCombo(options);
  const units = SIZE_UNITS[size];
  const areas = slotAreas(combo.layout, combo.slots.length);
  const style = {
    gridTemplateColumns: `repeat(${units.cols}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${units.rows}, minmax(0, 1fr))`,
  } as CSSProperties;

  return (
    <div className={`combo${combo.separate ? " separate" : ""}`} style={style}>
      {combo.slots.map((kind, i) => {
        const slot = SLOT_KINDS[kind];
        const def = widgetRegistry[slot.widget];
        if (!def) return null;
        // A slot spanning two cells (3-slot grid) renders as medium.
        const slotSize = areas[i].col.includes("span") ? "m" : "s";
        const content = (
          <def.component settings={settings} calendar={calendar} size={slotSize} options={{ ...slot.options }} />
        );
        const place = { gridColumn: areas[i].col, gridRow: areas[i].row } as CSSProperties;
        if (!combo.separate) {
          return (
            <div key={`${kind}-${i}`} className="combo-slot" style={place}>
              {content}
            </div>
          );
        }
        // Separate cards: each slot gets its own background, optionally its own theme.
        // A slot's own built-in theme, else the widget's (a custom theme too).
        const own = combo.themes[i];
        const look = own ? widgetLook({ ...settings.appearance, theme: own }, 1) : lookFor(settings, 1);
        return (
          <div key={`${kind}-${i}`} className={look.className.replace(/^widget /, "combo-card ")} {...look.data} style={{ ...look.style, ...place }}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
