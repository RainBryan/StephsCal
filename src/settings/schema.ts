/**
 * The settings document: types, defaults and migration.
 *
 * Rust stores this as opaque JSON (see `src-tauri/src/settings.rs`) and only
 * reads `placement.mode` and `general.startWithWindows`. Everything else is
 * owned here. `migrate()` must accept *anything* (old versions, hand-edited or
 * corrupt files) and always return a valid, current document.
 */

import { msg, t } from "../i18n";

export const SETTINGS_VERSION = 22;

export type PlacementMode = "embedded" | "floating";
/** Glass theme styles (v20): flat tint, SVG liquid glass, shader liquid glass, clear shader glass. */
export const GLASS_STYLES = ["classic", "svg", "shader", "clear"] as const;
export type GlassStyle = (typeof GLASS_STYLES)[number];
export type PowerMode = "low" | "medium" | "high";
export type Theme = "dark" | "midnight" | "glass" | "frost" | "paper" | "solid" | "minimal" | "system";
export const THEMES: readonly Theme[] = ["dark", "midnight", "glass", "frost", "paper", "solid", "minimal", "system"];

export type FontChoice =
  | "segoe"
  | "arial"
  | "calibri"
  | "verdana"
  | "tahoma"
  | "trebuchet"
  | "candara"
  | "bahnschrift"
  | "georgia"
  | "cambria"
  | "times"
  | "comic"
  | "segoe-print"
  | "cascadia"
  | "consolas"
  | "inter"
  | "roboto"
  | "open-sans"
  | "lato"
  | "montserrat"
  | "poppins"
  | "playfair"
  | "merriweather"
  | "crimson"
  | "nunito"
  | "quicksand"
  | "fredoka"
  | "baloo"
  | "comfortaa"
  | "mochiy"
  | "patrick-hand"
  | "pacifico"
  | "pixelify";
export const FONTS: readonly FontChoice[] = ["segoe", "arial", "calibri", "verdana", "tahoma", "trebuchet", "candara", "bahnschrift", "georgia", "cambria", "times", "comic", "segoe-print", "cascadia", "consolas", "inter", "roboto", "open-sans", "lato", "montserrat", "poppins", "playfair", "merriweather", "crimson", "nunito", "quicksand", "fredoka", "baloo", "comfortaa", "mochiy", "patrick-hand", "pacifico", "pixelify"];
/** Where a font comes from: shipped with Windows, or built into StephsCal (src/fonts.ts, never downloaded). */
export type FontGroup = "Windows" | "Popular" | "Cute";
/** CSS stacks, each falling back to a Windows font. */
export const FONT_STACKS: Record<FontChoice, { label: string; group: FontGroup; body: string; display: string }> = {
  segoe: { label: 'Segoe UI', group: 'Windows', body: '"Segoe UI Variable Text", "Segoe UI", sans-serif', display: '"Segoe UI Variable Display", "Segoe UI", sans-serif' },
  arial: { label: 'Arial', group: 'Windows', body: 'Arial, "Segoe UI", sans-serif', display: 'Arial, "Segoe UI", sans-serif' },
  calibri: { label: 'Calibri', group: 'Windows', body: 'Calibri, "Segoe UI", sans-serif', display: 'Calibri, "Segoe UI", sans-serif' },
  verdana: { label: 'Verdana', group: 'Windows', body: 'Verdana, "Segoe UI", sans-serif', display: 'Verdana, "Segoe UI", sans-serif' },
  tahoma: { label: 'Tahoma', group: 'Windows', body: 'Tahoma, "Segoe UI", sans-serif', display: 'Tahoma, "Segoe UI", sans-serif' },
  trebuchet: { label: 'Trebuchet', group: 'Windows', body: '"Trebuchet MS", "Segoe UI", sans-serif', display: '"Trebuchet MS", "Segoe UI", sans-serif' },
  candara: { label: 'Candara', group: 'Windows', body: 'Candara, "Segoe UI", sans-serif', display: 'Candara, "Segoe UI", sans-serif' },
  bahnschrift: { label: 'Bahnschrift', group: 'Windows', body: 'Bahnschrift, "Segoe UI", sans-serif', display: '"Bahnschrift Light", Bahnschrift, "Segoe UI", sans-serif' },
  georgia: { label: 'Georgia', group: 'Windows', body: 'Georgia, "Times New Roman", serif', display: 'Georgia, "Times New Roman", serif' },
  cambria: { label: 'Cambria', group: 'Windows', body: 'Cambria, Georgia, serif', display: 'Cambria, Georgia, serif' },
  times: { label: 'Times New Roman', group: 'Windows', body: '"Times New Roman", Georgia, serif', display: '"Times New Roman", Georgia, serif' },
  comic: { label: 'Comic Sans', group: 'Windows', body: '"Comic Sans MS", "Segoe UI", sans-serif', display: '"Comic Sans MS", "Segoe UI", sans-serif' },
  "segoe-print": { label: 'Segoe Print', group: 'Windows', body: '"Segoe Print", "Segoe UI", sans-serif', display: '"Segoe Print", "Segoe UI", sans-serif' },
  cascadia: { label: 'Cascadia Mono', group: 'Windows', body: '"Cascadia Mono", Consolas, monospace', display: '"Cascadia Mono", Consolas, monospace' },
  consolas: { label: 'Consolas', group: 'Windows', body: 'Consolas, "Cascadia Mono", monospace', display: 'Consolas, "Cascadia Mono", monospace' },
  inter: { label: 'Inter', group: 'Popular', body: '"Inter Variable", "Segoe UI", sans-serif', display: '"Inter Variable", "Segoe UI", sans-serif' },
  roboto: { label: 'Roboto', group: 'Popular', body: '"Roboto Variable", "Segoe UI", sans-serif', display: '"Roboto Variable", "Segoe UI", sans-serif' },
  "open-sans": { label: 'Open Sans', group: 'Popular', body: '"Open Sans Variable", "Segoe UI", sans-serif', display: '"Open Sans Variable", "Segoe UI", sans-serif' },
  lato: { label: 'Lato', group: 'Popular', body: 'Lato, "Segoe UI", sans-serif', display: 'Lato, "Segoe UI", sans-serif' },
  montserrat: { label: 'Montserrat', group: 'Popular', body: '"Montserrat Variable", "Segoe UI", sans-serif', display: '"Montserrat Variable", "Segoe UI", sans-serif' },
  poppins: { label: 'Poppins', group: 'Popular', body: 'Poppins, "Segoe UI", sans-serif', display: 'Poppins, "Segoe UI", sans-serif' },
  playfair: { label: 'Playfair Display', group: 'Popular', body: '"Playfair Display Variable", Georgia, serif', display: '"Playfair Display Variable", Georgia, serif' },
  merriweather: { label: 'Merriweather', group: 'Popular', body: '"Merriweather Variable", Georgia, serif', display: '"Merriweather Variable", Georgia, serif' },
  crimson: { label: 'Crimson Pro', group: 'Popular', body: '"Crimson Pro Variable", Georgia, serif', display: '"Crimson Pro Variable", Georgia, serif' },
  nunito: { label: 'Nunito', group: 'Cute', body: '"Nunito Variable", "Segoe UI", sans-serif', display: '"Nunito Variable", "Segoe UI", sans-serif' },
  quicksand: { label: 'Quicksand', group: 'Cute', body: '"Quicksand Variable", "Segoe UI", sans-serif', display: '"Quicksand Variable", "Segoe UI", sans-serif' },
  fredoka: { label: 'Fredoka', group: 'Cute', body: '"Fredoka Variable", "Segoe UI", sans-serif', display: '"Fredoka Variable", "Segoe UI", sans-serif' },
  baloo: { label: 'Baloo', group: 'Cute', body: '"Baloo 2 Variable", "Segoe UI", sans-serif', display: '"Baloo 2 Variable", "Segoe UI", sans-serif' },
  comfortaa: { label: 'Comfortaa', group: 'Cute', body: '"Comfortaa Variable", "Segoe UI", sans-serif', display: '"Comfortaa Variable", "Segoe UI", sans-serif' },
  mochiy: { label: 'Mochiy Pop', group: 'Cute', body: '"Mochiy Pop One", "Segoe UI", sans-serif', display: '"Mochiy Pop One", "Segoe UI", sans-serif' },
  "patrick-hand": { label: 'Patrick Hand', group: 'Cute', body: '"Patrick Hand", "Segoe UI", sans-serif', display: '"Patrick Hand", "Segoe UI", sans-serif' },
  pacifico: { label: 'Pacifico', group: 'Cute', body: 'Pacifico, "Segoe Script", cursive', display: 'Pacifico, "Segoe Script", cursive' },
  pixelify: { label: 'Pixelify Sans', group: 'Cute', body: '"Pixelify Sans Variable", Consolas, monospace', display: '"Pixelify Sans Variable", Consolas, monospace' },
};

export type BorderMode = "theme" | "none" | "custom";
export type NumberWeight = "light" | "regular" | "bold";
export type EventStyle = "filled" | "tint" | "outline" | "bar";
export type DotStyle = "dot" | "bar" | "none";
export type Density = "compact" | "comfortable";
export type TimeFormat = "12h" | "24h";

/**
 * Widget footprints in grid units (one unit = a small square): s 1x1,
 * m 2x1, t 1x2, l 2x2. Combos also use w3/w4 (3-4 wide) and t3/t4 (3-4 tall).
 */
export type WidgetSize = "s" | "m" | "t" | "l" | "w3" | "w4" | "t3" | "t4" | "row";
export const WIDGET_SIZES: readonly WidgetSize[] = ["s", "m", "t", "l", "w3", "w4", "t3", "t4", "row"];

export const SIZE_LABEL: Record<WidgetSize, string> = {
  s: msg("Small"),
  m: msg("Medium"),
  t: msg("Tall"),
  l: msg("Large"),
  w3: msg("Wide (3)"),
  w4: msg("Wide (4)"),
  t3: msg("Tall (3)"),
  t4: msg("Tall (4)"),
  row: msg("Row across the screen"),
};

/** The short name on size buttons: S, M, ... and Row. */
export const sizeShort = (s: WidgetSize) => (s === "row" ? t("Row") : s.toUpperCase());

export const UNIT = 158;
export const GAP = 16;
export const SIZE_UNITS: Record<WidgetSize, { cols: number; rows: number }> = {
  s: { cols: 1, rows: 1 },
  m: { cols: 2, rows: 1 },
  t: { cols: 1, rows: 2 },
  l: { cols: 2, rows: 2 },
  w3: { cols: 3, rows: 1 },
  w4: { cols: 4, rows: 1 },
  t3: { cols: 1, rows: 3 },
  t4: { cols: 1, rows: 4 },
  // As wide as its screen (see widgetPx); four columns where there's no screen (previews).
  row: { cols: 4, rows: 1 },
};
const span = (n: number) => UNIT * n + GAP * (n - 1);
/** Base size in CSS px before scaling. */
export const SIZE_PX: Record<WidgetSize, { width: number; height: number }> = Object.fromEntries(
  Object.entries(SIZE_UNITS).map(([k, u]) => [k, { width: span(u.cols), height: span(u.rows) }]),
) as Record<WidgetSize, { width: number; height: number }>;

export type TodayMarker = "circle" | "rounded" | "square" | "ring" | "underline";

export interface WidgetInstance {
  id: string;
  type: string;
  /** Monitor device id, or null for "primary monitor". */
  monitorId: string | null;
  /** Top-left in CSS pixels, relative to the monitor's top-left. */
  x: number;
  y: number;
  size: WidgetSize;
  locked: boolean;
  /** Floats just above the desktop icons so it can be clicked. */
  interactive: boolean;
  /** Per-widget options; each widget type validates its own. */
  options: Record<string, string | number | boolean>;
  /** Its own look on top of Appearance: font, frame, picture, stickers (v12). */
  decor?: Decor;
}

/** Ribbon and lace frames, drawn in code (src/widgets/decor/frames.tsx). */
export const FRAMES = ["none", "ribbon", "lace", "hearts", "garland", "clouds", "stitch", "pixel"] as const;
export type FrameStyle = (typeof FRAMES)[number];
/** Frames that go along edges, and the edges they can go on (v13). */
export const EDGE_FRAMES: readonly FrameStyle[] = ["lace", "hearts", "garland"];
export const FRAME_EDGES = ["top", "bottom", "left", "right"] as const;
export type FrameEdge = (typeof FRAME_EDGES)[number];
/** Where a sticker sits on a widget. */
export const STICKER_SPOTS = ["top-left", "top", "top-right", "left", "right", "bottom-left", "bottom", "bottom-right"] as const;
export type StickerSpot = (typeof STICKER_SPOTS)[number];
export const MAX_STICKERS = 6;
/** How many of your own stickers StephsCal keeps. */
export const MAX_MY_STICKERS = 60;
/** Verses you added for the Verse widget (v22). */
export const MAX_MY_VERSES = 60;
export const MAX_VERSE_TEXT = 1200;
export const MAX_VERSE_REF = 80;

/** A verse you typed or pasted yourself (any translation you own a copy of). */
export interface MyVerse {
  id: string;
  /** Free text, like "1 Corinthians 13:4–7 (NKJV)". */
  ref: string;
  text: string;
}

export interface Sticker {
  /** A built-in sticker (src/widgets/decor/stickers.ts), or "my:<picture name>" for one you added. */
  kind: string;
  spot: StickerSpot;
  /** 1 = small, 2 = medium, 3 = large. */
  size: number;
  /** Turned this many degrees, -180 to 180 (v14). */
  rotate: number;
}

/** A sticker kind: a built-in name, or "my:" and one of StephsCal's picture copies. */
export const isStickerKind = (v: unknown): v is string =>
  typeof v === "string" && (/^[a-z0-9-]{1,32}$/.test(v) || (v.startsWith("my:") && isImageName(v.slice(3))));

export interface Decor {
  /** null = the Appearance font. */
  font: FontChoice | null;
  frame: FrameStyle;
  /** "" = the accent color. */
  frameColor: string;
  /** Lace, heart lace and garland: the edges they go on; null = the frame's own (v13). */
  frameEdges: FrameEdge[] | null;
  /** A picture copied into StephsCal's own folder (only its file name), or null. */
  image: string | null;
  imageFit: "fill" | "fit";
  /** The picture's opacity, 5-100 % (v14; it was a "fade" before). */
  imageOpacity: number;
  /** Which part of the picture shows: 0 = left/top, 50 = center, 100 = right/bottom (v14). */
  imageX: number;
  imageY: number;
  /** The picture's size, 100-400 % (v14). */
  imageZoom: number;
  stickers: Sticker[];
  /** Its own background tint: "" = the Appearance tint, "none" = no tint, or a color (v21). */
  tint: string;
  /** Its own tint strength, 5-100 %; null = the Appearance strength (v21). */
  tintStrength: number | null;
  /** Its own theme: "" = the Appearance theme, a built-in theme, or one of yours (a custom theme id) (v22). */
  theme: string;
  /** false = no card: no background, border or shadow, just the content on the desktop (v22). */
  card: boolean;
}

export const DEFAULT_DECOR: Decor = {
  font: null,
  frame: "none",
  frameColor: "",
  frameEdges: null,
  image: null,
  imageFit: "fill",
  imageOpacity: 45,
  imageX: 50,
  imageY: 50,
  imageZoom: 100,
  stickers: [],
  tint: "",
  tintStrength: null,
  theme: "",
  card: true,
};

/** A widget's decor with every field filled in. */
export const decorOf = (w: Pick<WidgetInstance, "decor">): Decor => ({ ...DEFAULT_DECOR, ...w.decor });

/** Picture file names StephsCal makes: random, a known picture type, nothing else (Rust checks the same). */
export const isImageName = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9-]{8,64}\.(png|jpe?g|gif|webp|bmp)$/.test(v);

function decor(v: unknown): Decor | undefined {
  if (!isObj(v)) return undefined;
  const d = DEFAULT_DECOR;
  const stickers = Array.isArray(v.stickers)
    ? v.stickers
        .filter(isObj)
        .filter((st) => isStickerKind(st.kind))
        .map((st) => ({
          kind: st.kind as string,
          spot: oneOf(st.spot, STICKER_SPOTS, "top-right"),
          size: Math.round(num(st.size, 2, 1, 3)),
          rotate: Math.round(num(st.rotate, 0, -180, 180)),
        }))
        .slice(0, MAX_STICKERS)
    : [];
  return {
    font: v.font === null ? null : (FONTS as readonly unknown[]).includes(v.font) ? (v.font as FontChoice) : null,
    frame: oneOf(v.frame, FRAMES, d.frame),
    frameColor: v.frameColor === "" ? "" : color(v.frameColor, ""),
    // v13: new. Each edge once, in order; none picked = the frame's own.
    frameEdges: Array.isArray(v.frameEdges) && v.frameEdges.some((e) => (FRAME_EDGES as readonly unknown[]).includes(e)) ? FRAME_EDGES.filter((e) => (v.frameEdges as unknown[]).includes(e)) : null,
    image: isImageName(v.image) ? v.image : null,
    imageFit: oneOf(v.imageFit, ["fill", "fit"] as const, d.imageFit),
    // v14: opacity instead of a fade over the picture (fade 55 % = opacity 45 %).
    imageOpacity: Math.round(num(typeof v.imageOpacity === "number" ? v.imageOpacity : typeof v.imageFade === "number" ? 100 - v.imageFade : d.imageOpacity, d.imageOpacity, 5, 100)),
    imageX: Math.round(num(v.imageX, d.imageX, 0, 100)),
    imageY: Math.round(num(v.imageY, d.imageY, 0, 100)),
    imageZoom: Math.round(num(v.imageZoom, d.imageZoom, 100, 400)),
    stickers,
    // v21: new.
    tint: v.tint === "none" ? "none" : v.tint === "" ? "" : color(v.tint, ""),
    tintStrength: typeof v.tintStrength === "number" ? Math.round(num(v.tintStrength, 30, 5, 100)) : null,
    // v22: new.
    theme: typeof v.theme === "string" && ((THEMES as readonly string[]).includes(v.theme) || /^t-[a-z0-9]{1,24}$/.test(v.theme)) ? v.theme : "",
    card: v.card !== false,
  };
}

export type CalendarProvider = "google" | "outlook" | "ics";

/** A calendar the user added. Its secret link lives in Windows Credential Manager, never here. */
export interface CalendarRef {
  id: string;
  name: string;
  color: string;
  enabled: boolean;
  /** Minutes between downloads, or null to follow `general.defaultRefresh` (the Performance setting). */
  refreshMinutes: number | null;
  /** Google's public holiday calendar id ("en.usa") for built-in holiday calendars, else null. */
  holiday: string | null;
  provider: CalendarProvider;
}

export const REFRESH_CHOICES = [5, 15, 30, 60] as const;
/** Every refresh time a calendar may have: the choices, plus once a day for holidays. */
const REFRESH_ALLOWED: readonly number[] = [...REFRESH_CHOICES, 1440];

/** Seconds between checks for monitor, resolution, Explorer and wallpaper changes. */
export const DISPLAY_CHECK_CHOICES = [2, 5, 15] as const;
/** Milliseconds between pointer checks while an interactive widget is showing. */
export const POINTER_CHECK_CHOICES = [40, 60, 120] as const;

/** The Settings window's and editor's look: follow Windows, or always dark or light. */
export const APP_THEMES = ["system", "dark", "light"] as const;
export type AppTheme = (typeof APP_THEMES)[number];
/** Languages StephsCal speaks (src/i18n). */
export const LANGUAGE_CODES: readonly string[] = ["en", "es", "pt-BR", "zh-CN", "hi", "fr", "de", "ja", "ru", "id"];

/** How smoothly pets animate: Light plays fewer frames, Smooth glides between them. */
export const PET_ANIMATIONS = ["light", "normal", "smooth"] as const;
export type PetAnimation = (typeof PET_ANIMATIONS)[number];
/** How many pets may follow the pointer at once (0 = all of them). */
export const PETS_AT_ONCE_CHOICES = [1, 2, 0] as const;
/** Minutes without mouse or keyboard before widgets pause (0 = never). */
export const AWAY_CHOICES = [0, 5, 15, 30] as const;

type PerformanceSettings = Pick<Settings["general"], "defaultRefresh" | "displayCheckSeconds" | "pointerCheckMs" | "petAnimation">;

/**
 * Everything the Performance presets set. These are the only settings that
 * change how often StephsCal does background work; all three are shown and
 * can be changed one by one.
 */
export const PERFORMANCE_PRESETS: Record<PowerMode, PerformanceSettings> = {
  low: { defaultRefresh: 30, displayCheckSeconds: 15, pointerCheckMs: 120, petAnimation: "light" },
  medium: { defaultRefresh: 15, displayCheckSeconds: 5, pointerCheckMs: 60, petAnimation: "normal" },
  high: { defaultRefresh: 5, displayCheckSeconds: 2, pointerCheckMs: 40, petAnimation: "smooth" },
};

const LEVELS = ["low", "medium", "high"] as const;

/** The preset all three settings match, or "custom". */
export function performanceLevel(g: PerformanceSettings): PowerMode | "custom" {
  return (
    LEVELS.find((l) => {
      const p = PERFORMANCE_PRESETS[l];
      return (
        g.defaultRefresh === p.defaultRefresh &&
        g.displayCheckSeconds === p.displayCheckSeconds &&
        g.pointerCheckMs === p.pointerCheckMs &&
        g.petAnimation === p.petAnimation
      );
    }) ?? "custom"
  );
}

/** Picking a preset sets all three settings. */
export function choosePerformance(s: Settings, level: PowerMode): Settings {
  return { ...s, general: { ...s.general, ...PERFORMANCE_PRESETS[level] } };
}

/** How often a calendar actually refreshes. */
export const calendarRefresh = (c: Pick<CalendarRef, "refreshMinutes">, g: Pick<Settings["general"], "defaultRefresh">) =>
  c.refreshMinutes ?? g.defaultRefresh;

/** Colors offered for calendars, in order of assignment. */
export const CALENDAR_COLORS = [
  "#5a9fd8",
  "#5cc6a0",
  "#f0997b",
  "#afa9ec",
  "#ed93b1",
  "#efb44f",
  "#4fc1c9",
  "#a4a7ae",
] as const;

export interface Settings {
  version: number;
  placement: {
    mode: PlacementMode;
    snapToGrid: boolean;
    gridSize: number;
    /** Locks every widget in place. */
    locked: boolean;
    /** Smart guides while dragging: line up with the screen and other widgets. */
    guides: boolean;
    /** Space kept from the screen edges and between widgets (guides, position buttons, Shift + arrow). */
    gap: number;
  };
  appearance: {
    theme: Theme;
    accent: string;
    /** Widget background opacity, 0–100. */
    opacity: number;
    /** Corner radius in px. */
    radius: number;
    todayMarker: TodayMarker;
    /** Widget size multiplier (1 = 100%), applied after auto-fit. */
    scale: number;
    /** Keep widgets the same proportion of the screen on any monitor. */
    autoScale: boolean;
    /** Background for the "solid" theme. */
    background: string;
    border: BorderMode;
    borderColor: string;
    /** Drop shadow strength, 0-100. */
    shadow: number;
    font: FontChoice;
    /** Text color override; empty means the theme's own. */
    textColor: string;
    /** Text size multiplier, 0.85-1.25. */
    textScale: number;
    numberWeight: NumberWeight;
    uppercaseHeadings: boolean;
    eventStyle: EventStyle;
    dotStyle: DotStyle;
    /** Event dots in the accent color or each calendar's color. */
    dotColor: "accent" | "calendar";
    weekNumbers: boolean;
    highlightWeekends: boolean;
    showOtherMonths: boolean;
    density: Density;
    /** Glass theme style (v17; v20 split "liquid" into svg, shader and clear): see GLASS_STYLES. */
    glassStyle: GlassStyle;
    /** Liquid glass, each 0-100: how much the edges bend the wallpaper, how frosted it is, the color fringe at the edges, the light on the rim. */
    glassBend: number;
    glassFrost: number;
    glassFringe: number;
    glassShine: number;
    /** How thick the curved glass rim is, 0-100 (v19). */
    glassEdge: number;
    /** Liquid glass even while a live-wallpaper app runs, bending Windows' still wallpaper picture (v18). */
    glassWithLiveWallpaper: boolean;
    /** A color tinting every widget's background, any theme; "" = none (v21). */
    tint: string;
    /** How strong the tint is, 5-100 % (v21). */
    tintStrength: number;
    /** The custom theme in use (an id in `customThemes`), or "" for the built-in `theme` (v21). */
    customTheme: string;
  };
  general: {
    startWithWindows: boolean;
    timeFormat: TimeFormat;
    weekStartsOn: 0 | 1;
    /** Global shortcut for edit mode, e.g. "ctrl+alt+w". */
    editHotkey: string;
    /** The shortcut can be turned off; edit mode stays in the tray and Settings. */
    editHotkeyEnabled: boolean;
    /** Refresh time for every calendar that follows the default (set with the Performance level), in minutes. */
    defaultRefresh: number;
    /** The first-run setup guide has been finished or skipped. */
    setupDone: boolean;
    /**
     * Install updates without asking (published builds only). Off by default:
     * StephsCal still checks and tells the user, but waits for them.
     */
    installUpdatesAutomatically: boolean;
    /** Last update version the user was notified about (each version notifies once). */
    updateNotified: string;
    /** Seconds between checks for display and wallpaper changes (Performance). */
    displayCheckSeconds: number;
    /** Milliseconds between pointer checks for interactive widgets (Performance). */
    pointerCheckMs: number;
    /** The built-in Holidays calendar has been set up once (added, or turned off by the user). */
    holidaysSetUp: boolean;
    /** Pets' animation level (Performance; set by the presets too). */
    petAnimation: PetAnimation;
    /** How many pets may follow the pointer at once; 0 = all. */
    petsAtOnce: number;
    /** Pause a monitor's widgets while an app is full screen on it. */
    pauseFullscreen: boolean;
    /** Pause a monitor's widgets while windows cover its whole desktop. */
    pauseCovered: boolean;
    /** Pause everything after this many minutes away, or while the PC is locked; 0 = never. */
    pauseAwayMinutes: number;
    /** With Windows battery saver on, pets nap and animate at the lightest level. */
    pauseBatterySaver: boolean;
    /** StephsCal and its WebView2 processes run on Windows' power-saving schedule at below-normal priority (v15). */
    efficiencyMode: boolean;
    /** The Settings window's and editor's look (widgets have their own theme in Appearance) (v16). */
    appTheme: AppTheme;
    /** The app's language; "system" follows Windows (v16). */
    language: string;
  };
  calendars: CalendarRef[];
  widgets: WidgetInstance[];
  /** Saved layouts: widgets plus look, switchable in one click. */
  profiles: Profile[];
  /** Event details cards pinned to the desktop. */
  pinnedEvents: PinnedEvent[];
  /** Stickers you added: StephsCal's copies of your pictures (file names only, v14). */
  myStickers: string[];
  /** Widget themes you made (v21). */
  customThemes: CustomTheme[];
  /** Verses you added for the Verse widget (v22). */
  myVerses: MyVerse[];
}

/**
 * A widget theme you made (Appearance -> New theme): a built-in theme to start
 * from, colors over it ("" keeps the built-in's), and CSS for anything else.
 * The CSS only reaches widgets using the theme and is cleaned of anything that
 * could load from the internet (widgets/themeCss.ts) before it's used.
 */
export interface CustomTheme {
  id: string;
  name: string;
  base: Theme;
  background: string;
  text: string;
  muted: string;
  accent: string;
  border: string;
  css: string;
}

export const MAX_CUSTOM_THEMES = 30;
export const MAX_THEME_CSS = 20000;

/** A custom theme from anything (settings or an imported file); null if it isn't one. `id` replaces the file's, if given. */
export function customThemeOf(v: unknown, id?: string): CustomTheme | null {
  if (!isObj(v)) return null;
  const tid = id ?? v.id;
  if (typeof tid !== "string" || !/^t-[a-z0-9]{1,24}$/.test(tid)) return null;
  const opt = (c: unknown) => (c === "" || c === undefined ? "" : color(c, ""));
  const name = typeof v.name === "string" ? v.name.trim().slice(0, 40) : "";
  return {
    id: tid,
    name: name || "My theme",
    base: oneOf(v.base, THEMES, "dark"),
    background: opt(v.background),
    text: opt(v.text),
    muted: opt(v.muted),
    accent: opt(v.accent),
    border: opt(v.border),
    css: typeof v.css === "string" ? v.css.slice(0, MAX_THEME_CSS) : "",
  };
}

/** The custom theme the appearance uses, if it still exists. */
export const activeCustomTheme = (s: Pick<Settings, "customThemes">, a: Pick<Settings["appearance"], "customTheme">): CustomTheme | undefined =>
  a.customTheme ? s.customThemes.find((t) => t.id === a.customTheme) : undefined;

/** An event details card left open on the desktop. Removed once the event ends. */
export interface PinnedEvent {
  /** The occurrence's `CalendarEvent.key`. */
  key: string;
  calendarId: string;
  /** Monitor device id, or null for "primary monitor". */
  monitorId: string | null;
  /** Top-left in CSS pixels, relative to the monitor. */
  x: number;
  y: number;
  /** When the event ends (Unix ms); the card goes away after that. */
  end: number;
}

export const MAX_PINNED_EVENTS = 12;

/** Pins whose event hasn't ended yet. */
export const activePins = (pins: PinnedEvent[], now: number) => pins.filter((p) => p.end > now);

function pinnedEvent(v: unknown): PinnedEvent | null {
  if (!isObj(v) || typeof v.key !== "string" || !v.key || v.key.length > 400) return null;
  if (typeof v.calendarId !== "string" || !/^[A-Za-z0-9-]{1,64}$/.test(v.calendarId)) return null;
  if (typeof v.end !== "number" || !Number.isFinite(v.end)) return null;
  return {
    key: v.key,
    calendarId: v.calendarId,
    monitorId: typeof v.monitorId === "string" ? v.monitorId : null,
    x: Math.max(0, Math.round(num(v.x, 0, 0, 100_000))),
    y: Math.max(0, Math.round(num(v.y, 0, 0, 100_000))),
    end: v.end,
  };
}

export interface Profile {
  id: string;
  name: string;
  /** Unix ms. */
  savedAt: number;
  widgets: WidgetInstance[];
  appearance: Settings["appearance"];
}

export const MAX_PROFILES = 20;

export const GRID_SIZES = [8, 16, 24, 32, 48] as const;
export const GAP_CHOICES = [0, 8, 16, 24, 32, 48] as const;

export function defaultSettings(): Settings {
  return {
    version: SETTINGS_VERSION,
    placement: { mode: "embedded", snapToGrid: true, gridSize: 16, locked: false, guides: true, gap: 24 },
    appearance: {
      theme: "dark",
      accent: "#7d9ef0",
      opacity: 92,
      radius: 22,
      todayMarker: "circle",
      scale: 1,
      autoScale: true,
      background: "#1c1c1e",
      border: "theme",
      borderColor: "#ffffff",
      shadow: 0,
      font: "segoe",
      textColor: "",
      textScale: 1,
      numberWeight: "regular",
      uppercaseHeadings: true,
      eventStyle: "filled",
      dotStyle: "dot",
      dotColor: "accent",
      weekNumbers: false,
      highlightWeekends: false,
      showOtherMonths: true,
      density: "comfortable",
      glassStyle: "shader",
      glassBend: 55,
      glassFrost: 25,
      glassFringe: 30,
      glassShine: 60,
      glassEdge: 45,
      glassWithLiveWallpaper: false,
      tint: "",
      tintStrength: 30,
      customTheme: "",
    },
    general: { startWithWindows: true, timeFormat: "12h", weekStartsOn: 0, editHotkey: "ctrl+alt+w", editHotkeyEnabled: true, defaultRefresh: 15, setupDone: false, installUpdatesAutomatically: false, updateNotified: "", displayCheckSeconds: 5, pointerCheckMs: 60, holidaysSetUp: false, petAnimation: "normal", petsAtOnce: 1, pauseFullscreen: true, pauseCovered: true, pauseAwayMinutes: 15, pauseBatterySaver: true, efficiencyMode: true, appTheme: "system", language: "system" },
    calendars: [],
    // x is replaced with "centered" on first run (see placeDefaultWidgets).
    widgets: [{ id: "w-month-next", type: "month-next", monitorId: null, x: 0, y: 48, size: "m", locked: false, interactive: false, options: {} }],
    profiles: [],
    pinnedEvents: [],
    myStickers: [],
    customThemes: [],
    myVerses: [],
  };
}

// ---------------------------------------------------------------------------
// Validation helpers. Each returns the fallback when the input is unusable.
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function oneOf<T extends string | number>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function num(v: unknown, fallback: number, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

function color(v: unknown, fallback: string): string {
  return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback;
}

/** v1 had a placeholder "clock" widget sized in px. */
const RENAMED_TYPES: Record<string, string> = { clock: "clock-next" };

function widget(v: unknown, index: number): WidgetInstance | null {
  if (!isObj(v) || typeof v.type !== "string" || v.type.length === 0) return null;
  const options: WidgetInstance["options"] = {};
  if (isObj(v.options)) {
    for (const [k, val] of Object.entries(v.options)) {
      if (typeof val === "string" || typeof val === "boolean" || (typeof val === "number" && Number.isFinite(val))) {
        options[k] = typeof val === "string" ? val.slice(0, 400) : val;
      }
    }
  }
  return {
    id: typeof v.id === "string" && v.id ? v.id.slice(0, 64) : `w-${index}-${Date.now().toString(36)}`,
    type: RENAMED_TYPES[v.type] ?? v.type,
    monitorId: typeof v.monitorId === "string" ? v.monitorId : null,
    x: Math.round(num(v.x, 48, -10000, 100000)),
    y: Math.round(num(v.y, 48, -10000, 100000)),
    size: oneOf(v.size, WIDGET_SIZES, "s"),
    locked: bool(v.locked, false),
    interactive: bool(v.interactive, false),
    options,
    // v12: new; only kept when there's something in it.
    ...(isObj(v.decor) ? { decor: decor(v.decor) } : {}),
  };
}

/** "ctrl+alt+w"-style shortcut: 1-3 modifiers plus one key. */
function hotkey(v: unknown, fallback: string): string {
  if (typeof v !== "string") return fallback;
  const parts = v.toLowerCase().split("+").map((p) => p.trim());
  const mods = parts.slice(0, -1);
  const key = parts[parts.length - 1];
  const okMods = mods.length >= 1 && mods.length <= 3 && mods.every((m) => ["ctrl", "alt", "shift", "super"].includes(m));
  const okKey = /^([a-z0-9]|f([1-9]|1[0-2]))$/.test(key ?? "");
  return okMods && okKey && new Set(mods).size === mods.length ? parts.join("+") : fallback;
}

function widgetList(raw: unknown): WidgetInstance[] {
  if (!Array.isArray(raw)) return [];
  const widgets = raw.map(widget).filter((w): w is WidgetInstance => w !== null);
  // Ids must be unique or drag/save would affect the wrong widget.
  const seen = new Set<string>();
  for (const w of widgets) {
    while (seen.has(w.id)) w.id = `${w.id}-dup`;
    seen.add(w.id);
  }
  return widgets;
}

function calendar(v: unknown, index: number): CalendarRef | null {
  if (!isObj(v) || typeof v.id !== "string" || !/^[A-Za-z0-9-]{1,64}$/.test(v.id)) return null;
  return {
    id: v.id,
    name: typeof v.name === "string" && v.name.trim() ? v.name.trim().slice(0, 80) : "Calendar",
    color: color(v.color, CALENDAR_COLORS[index % CALENDAR_COLORS.length]),
    enabled: bool(v.enabled, true),
    // Anything that isn't one of the offered times means "follow the default".
    refreshMinutes: REFRESH_ALLOWED.includes(v.refreshMinutes as number) ? (v.refreshMinutes as number) : null,
    holiday: typeof v.holiday === "string" && /^[a-z]{2}\.[a-z_.]{2,60}$/.test(v.holiday) ? v.holiday : null,
    provider: oneOf(v.provider, ["google", "outlook", "ics"] as const, "ics"),
  };
}


function appearance(a: Obj, d: Settings["appearance"]): Settings["appearance"] {
  return {
      theme: oneOf(a.theme, THEMES, d.theme),
      accent: color(a.accent, d.accent),
      opacity: Math.round(num(a.opacity, d.opacity, 0, 100)),
      radius: Math.round(num(a.radius, d.radius, 0, 40)),
      todayMarker: oneOf(a.todayMarker, ["circle", "rounded", "square", "ring", "underline"] as const, d.todayMarker),
      scale: Math.round(num(a.scale, d.scale, 0.75, 1.5) * 100) / 100,
      autoScale: bool(a.autoScale, d.autoScale),
      background: color(a.background, d.background),
      border: oneOf(a.border, ["theme", "none", "custom"] as const, d.border),
      borderColor: color(a.borderColor, d.borderColor),
      shadow: Math.round(num(a.shadow, d.shadow, 0, 100)),
      font: oneOf(a.font, FONTS, d.font),
      textColor: a.textColor === "" ? "" : color(a.textColor, d.textColor),
      textScale: Math.round(num(a.textScale, d.textScale, 0.85, 1.25) * 100) / 100,
      numberWeight: oneOf(a.numberWeight, ["light", "regular", "bold"] as const, d.numberWeight),
      uppercaseHeadings: bool(a.uppercaseHeadings, d.uppercaseHeadings),
      eventStyle: oneOf(a.eventStyle, ["filled", "tint", "outline", "bar"] as const, d.eventStyle),
      dotStyle: oneOf(a.dotStyle, ["dot", "bar", "none"] as const, d.dotStyle),
      dotColor: oneOf(a.dotColor, ["accent", "calendar"] as const, d.dotColor),
      weekNumbers: bool(a.weekNumbers, d.weekNumbers),
      highlightWeekends: bool(a.highlightWeekends, d.highlightWeekends),
      showOtherMonths: bool(a.showOtherMonths, d.showOtherMonths),
      density: oneOf(a.density, ["compact", "comfortable"] as const, d.density),
      // v17: new; older documents get liquid glass at the defaults.
      // v20: "liquid" was the shader version.
      glassStyle: oneOf(a.glassStyle === "liquid" ? "shader" : a.glassStyle, GLASS_STYLES, d.glassStyle),
      glassBend: Math.round(num(a.glassBend, d.glassBend, 0, 100)),
      glassFrost: Math.round(num(a.glassFrost, d.glassFrost, 0, 100)),
      glassFringe: Math.round(num(a.glassFringe, d.glassFringe, 0, 100)),
      glassShine: Math.round(num(a.glassShine, d.glassShine, 0, 100)),
      // v19: new.
      glassEdge: Math.round(num(a.glassEdge, d.glassEdge, 0, 100)),
      // v18: new; off, so glass stays classic over live wallpapers unless asked.
      glassWithLiveWallpaper: bool(a.glassWithLiveWallpaper, d.glassWithLiveWallpaper),
      // v21: new.
      tint: a.tint === "" ? "" : color(a.tint, d.tint),
      tintStrength: Math.round(num(a.tintStrength, d.tintStrength, 5, 100)),
      customTheme: typeof a.customTheme === "string" && /^t-[a-z0-9]{1,24}$/.test(a.customTheme) ? a.customTheme : "",
    };
}

function profile(v: unknown, d: Settings["appearance"]): Profile | null {
  if (!isObj(v) || typeof v.id !== "string" || typeof v.name !== "string" || !v.name.trim()) return null;
  return {
    id: v.id.slice(0, 64),
    name: v.name.trim().slice(0, 60),
    savedAt: Math.round(num(v.savedAt, 0, 0, 1e15)),
    widgets: widgetList(v.widgets),
    appearance: appearance(isObj(v.appearance) ? v.appearance : {}, d),
  };
}

/** The preset a document's three performance settings match (Medium when none), for pets' animation in v11. */
function oldLevelFor(g: Record<string, unknown>): PowerMode {
  return (
    LEVELS.find((l) => {
      const p = PERFORMANCE_PRESETS[l];
      return g.defaultRefresh === p.defaultRefresh && g.displayCheckSeconds === p.displayCheckSeconds && g.pointerCheckMs === p.pointerCheckMs;
    }) ?? "medium"
  );
}

/** Turns any stored value into a valid, current settings document. */
export function migrate(raw: unknown): Settings {
  const d = defaultSettings();
  if (!isObj(raw)) return d;

  // Future: `if (version < 2) raw = v1ToV2(raw)` etc. Keep each step pure and tested.

  const p = isObj(raw.placement) ? raw.placement : {};
  const a = isObj(raw.appearance) ? raw.appearance : {};
  const g = isObj(raw.general) ? raw.general : {};

  const version = typeof raw.version === "number" ? raw.version : 0;
  const pets = (list: WidgetInstance[]) => (version < 10 ? petSizesV10(list) : list);
  const widgets = Array.isArray(raw.widgets) ? pets(widgetList(raw.widgets)) : d.widgets;

  const calendars: CalendarRef[] = [];
  if (Array.isArray(raw.calendars)) {
    raw.calendars.forEach((c) => {
      const parsed = calendar(c, calendars.length);
      if (parsed && !calendars.some((x) => x.id === parsed.id)) calendars.push(parsed);
    });
  }

  const oldLevel = oneOf(g.powerMode, LEVELS, "medium");

  // v5: calendars can follow the Performance refresh time. Ones still on the
  // old default follow it from now on; ones set to their own time keep it.
  const oldDefault = oneOf(g.defaultRefresh, REFRESH_CHOICES, 15 as (typeof REFRESH_CHOICES)[number]);
  if (version < 5) for (const c of calendars) if (c.refreshMinutes === oldDefault) c.refreshMinutes = null;

  return {
    version: SETTINGS_VERSION,
    placement: {
      mode: oneOf(p.mode, ["embedded", "floating"] as const, d.placement.mode),
      snapToGrid: bool(p.snapToGrid, d.placement.snapToGrid),
      gridSize: oneOf(p.gridSize, GRID_SIZES, d.placement.gridSize as (typeof GRID_SIZES)[number]),
      locked: bool(p.locked, d.placement.locked),
      // v9: new.
      guides: bool(p.guides, d.placement.guides),
      gap: oneOf(p.gap, GAP_CHOICES, d.placement.gap as (typeof GAP_CHOICES)[number]),
    },
    appearance: appearance(a, d.appearance),
    general: {
      startWithWindows: bool(g.startWithWindows, d.general.startWithWindows),
      timeFormat: oneOf(g.timeFormat, ["12h", "24h"] as const, d.general.timeFormat),
      weekStartsOn: oneOf(g.weekStartsOn, [0, 1] as const, d.general.weekStartsOn),
      editHotkey: hotkey(g.editHotkey, d.general.editHotkey),
      editHotkeyEnabled: bool(g.editHotkeyEnabled, true),
      defaultRefresh: oneOf(g.defaultRefresh, REFRESH_CHOICES, 15 as (typeof REFRESH_CHOICES)[number]),
      setupDone: bool(g.setupDone, false),
      // v3: v2's `autoUpdate` only meant "check automatically" (checks now always
      // run), so it never turns into automatic installs.
      installUpdatesAutomatically: bool(g.installUpdatesAutomatically, false),
      updateNotified: typeof g.updateNotified === "string" ? g.updateNotified.slice(0, 64) : "",
      // v6: explicit settings. Older documents start from the preset they
      // had picked (v4-v5 `powerMode`), or Medium.
      displayCheckSeconds: oneOf(g.displayCheckSeconds, DISPLAY_CHECK_CHOICES, PERFORMANCE_PRESETS[oldLevel].displayCheckSeconds as (typeof DISPLAY_CHECK_CHOICES)[number]),
      pointerCheckMs: oneOf(g.pointerCheckMs, POINTER_CHECK_CHOICES, PERFORMANCE_PRESETS[oldLevel].pointerCheckMs as (typeof POINTER_CHECK_CHOICES)[number]),
      // v8: new. Existing users get the Holidays calendar offered once too.
      holidaysSetUp: bool(g.holidaysSetUp, false),
      // v11: new. Pets animate at the level of the preset already in use.
      petAnimation: oneOf(g.petAnimation, PET_ANIMATIONS, PERFORMANCE_PRESETS[oldLevelFor(g)].petAnimation),
      petsAtOnce: oneOf(g.petsAtOnce, PETS_AT_ONCE_CHOICES, 1 as (typeof PETS_AT_ONCE_CHOICES)[number]),
      pauseFullscreen: bool(g.pauseFullscreen, true),
      pauseCovered: bool(g.pauseCovered, true),
      pauseAwayMinutes: oneOf(g.pauseAwayMinutes, AWAY_CHOICES, 15 as (typeof AWAY_CHOICES)[number]),
      pauseBatterySaver: bool(g.pauseBatterySaver, true),
      // v15: new, on for everyone.
      efficiencyMode: bool(g.efficiencyMode, true),
      // v16: new. Both follow Windows until changed.
      appTheme: oneOf(g.appTheme, APP_THEMES, "system"),
      language: typeof g.language === "string" && (g.language === "system" || LANGUAGE_CODES.includes(g.language)) ? g.language : "system",
    },
    calendars,
    widgets,
    profiles: Array.isArray(raw.profiles)
      ? raw.profiles
          .map((p) => profile(p, d.appearance))
          .filter((p): p is Profile => p !== null)
          .map((p) => ({ ...p, widgets: pets(p.widgets) }))
          .slice(0, MAX_PROFILES)
      : [],
    // v7: new.
    pinnedEvents: Array.isArray(raw.pinnedEvents)
      ? raw.pinnedEvents
          .map(pinnedEvent)
          .filter((p): p is PinnedEvent => p !== null && calendars.some((c) => c.id === p.calendarId))
          .filter((p, i, all) => all.findIndex((q) => q.key === p.key) === i)
          .slice(0, MAX_PINNED_EVENTS)
      : [],
    // v14: new.
    myStickers: Array.isArray(raw.myStickers) ? [...new Set(raw.myStickers.filter(isImageName))].slice(0, MAX_MY_STICKERS) : [],
    // v21: new. Each id once.
    customThemes: Array.isArray(raw.customThemes)
      ? raw.customThemes
          .map((t) => customThemeOf(t))
          .filter((t): t is CustomTheme => t !== null)
          .filter((t, i, all) => all.findIndex((u) => u.id === t.id) === i)
          .slice(0, MAX_CUSTOM_THEMES)
      : [],
    // v22: new. Each id once.
    myVerses: Array.isArray(raw.myVerses)
      ? raw.myVerses
          .map(myVerseOf)
          .filter((v): v is MyVerse => v !== null)
          .filter((v, i, all) => all.findIndex((u) => u.id === v.id) === i)
          .slice(0, MAX_MY_VERSES)
      : [],
  };
}

/** A clean MyVerse, or null when there's no usable text. */
export function myVerseOf(raw: unknown): MyVerse | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" && /^v-[a-z0-9]{1,24}$/.test(r.id) ? r.id : null;
  const text = typeof r.text === "string" ? r.text.replace(/\s+/g, " ").trim().slice(0, MAX_VERSE_TEXT) : "";
  const ref = typeof r.ref === "string" ? r.ref.replace(/\s+/g, " ").trim().slice(0, MAX_VERSE_REF) : "";
  return id && text ? { id, ref, text } : null;
}

/**
 * What goes into an exported settings file. Calendars are left out: their
 * links live in Windows Credential Manager and can't (and shouldn't) travel
 * in a file.
 */
export function exportDocument(s: Settings): string {
  // Pinned cards point at calendar events, so they stay behind too.
  const { calendars: _calendars, pinnedEvents: _pinned, ...rest } = s;
  return JSON.stringify({ app: "StephsCal", exportedAt: new Date().toISOString(), ...rest }, null, 2);
}

/** Applies an imported file on top of current settings, keeping calendars. */
export function importDocument(current: Settings, text: string): Settings {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a StephsCal settings file.");
  }
  if (!isObj(raw) || raw.app !== "StephsCal") throw new Error("That file isn't a StephsCal settings file.");
  // Calendars and pinned cards belong to this PC, not to the file.
  const next = migrate({ ...raw, calendars: current.calendars, pinnedEvents: current.pinnedEvents });
  return { ...next, calendars: current.calendars, pinnedEvents: current.pinnedEvents };
}

/** x = y = AUTO_PLACE means "find a free spot for me" (the primary canvas places it). */
export const AUTO_PLACE = -1;

export const isAutoPlaced = (w: Pick<WidgetInstance, "x" | "y">) => w.x === AUTO_PLACE && w.y === AUTO_PLACE;

/** Pixel size of a widget after scaling. A row spans the whole `screen` (CSS px) when given. */
export function widgetPx(w: Pick<WidgetInstance, "size">, scale: number, screen?: { width: number }): { width: number; height: number } {
  const base = SIZE_PX[w.size];
  const width = w.size === "row" && screen ? screen.width : Math.round(base.width * scale);
  return { width, height: Math.round(base.height * scale) };
}

/**
 * v10: pets come as a row across the screen or an M box (no more S, and no
 * "Wanders" option). Pets that wandered the screen become rows; ones kept in
 * their spot become M boxes.
 */
export function petSizesV10(widgets: WidgetInstance[]): WidgetInstance[] {
  return widgets.map((w) => {
    if (w.type !== "pet") return w;
    const { roam, ...options } = w.options;
    return { ...w, size: roam === "spot" ? "m" : "row", options };
  });
}

/**
 * Auto-fit: widgets were designed for a 1080 px tall (CSS px) screen. Bigger
 * screens scale up so widgets keep the same proportion; small laptops never
 * shrink below 90% so text stays readable.
 */
export function autoFitFactor(screen: { width: number; height: number }): number {
  const short = Math.min(screen.width, screen.height);
  if (!Number.isFinite(short) || short <= 0) return 1;
  return Math.min(2, Math.max(0.9, short / 1080));
}

export function effectiveScale(a: Settings["appearance"], screen: { width: number; height: number }): number {
  return Math.round((a.autoScale ? autoFitFactor(screen) : 1) * a.scale * 1000) / 1000;
}
