import { tr } from "../i18n/rich";
import { t } from "../i18n";
import { useEffect, useState } from "react";
import { ipc, on, type MonitorSummary } from "../lib/ipc";
import { SIZE_LABEL, type Settings, type WidgetInstance } from "../settings/schema";
import { parseCombo, SLOT_KINDS } from "../widgets/combo/model";
import { widgetRegistry } from "../widgets/registry";
import { Section, Toggle } from "./controls";
import { Select } from "../ui/Select";
import { addMenuItems, type MenuItem } from "../ui/ContextMenu";
import { MonitorMap } from "./MonitorMap";

interface Props {
  settings: Settings;
  update: (change: (s: Settings) => Settings) => Promise<void>;
}

export function monitorLabel(m: MonitorSummary, index: number): string {
  return `${m.primary ? t("Display {n} (main)", { n: index + 1 }) : t("Display {n}", { n: index + 1 })} · ${m.width}×${m.height}`;
}

export function widgetName(w: WidgetInstance): string {
  if (w.type === "combo") {
    const c = parseCombo(w.options);
    return t("Combo: {slots}", { slots: c.slots.map((s) => t(SLOT_KINDS[s].label)).join(" + ") });
  }
  const name = widgetRegistry[w.type]?.name;
  return name ? t(name) : t("Unknown widget");
}

/** Every placed widget, grouped by monitor. */
export function WidgetsPage({ settings, update }: Props) {
  const [monitors, setMonitors] = useState<MonitorSummary[]>([]);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [hot, setHot] = useState<string | null>(null);

  useEffect(() => {
    let off: (() => void) | undefined;
    const load = () => ipc.listMonitors().then((m) => setMonitors([...m].sort((a, b) => a.x - b.x))).catch(() => setMonitors([]));
    void load();
    on<null>("monitors-changed", () => void load()).then((u) => (off = u));
    return () => off?.();
  }, []);

  const primary = monitors.find((m) => m.primary);
  const monitorOf = (w: WidgetInstance) => (w.monitorId && monitors.some((m) => m.id === w.monitorId) ? w.monitorId : primary?.id ?? "");
  const patch = (id: string, change: Partial<WidgetInstance>) =>
    update((s) => ({ ...s, widgets: s.widgets.map((w) => (w.id === id ? { ...w, ...change } : w)) }));
  const remove = (id: string) => update((s) => ({ ...s, widgets: s.widgets.filter((w) => w.id !== id) }));

  // Right-click a widget's row or its box on the map. Remove only opens the confirm.
  const menuFor = (w: WidgetInstance): MenuItem[] => [
    { label: t("Interactive"), checked: w.interactive, onSelect: () => void patch(w.id, { interactive: !w.interactive }) },
    { label: t("Locked"), checked: w.locked, onSelect: () => void patch(w.id, { locked: !w.locked }) },
    "separator",
    ...monitors.flatMap((m, i): MenuItem[] =>
      monitors.length > 1 && m.id !== monitorOf(w)
        ? [{ label: t("Move to {display}", { display: m.primary ? t("Display {n} (main)", { n: i + 1 }) : t("Display {n}", { n: i + 1 }) }), onSelect: () => void patch(w.id, { monitorId: m.id }) }]
        : [],
    ),
    "separator",
    {
      label: t("Remove"),
      danger: true,
      onSelect: () => {
        setConfirm(w.id);
        requestAnimationFrame(() => document.querySelector(`[data-widget-row="${CSS.escape(w.id)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
      },
    },
  ];

  const groups = monitors.length
    ? monitors.map((m, i) => ({ id: m.id, label: monitorLabel(m, i), widgets: settings.widgets.filter((w) => monitorOf(w) === m.id) }))
    : [{ id: "", label: t("Your desktop"), widgets: settings.widgets }];

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>{t("Widgets")}</h1>
          <p className="subtle">{t("Everything on your desktop. To add or move widgets, open edit mode.")}</p>
        </div>
        <button className="btn primary" onClick={() => void ipc.setEditMode(true)}>
          {t("Edit widgets")}
        </button>
      </header>

      {monitors.length > 0 && settings.widgets.length > 0 && (
        <MonitorMap
          monitors={monitors}
          widgets={settings.widgets}
          appearance={settings.appearance}
          monitorOf={monitorOf}
          nameOf={widgetName}
          hot={hot}
          onHot={setHot}
          menuFor={menuFor}
        />
      )}

      <p className="note">
        {tr(
          "**Interactive** widgets can be clicked: open event details, change months and scroll lists. They sit just above your desktop icons instead of behind them, and clicks anywhere else still go to your desktop.",
        )}
      </p>

      {settings.widgets.length === 0 && (
        <section className="card add first">
          <div className="empty">
            <h2>{t("No widgets yet")}</h2>
            <p className="subtle">{t("Open edit mode and select Add widget.")}</p>
          </div>
        </section>
      )}

      {groups.map(
        (g) =>
          g.widgets.length > 0 && (
            <Section key={g.id || "all"} title={g.label}>
              {g.widgets.map((w) => (
                <div
                  key={w.id}
                  className={`set-row widget-row${hot === w.id ? " hot" : ""}`}
                  onMouseEnter={() => setHot(w.id)}
                  onMouseLeave={() => setHot(null)}
                  data-widget-row={w.id}
                  onContextMenu={(e) => addMenuItems(e, menuFor(w))}
                >
                  <div className="set-text">
                    <div className="set-label" title={widgetName(w)}>
                      {widgetName(w)}
                    </div>
                    <div className="set-hint">{t(SIZE_LABEL[w.size])}</div>
                  </div>
                  <div className="set-control">
                    {monitors.length > 1 && (
                      <Select
                        label={t("Display")}
                        value={monitorOf(w)}
                        minWidth={150}
                        onChange={(v) => void patch(w.id, { monitorId: v })}
                        options={monitors.map((m, i) => ({ value: m.id, label: m.primary ? t("Display {n} (main)", { n: i + 1 }) : t("Display {n}", { n: i + 1 }) }))}
                      />
                    )}
                    <label className="mini-toggle">
                      <span>{t("Interactive")}</span>
                      <Toggle label={t("Interactive")} checked={w.interactive} onChange={(v) => void patch(w.id, { interactive: v })} />
                    </label>
                    <label className="mini-toggle">
                      <span>{t("Locked")}</span>
                      <Toggle label={t("Locked")} checked={w.locked} onChange={(v) => void patch(w.id, { locked: v })} />
                    </label>
                    {confirm === w.id ? (
                      <>
                        <button className="btn danger" onClick={() => void remove(w.id)}>
                          {t("Remove")}
                        </button>
                        <button className="btn" onClick={() => setConfirm(null)}>
                          {t("Cancel")}
                        </button>
                      </>
                    ) : (
                      <button className="btn subtle-danger" onClick={() => setConfirm(w.id)}>
                        {t("Remove")}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </Section>
          ),
      )}
    </div>
  );
}
