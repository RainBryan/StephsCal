import { t } from "../i18n";
import type { CalendarRef } from "../settings/schema";
import type { OptionField, WidgetOptions } from "../widgets/registry";
import { Select } from "../ui/Select";
import { ipc } from "../lib/ipc";
import { Range } from "./LookPanel";
import { StickerPicker } from "./StickerPicker";
import { MyVersesField, VersePickerField } from "./VerseFields";

interface Props {
  fields: OptionField[];
  values: WidgetOptions;
  calendars: CalendarRef[];
  /** Extra classes from the frame: " left" and/or " up". */
  placement: string;
  onChange: (values: WidgetOptions) => void;
  onClose: () => void;
}

/** Small popover with a widget's own options, shown in edit mode. */
export function WidgetOptionsPanel({ fields, values, calendars, placement, onChange, onClose }: Props) {
  const set = (key: string, value: string | number) => onChange({ ...values, [key]: value });
  const val = (f: OptionField) => values[f.key] ?? f.default;

  // Countdown: only show the fields for the chosen mode.
  const mode = values.mode ?? fields.find((f) => f.key === "mode")?.default;
  const all: WidgetOptions = { ...Object.fromEntries(fields.map((f) => [f.key, f.default])), ...values };
  const visible = fields.filter((f) => !(mode === "event" && f.key === "date") && !(mode === "date" && f.key === "query") && (!f.showIf || f.showIf(all)));

  return (
    <div className={`options-panel${placement}`} role="dialog" aria-label={t("Widget options")}>
      {visible.map((f) => (
        <div key={f.key} className="op-field">
          <span>{t(f.label)}</span>
          {f.type === "select" ? (
            <Select
              tone="canvas"
              label={t(f.label)}
              value={String(val(f))}
              onChange={(v) => {
                const choice = f.choices.find((c) => String(c.value) === v);
                if (choice) set(f.key, choice.value);
              }}
              options={f.choices.map((c) => ({ value: String(c.value), label: t(c.label) }))}
            />
          ) : f.type === "folder" ? (
            <div className="op-folder">
              <span className="op-folder-name" title={String(val(f)) || undefined}>
                {String(val(f)).split(/[\\/]/).filter(Boolean).pop() || t("No folder yet")}
              </span>
              <button
                className="btn-tool"
                onClick={() =>
                  void ipc
                    .pickPhotoFolder()
                    .then((folder) => folder && set(f.key, folder))
                    .catch(() => undefined)
                }
              >
                {t("Choose folder")}
              </button>
            </div>
          ) : f.type === "sticker" ? (
            <StickerPicker value={String(val(f))} onPick={(kind) => set(f.key, kind)} />
          ) : f.type === "verse" ? (
            <VersePickerField label={t(f.label)} values={all} value={String(val(f))} onPick={(v) => set(f.key, v)} />
          ) : f.type === "my-verses" ? (
            <MyVersesField onAdded={(id) => all.change === "keep" && set("pick", id)} />
          ) : f.type === "angle" ? (
            <Range label={t(f.label)} hideLabel value={Number(val(f)) || 0} min={-180} max={180} step={5} unit="°" onChange={(v) => set(f.key, v)} />
          ) : f.type === "calendar" ? (
            <Select
              tone="canvas"
              label={t(f.label)}
              value={String(val(f))}
              onChange={(v) => set(f.key, v)}
              options={[{ value: "", label: t("Any calendar") }, ...calendars.map((c) => ({ value: c.id, label: c.name }))]}
            />
          ) : (
            <input
              className="text"
              type={f.type === "date" ? "date" : "text"}
              value={String(val(f))}
              placeholder={f.type === "text" && f.placeholder ? t(f.placeholder) : undefined}
              maxLength={80}
              onChange={(e) => set(f.key, e.target.value)}
              aria-label={t(f.label)}
            />
          )}
        </div>
      ))}
      <button className="btn-primary small" onClick={onClose}>
        {t("Done")}
      </button>
    </div>
  );
}
