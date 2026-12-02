import { t } from "../i18n";
import type { PlacementStatus } from "../lib/ipc";
import { GAP_CHOICES, GRID_SIZES, type Settings } from "../settings/schema";
import { GridIcon, InfoIcon, LockIcon, MoveIcon, PlusIcon } from "./icons";
import { Select } from "../ui/Select";

interface Props {
  settings: Settings;
  placement: PlacementStatus | null;
  widgetCount: number;
  onChange: (next: Settings) => void;
  onAdd: () => void;
  onDone: () => void;
}

/** Floating toolbar shown on the primary monitor while editing. */
export function EditToolbar({ settings, placement, widgetCount, onChange, onAdd, onDone }: Props) {
  const p = settings.placement;
  const set = (patch: Partial<Settings["placement"]>) =>
    onChange({ ...settings, placement: { ...p, ...patch } });

  return (
    <div className="toolbar-wrap">
      <div className="toolbar" role="toolbar" aria-label={t("Edit widgets")}>
        <div className="toolbar-title">
          <MoveIcon />
          <span>{t("Editing widgets")}</span>
        </div>
        <div className="toolbar-sep" />
        <button className="btn-tool" onClick={onAdd}>
          <PlusIcon />
          <span>{t("Add widget")}</span>
        </button>
        <div className="toolbar-sep" />
        <label className="toggle">
          <input type="checkbox" checked={p.snapToGrid} onChange={(e) => set({ snapToGrid: e.target.checked })} />
          <span className="switch" aria-hidden="true" />
          <GridIcon />
          <span>{t("Snap to grid")}</span>
        </label>
        <Select
          tone="canvas"
          label={t("Grid size")}
          value={p.gridSize}
          disabled={!p.snapToGrid}
          minWidth={78}
          onChange={(v) => set({ gridSize: v })}
          options={GRID_SIZES.map((g) => ({ value: g as number, label: `${g} px` }))}
        />
        <div className="toolbar-sep" />
        <label className="toggle" title={t("Line widgets up with the screen and each other while dragging. Hold Alt to drag freely.")}>
          <input type="checkbox" checked={p.guides} onChange={(e) => set({ guides: e.target.checked })} />
          <span className="switch" aria-hidden="true" />
          <span>{t("Smart guides")}</span>
        </label>
        <Select
          tone="canvas"
          label={t("Gap from edges and between widgets")}
          value={p.gap}
          minWidth={92}
          onChange={(v) => set({ gap: v })}
          options={GAP_CHOICES.map((g) => ({ value: g as number, label: g === 0 ? t("No gap") : `Gap ${g}` }))}
        />
        <div className="toolbar-sep" />
        <label className="toggle">
          <input type="checkbox" checked={p.locked} onChange={(e) => set({ locked: e.target.checked })} />
          <span className="switch" aria-hidden="true" />
          <LockIcon />
          <span>{t("Lock positions")}</span>
        </label>
        <div className="toolbar-sep" />
        <button className="btn-primary" onClick={onDone}>
          {t("Done")}
        </button>
      </div>
      <div className="toolbar-hint">
        {placement?.reason ? (
          <>
            <InfoIcon /> {t(placement.reason)}
          </>
        ) : widgetCount === 0 ? (
          t("This screen has no widgets yet. Select Add widget to place one.")
        ) : p.locked ? (
          t("Positions are locked. Turn off Lock positions to move widgets.")
        ) : (
          p.guides
            ? t("Drag to move; widgets line up with the screen and each other (hold Alt to drag freely). Arrow keys nudge, Shift + arrow moves by the gap.")
            : t("Drag to move. Arrow keys nudge the selected widget, Shift + arrow moves by the gap. Press Esc when you're done.")
        )}
      </div>
    </div>
  );
}
