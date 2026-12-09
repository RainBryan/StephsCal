/**
 * README screenshots, made from the real widgets and Settings window with
 * made-up data (see sample.ts). Run `npm run dev`, then capture with
 * `powershell -File scripts/capture-screenshots.ps1`, or open
 * http://localhost:1420/shots.html?shot=hero in a browser.
 */
import "./fakeNow";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { installFonts } from "../fonts";
import { STICKERS, stickerStyle } from "../widgets/decor/stickers";
import ReactDOM from "react-dom/client";
import type { CalendarEvent } from "../calendar/ics";
import { DEFAULT_DECOR, defaultSettings, FONT_STACKS, SIZE_PX, type CustomTheme, type Decor, type FrameEdge, type Settings, type Theme, type WidgetInstance, type WidgetSize } from "../settings/schema";
import { widgetLook } from "../widgets/look";
import { ThemeStyle } from "../widgets/ThemeStyle";
import { isAnimated } from "../widgets/themeCss";
import { widgetRegistry, type WidgetOptions } from "../widgets/registry";
import { COMBO_PRESETS, comboSize, serializeCombo } from "../widgets/combo/model";
import { EventPopover, PinnedEventCard } from "../canvas/EventPopover";
import type { PinnedEvent } from "../settings/schema";
import { InteractionProvider } from "../widgets/interaction";
import { SettingsApp, type PageId } from "../settings-window/SettingsApp";
import { Canvas } from "../canvas/Canvas";
import { SAMPLE_CALENDARS, sampleCalendar } from "./sample";
import { installTauriMock } from "./tauriMock";
import "../styles.css";
import "../widgets/widgets.css";
import "../canvas/edit.css";
import "../widgets/combo/combo.css";
import "../settings-window/settings.css";
import { SAMPLE_WALLPAPER } from "../widgets/glass/sampleWallpaper";
import { SampleGlass } from "../widgets/glass/GlassCanvas";
import { DecorFront, decorReachesOut } from "../widgets/decor/Decor";
import { THEME_PRESETS } from "../widgets/themePresets";
import appIcon from "../../assets/icon.svg?url";
import { Demo, PetSprite, type DemoParts } from "./demo";

const calendar = sampleCalendar();

function settingsWith(theme: Theme): Settings {
  const d = defaultSettings();
  return { ...d, appearance: { ...d.appearance, theme, autoScale: false, scale: 1 }, calendars: SAMPLE_CALENDARS };
}

/**
 * Local pictures for the README screenshots, if they're there (they're not in
 * git; see scripts/capture-screenshots.ps1): a wallpaper photo and Windows'
 * own File Explorer icon. Without them the shots use the drawn sample
 * wallpaper and a drawn folder.
 */
const SOURCE = "/docs/screenshots/source";
const assets: { explorer?: string } = {};
/** The desktop picture: the photo when it's there, else the drawn sample. */
let wallpaper = SAMPLE_WALLPAPER;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadAssets() {
  const [photo, explorer] = await Promise.all(["wallpaper.jpg", "icons/file-explorer.png"].map((f) => loadImage(`${SOURCE}/${f}`)));
  if (photo) {
    // Cropped to fill the window (like Windows' "Fill"), so it's never stretched.
    const c = document.createElement("canvas");
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    const k = Math.max(c.width / photo.naturalWidth, c.height / photo.naturalHeight);
    const w = photo.naturalWidth * k;
    const h = photo.naturalHeight * k;
    c.getContext("2d")?.drawImage(photo, (c.width - w) / 2, (c.height - h) / 2, w, h);
    wallpaper = c.toDataURL("image/jpeg", 0.92);
    if (window.__STEPHSCAL_PREVIEW_WALLPAPER__) window.__STEPHSCAL_PREVIEW_WALLPAPER__ = wallpaper;
  }
  if (explorer) assets.explorer = explorer.src;
}

/** The desktop: the wallpaper photo, or a soft dusk landscape drawn in SVG. */
function Wallpaper({ children, style }: { children?: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        position: "relative",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        // A picture, so liquid glass widgets bend the same wallpaper that's shown.
        background: `url("${wallpaper}") 0 0 / 100% 100% no-repeat`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

const UI_FONT = '"Segoe UI Variable Text", "Segoe UI", sans-serif';

/** One taskbar button: a 40 px tile with a 24 px icon, and a line under it when the app is open. */
function TaskbarButton({ x, children, active }: { x: number; children: ReactNode; active?: boolean }) {
  return (
    <div style={{ position: "absolute", left: x, top: 5, width: 40, height: 40, borderRadius: 5, display: "grid", placeItems: "center", background: active ? "rgba(255,255,255,0.075)" : undefined, boxShadow: active ? "inset 0 1px 0 rgba(255,255,255,0.06)" : undefined }}>
      {children}
      {active && <div style={{ position: "absolute", left: 12, bottom: 2, width: 16, height: 3, borderRadius: 2, background: "#4cc2ff" }} />}
    </div>
  );
}

/**
 * A Windows 11 style taskbar for the hero shot, drawn here: weather, Start,
 * search, File Explorer and StephsCal, then the clock. Same
 * length as a centered 1500 px bar; frosted over the wallpaper.
 */
/**
 * `solid`: a plain tint instead of the live blur, for the demo video (headless
 * Edge sometimes captures a frame before a blurred layer's contents are drawn).
 */
function Taskbar({ solid = false }: { solid?: boolean }) {
  const now = new Date();
  const first = 750 - (4 * 44 - 4) / 2;
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        bottom: 0,
        width: 1500,
        height: 51,
        transform: "translateX(-50%)",
        borderRadius: "8px 8px 0 0",
        background: solid ? "rgba(50, 54, 53, 0.95)" : "rgba(62, 66, 64, 0.66)",
        backdropFilter: solid ? undefined : "blur(28px) saturate(1.3)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.11), 0 -1px 0 rgba(0,0,0,0.18)",
        color: "#fff",
        font: `12px/16px ${UI_FONT}`,
      }}
    >
      {/* Weather */}
      <div style={{ position: "absolute", left: 16, top: 8, display: "flex", alignItems: "center", gap: 8 }}>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
          <defs>
            <linearGradient id="tb-cloud" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="1" stopColor="#c7ddf5" />
            </linearGradient>
            <linearGradient id="tb-drop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5fb6ff" />
              <stop offset="1" stopColor="#1f6fe0" />
            </linearGradient>
          </defs>
          <path d="M8.5 20.5h13.2a5 5 0 0 0 .6-9.96A6.6 6.6 0 0 0 9.7 11.2 4.7 4.7 0 0 0 8.5 20.5z" fill="url(#tb-cloud)" />
          {[9.5, 14.5, 19.5].map((cx, k) => (
            <path key={cx} d={`M${cx} ${22 + (k % 2)}c-.9 1.5-1.4 2.6-1.4 3.3a1.4 1.4 0 0 0 2.8 0c0-.7-.5-1.8-1.4-3.3z`} fill="url(#tb-drop)" />
          ))}
        </svg>
        <div>
          <div style={{ fontWeight: 600 }}>56°F</div>
          <div style={{ color: "rgba(255,255,255,0.72)" }}>Rain</div>
        </div>
      </div>

      {/* Start, search, File Explorer, StephsCal */}
      <TaskbarButton x={first}>
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <defs>
            <linearGradient id="tb-win" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#62d3ff" />
              <stop offset="1" stopColor="#0a7ae0" />
            </linearGradient>
          </defs>
          {[
            [0, 0],
            [11.5, 0],
            [0, 11.5],
            [11.5, 11.5],
          ].map(([x, y]) => (
            <rect key={`${x},${y}`} x={x} y={y} width="10.5" height="10.5" rx="0.6" fill="url(#tb-win)" />
          ))}
        </svg>
      </TaskbarButton>
      <TaskbarButton x={first + 44}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <defs>
            <linearGradient id="tb-search" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#43c6ff" />
              <stop offset="0.6" stopColor="#1a8fe8" />
              <stop offset="1" stopColor="#35d39a" />
            </linearGradient>
          </defs>
          <circle cx="10" cy="10" r="6.6" fill="none" stroke="url(#tb-search)" strokeWidth="2.6" />
          <path d="M15 15l5.2 5.2" stroke="#1d8ee6" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </TaskbarButton>
      <TaskbarButton x={first + 88}>
        {assets.explorer ? (
          <img src={assets.explorer} width={24} height={24} alt="" />
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 6.5A1.5 1.5 0 0 1 3.5 5h5l2 2h10A1.5 1.5 0 0 1 22 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18z" fill="#f5c443" />
            <rect x="6" y="13" width="12" height="6.5" rx="1" fill="#1a7fd8" />
          </svg>
        )}
      </TaskbarButton>
      <TaskbarButton x={first + 132} active>
        <img src={appIcon} width={24} height={24} alt="" />
      </TaskbarButton>

      {/* The clock and notifications */}
      <div style={{ position: "absolute", left: 1384, top: 9, width: 78, textAlign: "right" }}>
        <div>{now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</div>
        <div>{now.toLocaleDateString("en-US")}</div>
      </div>
      <svg style={{ position: "absolute", left: 1474, top: 16 }} width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
        <path d="M8 1.2a5.2 5.2 0 0 0-5.2 5.2v3.7L1.3 13.2c-.3.6.1 1.3.8 1.3h11.8c.7 0 1.1-.7.8-1.3l-1.5-3.1V6.4A5.2 5.2 0 0 0 8 1.2z" fill="#8fd6f6" />
        <path d="M5.8 15.6a2.3 2.3 0 0 0 4.4 0z" fill="#8fd6f6" />
      </svg>
    </div>
  );
}

interface WProps {
  type: string;
  size: WidgetSize;
  x?: number;
  y?: number;
  theme?: Theme;
  options?: WidgetOptions;
  style?: CSSProperties;
  /** One of your own themes, CSS and all. */
  custom?: CustomTheme;
  /** Its own look: frame, stickers and font (the Look panel). */
  decor?: Decor;
  accent?: string;
  /** Appearance changes for this widget only (the demo video softens the glass). */
  tweak?: Partial<Settings["appearance"]>;
}

/** A ready-made theme (Appearance -> More themes) as one of your themes. */
function preset(key: string): CustomTheme {
  const p = THEME_PRESETS.find((x) => x.key === key)!;
  return { ...p.theme, id: `t-${key.replace(/-/g, "")}`, name: p.name };
}

/** Kawaii ready-made themes, with a sticker or two from the Look panel. */
const KAWAII: Array<{ label: string; type: string; theme: CustomTheme; decor?: Decor }> = [
  { label: "Strawberry milk", type: "month-next", theme: preset("strawberry-milk"), decor: { ...DEFAULT_DECOR, stickers: [{ kind: "strawberry", spot: "top-right", size: 2, rotate: 14 }] } },
  { label: "Cloud nine", type: "up-next", theme: preset("cloud-nine"), decor: { ...DEFAULT_DECOR, stickers: [{ kind: "rainbow", spot: "top-right", size: 2, rotate: 8 }] } },
  { label: "Lavender dream", type: "clock-next", theme: preset("lavender-dream") },
  { label: "Mint choco", type: "two-months", theme: preset("mint-choco"), decor: { ...DEFAULT_DECOR, stickers: [{ kind: "ice-cream", spot: "bottom-right", size: 2, rotate: -12 }] } },
];

/** Every ready-made theme, each on a different widget. */
function MoreThemes() {
  const types = ["clock-next", "month-next", "agenda", "up-next", "clock-next", "two-months", "up-next", "month-next", "agenda", "month-next", "clock-next", "up-next"];
  return (
    <Wallpaper style={{ display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(4, 332px)", gap: "34px 44px", justifyContent: "center" }}>
        {THEME_PRESETS.filter((p) => !isAnimated(p.theme.css)).map((p, i) => (
          <div key={p.key}>
            <div style={themeLabel}>{p.name}</div>
            <W type={types[i]} size="m" custom={preset(p.key)} />
          </div>
        ))}
      </div>
    </Wallpaper>
  );
}

/** The ready-made themes that move (record frames of it for the README). */
function AnimatedThemes() {
  const types = ["agenda", "month-next", "clock-next", "up-next", "month-next", "agenda"];
  return (
    <Wallpaper style={{ display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(3, 332px)", gap: "34px 44px", justifyContent: "center" }}>
        {THEME_PRESETS.filter((p) => isAnimated(p.theme.css)).map((p, i) => (
          <div key={p.key}>
            <div style={themeLabel}>{p.name}</div>
            <W type={types[i]} size="m" custom={preset(p.key)} />
          </div>
        ))}
      </div>
    </Wallpaper>
  );
}

/** Frames, stickers and fonts from the Look panel, on Paper with a pink accent. */
const LOOKS: Array<{ label: string; type: string; decor: Decor }> = [
  { label: "Ribbon and bow", type: "agenda", decor: { ...DEFAULT_DECOR, frame: "ribbon", frameColor: "#f48fb1", font: "nunito" } },
  { label: "Heart lace", type: "month-next", decor: { ...DEFAULT_DECOR, frame: "hearts", frameColor: "#f7a1c4", frameEdges: ["top", "bottom", "left", "right"], font: "quicksand" } },
  { label: "Clouds and sparkles", type: "clock-next", decor: { ...DEFAULT_DECOR, frame: "clouds", frameColor: "#f48fb1", font: "fredoka", stickers: [{ kind: "sparkle", spot: "top-right", size: 1, rotate: 10 }, { kind: "twinkles", spot: "bottom-left", size: 1, rotate: -10 }] } },
  { label: "Pixel hearts and stickers", type: "up-next", decor: { ...DEFAULT_DECOR, frame: "pixel", frameColor: "#f48fb1", font: "pixelify", stickers: [{ kind: "bunny", spot: "bottom-left", size: 2, rotate: -10 }, { kind: "bow", spot: "top-right", size: 2, rotate: 12 }] } },
];

/** Cute looks: frames and stickers in the first row, kawaii themes in the second. */
function Cute() {
  const cell = (key: string, label: string, widget: ReactNode) => (
    <div key={key}>
      <div style={{ ...label === "" ? {} : themeLabel, marginBottom: 24 }}>{label}</div>
      {widget}
    </div>
  );
  return (
    <Wallpaper style={{ display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(4, 332px)", gap: "44px 44px", justifyContent: "center" }}>
        {LOOKS.map((l) => cell(l.label, l.label, <W type={l.type} size="m" theme="paper" accent="#f06292" decor={l.decor} />))}
        {KAWAII.map((k) => cell(k.label, k.label, <W type={k.type} size="m" custom={k.theme} decor={k.decor} />))}
      </div>
    </Wallpaper>
  );
}

/** One real widget at a fixed spot, exactly as a canvas draws it. */
function W({ type, size, x, y, theme = "glass", options = {}, style, custom, decor, accent, tweak }: WProps) {
  const def = widgetRegistry[type];
  const settings = settingsWith(custom?.base ?? theme);
  if (accent) settings.appearance.accent = accent;
  if (tweak) Object.assign(settings.appearance, tweak);
  const look = widgetLook(settings.appearance, 1, { custom });
  const font: CSSProperties = decor?.font ? ({ "--font": FONT_STACKS[decor.font].body, "--font-display": FONT_STACKS[decor.font].display } as CSSProperties) : {};
  const px = SIZE_PX[size];
  const pos: CSSProperties = x === undefined ? { position: "relative" } : { position: "absolute", left: x, top: y };
  // Liquid glass needs to know where it sits on the wallpaper, so only placed widgets get it.
  const liquid = look.theme === "glass" && x !== undefined && y !== undefined;
  return (
    <>
      {custom && <ThemeStyle settings={settings} theme={custom} />}
      <div className={`${look.className}${liquid ? " is-liquid" : ""}${decor && decorReachesOut(decor) ? " has-decor" : ""}`} {...look.data} style={{ ...look.style, ...font, ...pos, width: px.width, height: px.height, ...style }}>
        {liquid && (
          <SampleGlass
            rect={{ x, y, width: px.width, height: px.height }}
            box={{ width: window.innerWidth, height: window.innerHeight }}
            look={{ width: px.width, height: px.height, radius: settings.appearance.radius, scale: 1, appearance: settings.appearance }}
            wallpaper={wallpaper}
          />
        )}
        <div className="widget-body" style={{ width: px.width, height: px.height }}>
          <def.component settings={settings} calendar={calendar} size={size} options={options} />
        </div>
        {decor && <DecorFront decor={decor} width={px.width} height={px.height} scale={1} accent={settings.appearance.accent} radius={settings.appearance.radius} />}
      </div>
    </>
  );
}

const combo = (name: string): { size: WidgetSize; options: WidgetOptions } => {
  const preset = COMBO_PRESETS.find((p) => p.name === name)!;
  return { size: comboSize(preset.config.layout, preset.config.slots.length), options: serializeCombo(preset.config) };
};

// Grid: 158 px cells, 16 px gaps (the app's snap grid).
const at = (col: number, row: number) => ({ x: 40 + col * 174, y: 40 + row * 174 });
const right = (cols: number) => 1920 - 40 - cols * 174 + 16;

/** 1920×1080: a desktop with a few widgets behind the icons. */
function Hero() {
  const r = (col: number, row: number) => ({ x: right(5) + col * 174, y: at(0, row).y });
  const dash = combo("Clock + upcoming");
  return (
    <Wallpaper>
      <Taskbar />
      <W type="clock-next" size="m" {...r(0, 0)} />
      <W type="big-date" size="s" {...r(0, 1)} />
      <W type="countdown" size="s" {...r(1, 1)} options={{}} />
      <W type="month-next" size="l" {...r(2, 0)} />
      <W type="timeline" size="t" {...r(4, 0)} />
      <W type="up-next" size="m" {...r(0, 2)} />
      <W type="combo" size={dash.size} {...r(2, 2)} options={dash.options} />
    </Wallpaper>
  );
}

const label: CSSProperties = { color: "#fff", fontSize: 15, fontWeight: 600, marginBottom: 8, textShadow: "0 1px 3px rgba(0,0,0,0.5)", fontFamily: "Segoe UI, sans-serif" };

/** All 12 widgets, packed on the snap grid. */
function Gallery() {
  const items: Array<[string, WidgetSize]> = [
    ["month-next", "l"],
    ["clock-next", "m"],
    ["agenda", "t"],
    ["timeline", "t"],
    ["up-next", "m"],
    ["two-months", "m"],
    ["week-strip", "m"],
    ["big-date", "s"],
    ["countdown", "s"],
    ["free-time", "s"],
    ["small-month", "s"],
    ["birthdays", "m"],
  ];
  const span = (s: WidgetSize) => ({ gridColumn: `span ${SIZE_PX[s].width > 200 ? 2 : 1}`, gridRow: `span ${SIZE_PX[s].height > 200 ? 2 : 1}` });
  return (
    <Wallpaper style={{ display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(8, 158px)", gridAutoRows: 158, gap: 16, gridAutoFlow: "dense" }}>
        {items.map(([type, size]) => (
          <W key={type} type={type} size={size} style={span(size)} />
        ))}
      </div>
    </Wallpaper>
  );
}

/** The same widget in every theme. */
/** Room under each name for the taped theme's tape. */
const themeLabel: CSSProperties = { ...label, marginBottom: 20 };

function Themes() {
  const themes: Array<[Theme, string]> = [
    ["glass", "Glass"],
    ["frost", "Frost"],
    ["dark", "Dark"],
    ["midnight", "Midnight"],
    ["paper", "Paper"],
    ["solid", "Solid color"],
    ["minimal", "Minimal"],
  ];
  return (
    <Wallpaper style={{ display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(4, 332px)", gap: "28px 32px", justifyContent: "center" }}>
        {themes.map(([t, name]) => (
          <div key={t}>
            <div style={themeLabel}>{name}</div>
            <W type="month-next" size="m" theme={t} />
          </div>
        ))}
        <div>
          <div style={themeLabel}>Your own (colors + CSS)</div>
          <W type="month-next" size="m" custom={preset("taped-paper")} />
        </div>
      </div>
    </Wallpaper>
  );
}

/** Combo widgets: several widgets in one frame. */
function Combos() {
  const items = ["Dashboard (2×2)", "Month + next day (vertical)", "Clock + upcoming", "Date + countdown"].map((n) => [n, combo(n)] as const);
  return (
    <Wallpaper style={{ display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", display: "flex", gap: 36, alignItems: "flex-start" }}>
        <div>
          <div style={label}>Dashboard</div>
          <W type="combo" size={items[0][1].size} options={items[0][1].options} />
        </div>
        <div>
          <div style={label}>Month and next day</div>
          <W type="combo" size={items[1][1].size} options={items[1][1].options} />
        </div>
        <div style={{ display: "grid", gap: 28 }}>
          <div>
            <div style={label}>Clock and upcoming</div>
            <W type="combo" size={items[2][1].size} options={items[2][1].options} />
          </div>
          <div>
            <div style={label}>Separate cards, own styles</div>
            <W type="combo" size={items[3][1].size} options={serializeCombo({ ...COMBO_PRESETS.find((p) => p.name === "Date + countdown")!.config, themes: ["", "paper"] })} />
          </div>
        </div>
      </div>
    </Wallpaper>
  );
}

/** Event cards pinned to the desktop (hover one to see its buttons). */
function Pinned() {
  const settings = settingsWith("glass");
  const pick = (title: string) => calendar.events.find((e) => e.title === title) as CalendarEvent;
  const [pins, setPins] = useState<PinnedEvent[]>(() =>
    [pick("Lunch with Sam"), pick("Yoga")].map((e, i) => ({ key: e.key, calendarId: e.calendarId, monitorId: null, x: 120 + i * 340, y: 80, end: e.end.getTime() })),
  );
  return (
    <Wallpaper>
      {pins.map((p) => {
        const event = calendar.events.find((e) => e.key === p.key) as CalendarEvent;
        return (
          <PinnedEventCard
            key={p.key}
            pin={p}
            event={event}
            settings={settings}
            color={calendar.colors[event.calendarId]}
            onMove={(x, y) => setPins((all) => all.map((q) => (q.key === p.key ? { ...q, x, y } : q)))}
            onUnpin={() => setPins((all) => all.filter((q) => q.key !== p.key))}
          />
        );
      })}
    </Wallpaper>
  );
}

/** Interactive widget with an event's details open. */
function Details() {
  const ref = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const event = calendar.events.find((e) => e.title === "Lunch with Sam") as CalendarEvent;
  useLayoutEffect(() => {
    // Anchor to the event's row, as clicking it would.
    const leaf = Array.from(ref.current?.querySelectorAll<HTMLElement>(".widget *") ?? []).find(
      (el) => el.children.length === 0 && el.textContent?.trim() === event.title,
    );
    const row = leaf?.parentElement ?? ref.current?.querySelector<HTMLElement>(".widget");
    if (row) setAnchor(row.getBoundingClientRect());
  }, [event.key]);
  const settings = settingsWith("glass");
  return (
    <Wallpaper>
      <InteractionProvider value={{ interactive: true, openEvent: () => undefined }}>
        <div ref={ref}>
          <W type="agenda" size="l" x={120} y={70} />
        </div>
      </InteractionProvider>
      {anchor && <EventPopover event={event} anchor={anchor} settings={settings} color={calendar.colors[event.calendarId]} onClose={() => undefined} onPin={() => undefined} />}
    </Wallpaper>
  );
}

/** The real Settings window, backed by the pretend Rust side. */
function SettingsShot({ page }: { page: PageId }) {
  return (
    <div style={{ height: "100vh", background: "var(--mica)" }}>
      <SettingsApp initialPage={page} />
    </div>
  );
}

function mockFor() {
  const s = settingsWith("glass");
  s.general.setupDone = true;
  const widget = (id: string, type: string, monitorId: string, x: number, y: number, size: WidgetSize, extra: Partial<WidgetInstance> = {}): WidgetInstance => ({
    id, type, monitorId, x, y, size, locked: false, interactive: false, options: {}, ...extra,
  });
  const dash = combo("Clock + upcoming");
  s.widgets = [
    widget("w1", "month-next", "main", 1530, 40, "l", { interactive: true }),
    widget("w2", "clock-next", "main", 1180, 40, "m"),
    widget("w3", "timeline", "main", 1180, 214, "t", { locked: true }),
    widget("w4", "combo", "main", 1356, 388, dash.size, { options: dash.options }),
    widget("w5", "big-date", "side", 40, 60, "s"),
    widget("w6", "agenda", "side", 40, 234, "t"),
  ];
  installTauriMock({
    settings: s,
    monitors: [
      { id: "main", primary: true, x: 0, y: 0, width: 2560, height: 1440, scale: 1.25 },
      { id: "side", primary: false, x: 2560, y: 180, width: 1920, height: 1080, scale: 1 },
    ],
  });
}

const shot = new URLSearchParams(location.search).get("shot") ?? "hero";
const pages: Record<string, PageId> = {
  "settings-calendars": "calendars",
  "settings-widgets": "widgets",
  "settings-appearance": "appearance",
  "settings-general": "settings",
  "settings-about": "about",
};
if (pages[shot]) mockFor();

// ?shot=edit: the real widget canvas in edit mode (alignment tools).
if (shot === "edit") {
  // &live=1: as if a live wallpaper app drew the desktop (clear glass, the page shows through).
  if (!new URLSearchParams(location.search).has("live")) window.__STEPHSCAL_PREVIEW_WALLPAPER__ = SAMPLE_WALLPAPER;
  const s = settingsWith("glass");
  s.general.setupDone = true;
  s.widgets = [
    { id: "e1", type: "month-next", monitorId: "main", x: 24, y: 24, size: "m", locked: false, interactive: false, options: {} },
    { id: "e2", type: "clock-next", monitorId: "main", x: 420, y: 260, size: "m", locked: false, interactive: false, options: {} },
    { id: "e3", type: "big-date", monitorId: "main", x: 900, y: 40, size: "s", locked: false, interactive: false, options: {} },
    { id: "e4", type: "photos", monitorId: "main", x: 700, y: 420, size: "m", locked: false, interactive: false, options: { folder: "C:\\Sample photos" } },
    { id: "e5", type: "pet", monitorId: "main", x: 1100, y: 420, size: "m", locked: false, interactive: true, options: { animal: "chihuahua" } },
    { id: "e6", type: "sticker", monitorId: "main", x: 60, y: 420, size: "s", locked: false, interactive: false, options: { kind: "bunny", rotate: -10 } },
  ];
  installTauriMock({ settings: s, monitors: [{ id: "main", primary: true, x: 0, y: 0, width: 1920, height: 1080, scale: 1 }], editMode: true });
}

// ?shot=pets: the clickable layer with three pets, as on the desktop (not editing).
// ?shot=frames: each edge frame on every combination of edges, and the full frames (not editing).
if (shot === "frames") {
  const s = settingsWith("paper");
  s.general.setupDone = true;
  s.appearance.accent = "#f48fb1";
  const combos: Array<FrameEdge[] | null> = [["top", "bottom", "left", "right"], ["top", "bottom"], ["top", "left"], ["left"], ["right", "bottom"]];
  const edgeFrames = ["lace", "hearts", "garland"] as const;
  const widgets: WidgetInstance[] = [];
  edgeFrames.forEach((frame, row) =>
    combos.forEach((edges, col) =>
      widgets.push({ id: `f-${frame}-${col}`, type: "big-date", monitorId: "main", x: 40 + col * 370, y: 40 + row * 250, size: "m", locked: false, interactive: false, options: {}, decor: { ...DEFAULT_DECOR, frame, frameEdges: edges } }),
    ),
  );
  (["ribbon", "clouds", "stitch", "pixel"] as const).forEach((frame, col) =>
    widgets.push({ id: `f-${frame}`, type: "big-date", monitorId: "main", x: 40 + col * 370, y: 790, size: "m", locked: false, interactive: false, options: {}, decor: { ...DEFAULT_DECOR, frame } }),
  );
  s.widgets = widgets;
  installTauriMock({ settings: s, monitors: [{ id: "main", primary: true, x: 0, y: 0, width: 1920, height: 1080, scale: 1 }] });
}

// ?shot=decor: every frame, a picture background, fonts and stickers on real widgets (not editing).
if (shot === "decor") {
  // &theme=glass shows liquid glass over the pictures too.
  const theme = new URLSearchParams(location.search).get("theme") as Theme | null;
  if (theme === "glass") window.__STEPHSCAL_PREVIEW_WALLPAPER__ = SAMPLE_WALLPAPER;
  const s = settingsWith(theme ?? "paper");
  s.general.setupDone = true;
  s.appearance.accent = "#f48fb1";
  const frames = ["ribbon", "lace", "hearts", "garland", "clouds", "stitch", "pixel"] as const;
  const fonts = ["nunito", "fredoka", "patrick-hand", "pixelify", "quicksand", "baloo", "mochiy"] as const;
  const types = ["clock-next", "month-next", "big-date", "agenda", "clock-next", "big-date", "month-next"];
  s.widgets = frames.map((frame, i) => ({
    id: `d${i}`, type: types[i], monitorId: "main", x: 70 + (i % 4) * 450, y: 90 + Math.floor(i / 4) * 330, size: "m" as WidgetSize, locked: false, interactive: false, options: {},
    // Lace on the sides, heart lace all round, the garland down the left.
    decor: { ...DEFAULT_DECOR, frame, font: fonts[i], frameEdges: frame === "lace" ? ["left", "right"] : frame === "hearts" ? ["top", "bottom", "left", "right"] : frame === "garland" ? ["top", "left"] : null, stickers: i % 2 ? [{ kind: "sparkle", spot: "top-right" as const, size: 2, rotate: 15 }, { kind: "heart", spot: "bottom-left" as const, size: 1, rotate: -20 }] : [{ kind: "bow", spot: "top-left" as const, size: 2, rotate: -15 }] },
  }));
  s.widgets.push({
    id: "d7", type: "agenda", monitorId: "main", x: 1420, y: 420, size: "m", locked: false, interactive: false, options: {},
    decor: { ...DEFAULT_DECOR, image: "sample-picture.jpg", imageOpacity: 60, frame: "stitch", font: "quicksand" },
  });
  installTauriMock({ settings: s, monitors: [{ id: "main", primary: true, x: 0, y: 0, width: 1920, height: 1080, scale: 1 }] });
}

if (shot === "pets") {
  const s = settingsWith("glass");
  s.general.setupDone = true;
  const pet = (id: string, x: number, y: number, size: WidgetSize, options: Record<string, string>): WidgetInstance => ({
    id, type: "pet", monitorId: "main", x, y, size, locked: false, interactive: true, options,
  });
  s.widgets = [
    pet("p1", 0, 760, "row", { animal: "panda", name: "Bao" }),
    pet("p2", 0, 760, "row", { animal: "otter", name: "Pebble" }),
    pet("p3", 0, 760, "row", { animal: "cat", name: "Mochi" }),
    pet("p4", 0, 760, "row", { animal: "yorkie" }),
    pet("p5", 1200, 420, "m", { animal: "chihuahua", name: "Coco" }),
    pet("p6", 380, 420, "m", { animal: "pug", name: "Biscuit" }),
  ];
  installTauriMock({ settings: s, monitors: [{ id: "main", primary: true, x: 0, y: 0, width: 1920, height: 1080, scale: 1 }], layer: "front" });
}

/** 1280x640: the picture GitHub shows when the repository's link is shared (Settings -> Social preview). */
function Social() {
  const font = '"Segoe UI Variable Display", "Segoe UI", sans-serif';
  return (
    <Wallpaper>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(8,10,14,0.72) 0%, rgba(8,10,14,0.35) 52%, rgba(8,10,14,0) 75%)" }} />
      <div style={{ position: "absolute", left: 72, top: 0, bottom: 0, display: "grid", alignContent: "center", gap: 14, color: "#fff" }}>
        <img src={appIcon} width={108} height={108} alt="" style={{ filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.45))" }} />
        <div style={{ font: `700 82px ${font}`, letterSpacing: "-0.03em", lineHeight: 1 }}>StephsCal</div>
        <div style={{ font: `400 29px ${font}`, opacity: 0.92, maxWidth: 680, lineHeight: 1.25 }}>Calendar widgets for your Windows 11 desktop</div>
        <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
          {["Free", "Open source", "10 languages"].map((t) => (
            <span key={t} style={{ padding: "8px 16px", borderRadius: 999, background: "rgba(255,255,255,0.14)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.2)", font: `600 19px ${font}` }}>
              {t}
            </span>
          ))}
        </div>
      </div>
      <W type="clock-next" size="m" x={890} y={52} />
      <W type="month-next" size="m" x={890} y={240} custom={preset("strawberry-milk")} />
      <W type="up-next" size="m" x={890} y={428} custom={preset("cloud-nine")} />
      <PetSprite animal="chihuahua" row={0} frame={0} x={700} y={438} />
    </Wallpaper>
  );
}

/** An event's details card, open by `anchor` (as a click opens it) or pinned at `pin`. */
function DemoEventCard({ title, anchor, pin }: { title: string; anchor?: { x: number; y: number; width: number; height: number }; pin?: { x: number; y: number } }) {
  const settings = settingsWith("glass");
  const event = calendar.events.find((e) => e.title === title) as CalendarEvent;
  const rect = useMemo(() => (anchor ? new DOMRect(anchor.x, anchor.y, anchor.width, anchor.height) : null), [anchor?.x, anchor?.y, anchor?.width, anchor?.height]);
  const color = calendar.colors[event.calendarId];
  if (pin) return <PinnedEventCard pin={{ key: event.key, calendarId: event.calendarId, monitorId: null, x: pin.x, y: pin.y, end: event.end.getTime() }} event={event} settings={settings} color={color} onMove={() => undefined} onUnpin={() => undefined} />;
  return rect && <EventPopover event={event} anchor={rect} settings={settings} color={color} onClose={() => undefined} onPin={() => undefined} />;
}

/** The demo video borrows the screenshot pieces (demo.tsx). */
const DEMO_PARTS: DemoParts = {
  Wallpaper,
  Taskbar,
  W,
  preset,
  looks: LOOKS,
  kawaii: KAWAII,
  combo,
  heroAt: (col, row) => ({ x: right(5) + col * 174, y: at(0, row).y }),
  appIcon,
  wallpaper: () => wallpaper,
  EventCard: DemoEventCard,
};

const views: Record<string, () => ReactNode> = {
  // Every sticker, as drawn in code, on light and dark.
  stickers: () => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", minHeight: "100vh" }}>
      {["#fdf6f9", "#2a2433"].map((bg) => (
        <div key={bg} style={{ background: bg, padding: 24, display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 14, alignContent: "start" }}>
          {STICKERS.map((st) => (
            <div key={st.kind} style={{ display: "grid", justifyItems: "center", gap: 4, color: bg === "#2a2433" ? "#ddd" : "#555", font: "11px Segoe UI" }}>
              <span style={{ ...stickerStyle(st.kind, 64), imageRendering: "pixelated", display: "block" }} />
              {st.label}
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
  frames: () => (
    <Wallpaper>
      <Canvas />
    </Wallpaper>
  ),
  decor: () => (
    <Wallpaper>
      <Canvas />
    </Wallpaper>
  ),
  pets: () => (
    <Wallpaper>
      <Canvas />
    </Wallpaper>
  ),
  edit: () => (
    <Wallpaper>
      <Canvas />
    </Wallpaper>
  ),
  hero: () => <Hero />,
  gallery: () => <Gallery />,
  themes: () => <Themes />,
  cute: () => <Cute />,
  demo: () => <Demo parts={DEMO_PARTS} />,
  "more-themes": () => <MoreThemes />,
  "animated-themes": () => <AnimatedThemes />,
  social: () => <Social />,
  combos: () => <Combos />,
  details: () => <Details />,
  pinned: () => <Pinned />,
  ...Object.fromEntries(Object.entries(pages).map(([k, p]) => [k, () => <SettingsShot page={p} />])),
};

document.body.style.margin = "0";
installFonts();
void loadAssets().then(() => ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<>{(views[shot] ?? views.hero)()}</>));
