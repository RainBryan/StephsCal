import { t } from "../i18n";
import { useState, type ReactNode } from "react";
import type { CalendarState } from "../calendar/useCalendars";
import { SIZE_LABEL, SIZE_PX, sizeShort, type Settings, type WidgetSize } from "../settings/schema";
import { ComboWidget } from "../widgets/combo/ComboWidget";
import { COMBO_PRESETS, comboSize, serializeCombo } from "../widgets/combo/model";
import { lookFor } from "../widgets/look";
import { Select } from "../ui/Select";
import { widgetList, type WidgetDefinition, type WidgetOptions } from "../widgets/registry";

interface Props {
  settings: Settings;
  calendar: CalendarState;
  onAdd: (type: string, size: WidgetSize, options?: WidgetOptions) => void;
  onClose: () => void;
}

const PREVIEW_BOX = 196;

/** Picker with live previews of every widget, using the user's real events and theme. */
export function WidgetGallery({ settings, calendar, onAdd, onClose }: Props) {
  return (
    <div className="gallery-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="gallery" role="dialog" aria-label={t("Add a widget")}>
        <div className="gallery-head">
          <h2>{t("Add a widget")}</h2>
          <button className="btn-ghost" onClick={onClose}>
            {t("Close")}
          </button>
        </div>
        <div className="gallery-grid">
          <ComboItem settings={settings} calendar={calendar} onAdd={onAdd} />
          {widgetList.map((def) => (
            <GalleryItem key={def.type} def={def} settings={settings} calendar={calendar} onAdd={onAdd} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Scaled-down live render of a widget for the gallery. */
function Preview({ settings, size, children }: { settings: Settings; size: WidgetSize; children: ReactNode }) {
  const px = SIZE_PX[size];
  const scale = Math.min(PREVIEW_BOX / px.width, PREVIEW_BOX / px.height, 1);
  const look = lookFor(settings, scale);
  return (
    <div className="gi-preview">
      <div
        className={`${look.className} preview`}
        {...look.data}
        style={{ ...look.style, position: "relative", width: px.width * scale, height: px.height * scale }}
      >
        <div className="widget-body" style={{ width: px.width, height: px.height, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function GalleryItem({
  def,
  settings,
  calendar,
  onAdd,
}: {
  def: WidgetDefinition;
  settings: Settings;
  calendar: CalendarState;
  onAdd: Props["onAdd"];
}) {
  const [size, setSize] = useState<WidgetSize>(def.defaultSize);
  return (
    <div className="gallery-item">
      <Preview settings={settings} size={size}>
        <def.component settings={settings} calendar={calendar} size={size} options={{}} />
      </Preview>
      <div className="gi-name">{t(def.name)}</div>
      <div className="gi-desc">{t(def.description)}</div>
      <div className="gi-actions">
        {def.sizes.length > 1 && (
          <div className="seg" role="radiogroup" aria-label={t("{name} size", { name: t(def.name) })}>
            {def.sizes.map((s) => (
              <button key={s} role="radio" aria-checked={size === s} className={size === s ? "on" : ""} title={t(SIZE_LABEL[s])} onClick={() => setSize(s)}>
                {sizeShort(s)}
              </button>
            ))}
          </div>
        )}
        <button className="btn-primary small" onClick={() => onAdd(def.type, size)}>
          {t("Add")}
        </button>
      </div>
    </div>
  );
}

/** The combo card: pick a starting preset, then customize it in edit mode. */
function ComboItem({ settings, calendar, onAdd }: { settings: Settings; calendar: CalendarState; onAdd: Props["onAdd"] }) {
  const [presetId, setPresetId] = useState(COMBO_PRESETS[0].id);
  const preset = COMBO_PRESETS.find((p) => p.id === presetId) ?? COMBO_PRESETS[0];
  const options = serializeCombo(preset.config);
  const size = comboSize(preset.config.layout, preset.config.slots.length);
  return (
    <div className="gallery-item featured">
      <Preview settings={settings} size={size}>
        <ComboWidget settings={settings} calendar={calendar} size={size} options={options} />
      </Preview>
      <div className="gi-name">{t("Combo")}</div>
      <div className="gi-desc">{t("Up to four widgets in one. Pick a start, then select it and choose Edit combo to change anything.")}</div>
      <div className="gi-actions">
        <Select
          tone="canvas"
          className="gi-select"
          label={t("Combo preset")}
          value={presetId}
          onChange={setPresetId}
          options={COMBO_PRESETS.map((p) => ({ value: p.id, label: t(p.name) }))}
        />
        <button className="btn-primary small" onClick={() => onAdd("combo", size, options)}>
          {t("Add")}
        </button>
      </div>
    </div>
  );
}
