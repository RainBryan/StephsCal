/**
 * Developer preview: every widget in every size, with made-up events, in a
 * normal browser (no Tauri needed). Run `npm run dev` and open
 * http://localhost:1420/preview.html. Not part of the app bundle.
 * Query params override appearance, e.g. ?theme=paper&eventStyle=tint&screen=laptop
 */
import React, { useState } from "react";
import { installFonts } from "../fonts";
import ReactDOM from "react-dom/client";
import type { CalendarEvent } from "../calendar/ics";
import type { CalendarState } from "../calendar/useCalendars";
import { defaultSettings, effectiveScale, migrate, SIZE_PX, type Settings } from "../settings/schema";
import { widgetLook } from "../widgets/look";
import { widgetList } from "../widgets/registry";
import "../styles.css";
import "../widgets/widgets.css";
import "../canvas/edit.css";
import "../widgets/combo/combo.css";
import { AppearancePage } from "../settings-window/AppearancePage";
import { useAppTheme } from "../settings-window/theme";
import { setLanguage } from "../i18n";
import { Setup } from "../settings-window/Setup";
import { MonitorMap } from "../settings-window/MonitorMap";
import { widgetName } from "../settings-window/WidgetsPage";
import type { MonitorSummary } from "../lib/ipc";
import type { WidgetInstance } from "../settings/schema";
import { EventPopover } from "../canvas/EventPopover";
import { InteractionProvider } from "../widgets/interaction";
import { ComboBuilder } from "../canvas/ComboBuilder";
import { ComboWidget } from "../widgets/combo/ComboWidget";
import { COMBO_PRESETS, comboSize, parseCombo, serializeCombo, type ComboConfig } from "../widgets/combo/model";
import type { WidgetOptions } from "../widgets/registry";
import "../settings-window/settings.css";
import { SAMPLE_CALENDARS, SAMPLE_OPTIONS, sampleCalendar } from "./sample";
import { installTauriMock } from "./tauriMock";

installTauriMock({ settings: defaultSettings(), monitors: [] });

const SCREENS: Record<string, { width: number; height: number; label: string }> = {
  laptop: { width: 1366, height: 768, label: "Small laptop 1366×768" },
  fhd: { width: 1920, height: 1080, label: "1080p" },
  vertical: { width: 1080, height: 1920, label: "Vertical 1080×1920" },
  ultrawide: { width: 3440, height: 1440, label: "Ultrawide 3440×1440" },
  uhd: { width: 3840, height: 2160, label: "4K at 100%" },
};

const calendar: CalendarState = sampleCalendar();

type A = Settings["appearance"];
const CHOICES: Partial<Record<keyof A, readonly (string | boolean)[]>> = {
  theme: ["dark", "midnight", "glass", "frost", "paper", "solid", "minimal"],
  todayMarker: ["circle", "rounded", "square", "ring", "underline"],
  eventStyle: ["filled", "tint", "outline", "bar"],
  dotStyle: ["dot", "bar", "none"],
  dotColor: ["accent", "calendar"],
  font: ["segoe", "bahnschrift", "georgia", "trebuchet", "candara", "cascadia", "arial"],
  numberWeight: ["light", "regular", "bold"],
  density: ["comfortable", "compact"],
  border: ["theme", "none", "custom"],
  weekNumbers: [false, true],
  highlightWeekends: [false, true],
  showOtherMonths: [true, false],
  uppercaseHeadings: [true, false],
};

function initial(): { a: A; screen: string } {
  const q = new URLSearchParams(location.search);
  const raw: Record<string, unknown> = {};
  for (const [k, v] of q) if (k !== "screen") raw[k] = v === "true" ? true : v === "false" ? false : isNaN(Number(v)) ? v : Number(v);
  return { a: migrate({ appearance: { ...defaultSettings().appearance, ...raw } }).appearance, screen: q.get("screen") ?? "fhd" };
}

function Preview() {
  const init = initial();
  const [a, setA] = useState<A>(init.a);
  const [screen, setScreen] = useState(init.screen);
  const settings: Settings = { ...defaultSettings(), appearance: a, calendars: SAMPLE_CALENDARS };
  const scr = SCREENS[screen];
  const scale = effectiveScale(a, scr);
  // Widgets render at the CSS-px size they'd have on that screen.
  const pageScale = scale;
  const look = widgetLook(a, pageScale);
  const set = <K extends keyof A>(k: K, v: A[K]) => setA({ ...a, [k]: v });
  // ?interactive=1 previews clickable widgets (event details, month arrows, scrolling).
  const interactive = new URLSearchParams(location.search).get("interactive") === "1";
  const [pop, setPop] = useState<{ event: CalendarEvent; anchor: DOMRect } | null>(null);

  return (
    <div style={{ height: "100vh", overflow: "auto", background: "linear-gradient(160deg,#55708f,#2a3b52 60%,#1a2534)", padding: 20, userSelect: "text", color: "#fff", fontSize: 12 }}>
      <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 10px", marginBottom: 16 }}>
        <b>screen</b>
        <span>
          {Object.entries(SCREENS).map(([k, s]) => (
            <button key={k} onClick={() => setScreen(k)} style={{ fontWeight: k === screen ? 700 : 400, marginRight: 4 }}>
              {s.label}
            </button>
          ))}{" "}
          auto-fit ×{autoLabel(a, scr)}
        </span>
        {(Object.keys(CHOICES) as (keyof A)[]).map((k) => (
          <React.Fragment key={k}>
            <b>{k}</b>
            <span>
              {CHOICES[k]!.map((v) => (
                <button key={String(v)} data-k={k} data-v={String(v)} onClick={() => set(k, v as never)} style={{ fontWeight: a[k] === v ? 700 : 400, marginRight: 4 }}>
                  {String(v)}
                </button>
              ))}
            </span>
          </React.Fragment>
        ))}
        <b>textScale</b>
        <input type="range" min={0.85} max={1.25} step={0.05} value={a.textScale} onChange={(e) => set("textScale", Number(e.target.value))} />
        <b>shadow</b>
        <input type="range" min={0} max={100} step={5} value={a.shadow} onChange={(e) => set("shadow", Number(e.target.value))} />
      </div>
      <InteractionProvider value={{ interactive, openEvent: (event, anchor) => setPop({ event, anchor }) }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20 * pageScale, alignItems: "flex-start" }}>
        {widgetList.flatMap((def) =>
          def.sizes.map((size) => {
            const px = SIZE_PX[size];
            return (
              <div key={`${def.type}-${size}`} data-preview={`${def.type}-${size}`}>
                <div style={{ color: "#dfe6ee", marginBottom: 4 }}>
                  {def.name} · {size.toUpperCase()}
                </div>
                <div className={look.className} {...look.data} style={{ ...look.style, position: "relative", width: px.width * pageScale, height: px.height * pageScale }}>
                  <div className="widget-body" style={{ width: px.width, height: px.height, transform: `scale(${pageScale})`, transformOrigin: "0 0" }}>
                    <def.component settings={settings} calendar={calendar} size={size} options={SAMPLE_OPTIONS[def.type] ?? {}} />
                  </div>
                </div>
              </div>
            );
          }),
        )}
      </div>
      </InteractionProvider>
      {pop && (
        <EventPopover
          event={pop.event}
          anchor={pop.anchor}
          settings={{ ...settings, calendars: [{ id: pop.event.calendarId, name: "Family", color: "#5a9fd8", enabled: true, refreshMinutes: 15, provider: "google", holiday: null }] }}
          color={calendar.colors[pop.event.calendarId]}
          onClose={() => setPop(null)}
          onPin={() => setPop(null)}
        />
      )}
    </div>
  );
}

function autoLabel(a: A, scr: { width: number; height: number }) {
  return effectiveScale({ ...a, scale: 1 }, scr).toFixed(2);
}

/** Settings previews follow the app theme and language like the real window (?theme=light|dark, ?lang=es). */
function usePreviewTheme(s: Settings) {
  const q = new URLSearchParams(location.search);
  setLanguage(q.get("lang") ?? s.general.language);
  useAppTheme((q.get("theme") as Settings["general"]["appTheme"] | null) ?? s.general.appTheme, false);
}

/** ?page=appearance shows the Settings window's Appearance page with sample data. */
function AppearancePreview() {
  const [s, setS] = useState<Settings>(defaultSettings());
  usePreviewTheme(s);
  return (
    <div className="settings" style={{ background: "var(--mica)", height: "100vh" }}>
      <main className="content">
        <AppearancePage settings={s} update={async (f) => setS((prev) => f(prev))} sampleCalendar={calendar} />
      </main>
    </div>
  );
}

/** ?page=combos: every combo preset, 3/4-slot layouts, and a live builder. */
const EXTRA_COMBOS: Array<[string, ComboConfig]> = [
  ["Row of 3", { layout: "row", slots: ["big-date", "month", "next-day"], separate: false, themes: ["", "", ""] }],
  ["Row of 4 (separate)", { layout: "row", slots: ["clock", "month", "up-next", "free-time"], separate: true, themes: ["", "paper", "", "midnight"] }],
  ["Grid of 3", { layout: "grid", slots: ["month", "clock", "agenda"], separate: false, themes: ["", "", ""] }],
  ["Column of 3", { layout: "column", slots: ["big-date", "month", "next-day"], separate: false, themes: ["", "", ""] }],
];

function ComboFrame({ settings, options }: { settings: Settings; options: WidgetOptions }) {
  const c = parseCombo(options);
  const size = comboSize(c.layout, c.slots.length);
  const px = SIZE_PX[size];
  const look = widgetLook(settings.appearance, 1);
  return (
    <div className={look.className} {...look.data} style={{ ...look.style, position: "relative", width: px.width, height: px.height }}>
      <div className="widget-body" style={{ width: px.width, height: px.height }}>
        <ComboWidget settings={settings} calendar={calendar} size={size} options={options} />
      </div>
    </div>
  );
}

function CombosPreview() {
  const settings = { ...defaultSettings(), appearance: initial().a };
  const [play, setPlay] = useState<WidgetOptions>(serializeCombo(COMBO_PRESETS[0].config));
  const items: Array<[string, WidgetOptions]> = [
    ...COMBO_PRESETS.map((p): [string, WidgetOptions] => [p.name, serializeCombo(p.config)]),
    ...EXTRA_COMBOS.map(([n, c]): [string, WidgetOptions] => [n, serializeCombo(c)]),
  ];
  return (
    <div style={{ height: "100vh", overflow: "auto", background: "linear-gradient(160deg,#55708f,#2a3b52 60%,#1a2534)", padding: 20, color: "#fff", fontSize: 12 }}>
      <div style={{ display: "flex", gap: 24, alignItems: "flex-start", marginBottom: 28 }}>
        <div data-preview="playground">
          <div style={{ marginBottom: 4 }}>Playground</div>
          <ComboFrame settings={settings} options={play} />
        </div>
        <div style={{ position: "relative", width: 340, minHeight: 300 }} className="builder-host">
          <ComboBuilder values={play} placement="" onChange={(o) => setPlay(o)} onClose={() => undefined} />
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
        {items.map(([name, o]) => (
          <div key={name} data-preview={name}>
            <div style={{ marginBottom: 4 }}>{name}</div>
            <ComboFrame settings={settings} options={o} />
          </div>
        ))}
      </div>
    </div>
  );
}

function SetupPreview() {
  const [s, setS] = useState<Settings>(defaultSettings());
  usePreviewTheme(s);
  return (
    <div className="settings" style={{ background: "var(--mica)", height: "100vh" }}>
      <main className="content setup-content">
        <Setup settings={s} update={async (f) => setS((prev) => f(prev))} onFinish={() => undefined} />
      </main>
    </div>
  );
}

/** ?page=widgets: the Widgets page's glass display map with sample displays. */
const SAMPLE_MONITORS: MonitorSummary[] = [
  { id: "left", primary: false, x: -1080, y: -420, width: 1080, height: 1920, scale: 1 },
  { id: "main", primary: true, x: 0, y: 0, width: 3840, height: 2160, scale: 1.5 },
  { id: "right", primary: false, x: 3840, y: 200, width: 1920, height: 1080, scale: 1 },
];

function WidgetsMapPreview() {
  const [hot, setHot] = useState<string | null>(null);
  const s = defaultSettings();
  const w = (id: string, type: string, monitorId: string, x: number, y: number, size: WidgetInstance["size"]): WidgetInstance => ({
    id, type, monitorId, x, y, size, locked: false, interactive: false, options: {},
  });
  const widgets = [
    w("1", "month", "main", 60, 60, "l"),
    w("2", "clock", "main", 2000, 60, "s"),
    w("3", "agenda", "main", 2000, 900, "t"),
    w("4", "big-date", "left", 40, 300, "s"),
    w("5", "up-next", "right", 1400, 700, "m"),
  ];
  const sets: Array<[string, MonitorSummary[]]> = [
    ["Three displays", SAMPLE_MONITORS],
    ["One display", [{ ...SAMPLE_MONITORS[1], x: 0, y: 0 }]],
    ["Two side by side", [SAMPLE_MONITORS[1], { ...SAMPLE_MONITORS[2], y: 0 }]],
  ];
  return (
    <div className="settings" style={{ height: "100vh", overflow: "auto" }}>
      <main className="content">
        <div className="page">
          {sets.map(([name, mons]) => (
            <div key={name} data-preview={name}>
              <p className="note">{name}</p>
              <MonitorMap
                monitors={mons}
                widgets={widgets}
                appearance={s.appearance}
                monitorOf={(x) => (mons.some((m) => m.id === x.monitorId) ? (x.monitorId as string) : "main")}
                nameOf={widgetName}
                hot={hot}
                onHot={setHot}
              />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

const page = new URLSearchParams(location.search).get("page");
installFonts();
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  page === "appearance" ? <AppearancePreview /> : page === "combos" ? <CombosPreview /> : page === "setup" ? <SetupPreview /> : page === "widgets" ? <WidgetsMapPreview /> : <Preview />,
);
