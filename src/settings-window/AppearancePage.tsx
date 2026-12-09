import { msg, t } from "../i18n";
import { useCalendars, type CalendarState } from "../calendar/useCalendars";
import { activeCustomTheme, defaultSettings, GLASS_STYLES, SIZE_PX, type GlassStyle, type Settings, type Theme } from "../settings/schema";
import { fontOptions, lookFor } from "../widgets/look";
import { widgetRegistry } from "../widgets/registry";
import { Select } from "../ui/Select";
import { Row, Section, Segmented, Slider, Swatches, Toggle } from "./controls";
import { useLayoutEffect, useRef, useState } from "react";
import { SampleGlass } from "../widgets/glass/GlassCanvas";
import { ThemeStyle } from "../widgets/ThemeStyle";
import { addPreset, addTheme, deleteTheme, exportTheme, importTheme, ThemeMaker } from "./ThemeMaker";
import { addMenuItems } from "../ui/ContextMenu";
import { THEME_PRESETS } from "../widgets/themePresets";
import { isAnimated } from "../widgets/themeCss";
import { ChevronIcon } from "./icons";
import { SAMPLE_WALLPAPER } from "../widgets/glass/sampleWallpaper";

interface Props {
  settings: Settings;
  update: (change: (s: Settings) => Settings) => Promise<void>;
  /** Dev preview only: sample events instead of the user's calendars. */
  sampleCalendar?: CalendarState;
}

type A = Settings["appearance"];

export const THEME_TILES: Array<{ value: Theme; label: string; bg: string; fg: string }> = [
  { value: "dark", label: msg("Dark"), bg: "#1c1c1e", fg: "#f2f2f7" },
  { value: "midnight", label: msg("Midnight"), bg: "#11182a", fg: "#eef2ff" },
  { value: "glass", label: msg("Glass"), bg: "rgba(255,255,255,0.28)", fg: "#ffffff" },
  { value: "frost", label: msg("Frost"), bg: "rgba(246,248,252,0.8)", fg: "#1b1f27" },
  { value: "paper", label: msg("Paper"), bg: "#fbf8f1", fg: "#2c2c2a" },
  { value: "solid", label: msg("Solid color"), bg: "conic-gradient(#e66, #eb5, #6c6, #5be, #a7e, #e66)", fg: "#ffffff" },
  { value: "minimal", label: msg("Minimal"), bg: "transparent", fg: "#ffffff" },
  { value: "system", label: msg("Match Windows"), bg: "linear-gradient(135deg, #1c1c1e 50%, #fbf8f1 50%)", fg: "#ffffff" },
];

/** The Glass theme's styles (GLASS_STYLES): names and hints, shown through t(). */
const GLASS_NAMES: Record<GlassStyle, string> = {
  classic: msg("Classic"),
  svg: msg("SVG liquid glass"),
  shader: msg("Shader liquid glass"),
  clear: msg("Clear shader glass"),
};
const GLASS_HINTS: Record<GlassStyle, string> = {
  classic: msg("A flat see-through tint, the way Glass has always looked."),
  svg: msg("Bends and frosts your wallpaper at the edges, with a color fringe. Over a live wallpaper app it looks classic."),
  shader: msg("A thick curved rim that bends and frosts your wallpaper, with a highlight and glint. Over a live wallpaper app it turns into clear glass."),
  clear: msg("Only the curved rim and its light, with your wallpaper showing straight through. Works over any wallpaper, live ones too."),
};

export const ACCENTS = ["#7d9ef0", "#5a9fd8", "#4fc1c9", "#5cc6a0", "#efb44f", "#f0997b", "#ed93b1", "#afa9ec"] as const;
const TINTS = ["#ff6fa8", "#e5484d", "#ff9640", "#ffd54f", "#3fbf7f", "#3a8be0", "#8e6cf0", "#000000"] as const;
const BACKGROUNDS = ["#1c1c1e", "#2b2d42", "#1f3b2d", "#3b1f2b", "#f4efe6", "#e8f0fb", "#fdf2f6", "#ffffff"] as const;
const TEXT_COLORS = ["#ffffff", "#f2f2f7", "#1b1f27", "#2c2c2a"] as const;

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function AppearancePage({ settings, update, sampleCalendar }: Props) {
  const a = settings.appearance;
  const set = <K extends keyof A>(key: K, value: A[K]) => void update((s) => ({ ...s, appearance: { ...s.appearance, [key]: value } }));
  const custom = activeCustomTheme(settings, a);
  const baseTheme = custom?.base ?? a.theme;
  const [themeError, setThemeError] = useState<string | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);
  // Right-click on one of your themes: rename it on its tile, or confirm deleting it.
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [themeNote, setThemeNote] = useState<string | null>(null);
  const deletingTheme = settings.customThemes.find((x) => x.id === deleting);
  const renameTheme = (id: string, name: string) => {
    const next = name.trim().slice(0, 40);
    if (next) void update((s) => ({ ...s, customThemes: s.customThemes.map((x) => (x.id === id ? { ...x, name: next } : x)) }));
    setRenaming(null);
  };
  const setGeneral = <K extends keyof Settings["general"]>(key: K, value: Settings["general"][K]) =>
    void update((s) => ({ ...s, general: { ...s.general, [key]: value } }));

  return (
    <div className="page appearance-page">
      <header className="page-header">
        <div>
          <h1>{t("Appearance")}</h1>
          <p className="subtle">{t("Changes apply to every widget right away.")}</p>
        </div>
        <button
          className="btn"
          onClick={() => void update((s) => ({ ...s, appearance: defaultSettings().appearance }))}
        >
          {t("Reset to defaults")}
        </button>
      </header>

      <LivePreview settings={settings} sample={sampleCalendar} />

      {/* Scrolls under the preview, fading out at the top instead of a hard edge. */}
      <div className="appearance-scroll">
      <Section title={t("Theme")}>
        <div className="theme-tiles" role="radiogroup" aria-label={t("Theme")}>
          {THEME_TILES.map((tile) => (
            <button
              key={tile.value}
              role="radio"
              aria-checked={!custom && a.theme === tile.value}
              className={`theme-tile${!custom && a.theme === tile.value ? " on" : ""}`}
              onClick={() => void update((s) => ({ ...s, appearance: { ...s.appearance, theme: tile.value, customTheme: "" } }))}
              onContextMenu={(e) => addMenuItems(e, [{ label: t("New theme from this"), onSelect: () => void addTheme(settings, update, undefined, tile.value).then(setThemeError) }])}
            >
              <span className="tile-wrap">
                <span className="tile-swatch" style={{ background: tile.bg, color: tile.fg }}>
                  Aa
                </span>
              </span>
              <span>{t(tile.label)}</span>
            </button>
          ))}
          {/* Your themes, then making or importing one. */}
          {settings.customThemes.map((ct) => {
            const base = THEME_TILES.find((x) => x.value === ct.base) ?? THEME_TILES[0];
            // A copy of a ready-made theme keeps its tile while its CSS is unchanged.
            const preset = THEME_PRESETS.find((p) => p.theme.css === ct.css);
            const swatch = (
              <span className="tile-wrap">
                <span
                  className="tile-swatch"
                  style={preset ? { background: preset.swatch, color: preset.ink } : { background: ct.background || base.bg, color: ct.text || base.fg, boxShadow: ct.accent ? `inset 0 -4px 0 ${ct.accent}` : undefined }}
                >
                  Aa
                </span>
                {isAnimated(ct.css) && <span className="tile-tag">{t("Animated")}</span>}
              </span>
            );
            if (renaming === ct.id)
              return (
                <div key={ct.id} className={`theme-tile renaming${custom?.id === ct.id ? " on" : ""}`}>
                  {swatch}
                  <input
                    className="tile-rename"
                    autoFocus
                    defaultValue={ct.name}
                    maxLength={40}
                    aria-label={t("Theme name")}
                    onFocus={(e) => e.target.select()}
                    onBlur={(e) => renameTheme(ct.id, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") {
                        e.currentTarget.value = ct.name;
                        e.currentTarget.blur();
                      }
                    }}
                  />
                </div>
              );
            return (
              <button
                key={ct.id}
                role="radio"
                aria-checked={custom?.id === ct.id}
                className={`theme-tile${custom?.id === ct.id ? " on" : ""}`}
                onClick={() => set("customTheme", ct.id)}
                onContextMenu={(e) =>
                  addMenuItems(e, [
                    { label: t("Rename"), onSelect: () => setRenaming(ct.id) },
                    { label: t("Duplicate"), onSelect: () => void addTheme(settings, update, ct).then(setThemeError) },
                    { label: t("Export…"), onSelect: () => void exportTheme(ct).then(setThemeNote) },
                    "separator",
                    { label: t("Delete"), danger: true, onSelect: () => setDeleting(ct.id) },
                  ])
                }
              >
                {swatch}
                <span className="tile-name">{ct.name}</span>
              </button>
            );
          })}
          <button className="theme-tile add-tile" onClick={() => void addTheme(settings, update).then(setThemeError)}>
            <span className="tile-wrap">
              <span className="tile-swatch add-swatch" aria-hidden="true">
                +
              </span>
            </span>
            <span>{t("New theme")}</span>
          </button>
          <button
            className="theme-tile add-tile"
            onClick={() =>
              void importTheme(settings, update)
                .then(setThemeError)
                .catch((e) => setThemeError(typeof e === "string" ? t(e) : t("Something went wrong. Try again.")))
            }
          >
            <span className="tile-wrap">
              <span className="tile-swatch add-swatch" aria-hidden="true">
                ↓
              </span>
            </span>
            <span>{t("Import theme")}</span>
          </button>
        </div>
        {themeError && (
          <div className="set-row">
            <p className="form-error">{themeError}</p>
          </div>
        )}
        {themeNote && !themeError && (
          <div className="set-row">
            <p className="subtle">{themeNote}</p>
          </div>
        )}
        {deletingTheme && (
          <div className="set-row">
            <div className="set-text">
              <div className="set-label">{t("Delete {name}?", { name: deletingTheme.name })}</div>
              <div className="set-hint">{t("Widgets using it go back to the theme underneath.")}</div>
            </div>
            <div className="set-control">
              <button
                className="btn danger"
                onClick={() => {
                  void deleteTheme(update, deletingTheme);
                  setDeleting(null);
                }}
              >
                {t("Delete")}
              </button>
              <button className="btn" onClick={() => setDeleting(null)}>
                {t("Cancel")}
              </button>
            </div>
          </div>
        )}
        {/* Ready-made themes fold away, so the page stays short. */}
        <button className="preset-toggle" aria-expanded={presetsOpen} onClick={() => setPresetsOpen(!presetsOpen)}>
          <ChevronIcon open={presetsOpen} />
          <span className="set-text">
            <span className="set-label">{t("More themes")}</span>
            <span className="set-hint">{t("Picking one adds a copy to your themes, so you can change anything about it")}</span>
          </span>
          <span className="preset-peek" aria-hidden="true">
            {THEME_PRESETS.filter((p) => ["strawberry-milk", "cloud-nine", "lavender-dream", "mint-choco", "starry-night"].includes(p.key)).map((p) => (
              <span key={p.key} style={{ background: p.swatch }} />
            ))}
          </span>
        </button>
        <div className={`fold${presetsOpen ? " open" : ""}`} aria-hidden={!presetsOpen}>
        <div className="theme-tiles preset-tiles">
          {THEME_PRESETS.map((p) => (
            <button key={p.key} className="theme-tile" onClick={() => void addPreset(settings, update, p).then(setThemeError)}>
              <span className="tile-wrap">
                <span className="tile-swatch" style={{ background: p.swatch, color: p.ink }}>
                  Aa
                </span>
                {isAnimated(p.theme.css) && <span className="tile-tag">{t("Animated")}</span>}
              </span>
              <span className="tile-name">{t(p.name)}</span>
            </button>
          ))}
        </div>
        </div>
        {baseTheme === "glass" && (
          <Row label={t("Glass style")} hint={t(GLASS_HINTS[a.glassStyle])}>
            <Select
              label={t("Glass style")}
              value={a.glassStyle}
              minWidth={200}
              onChange={(v) => set("glassStyle", v)}
              options={GLASS_STYLES.map((g) => ({ value: g, label: t(GLASS_NAMES[g]) }))}
            />
          </Row>
        )}
        {baseTheme === "glass" && a.glassStyle !== "classic" && (
          <>
            {a.glassStyle !== "clear" && (
              <Row label={t("Bend")} hint={t("How much the edges curve the wallpaper behind them")}>
                <Slider label={t("Bend")} value={a.glassBend} min={0} max={100} step={5} onChange={(v) => set("glassBend", v)} format={(v) => (v === 0 ? t("Off") : `${v}%`)} />
              </Row>
            )}
            {a.glassStyle !== "svg" && (
              <Row label={t("Edge thickness")} hint={t("How wide the curved glass rim is")}>
                <Slider label={t("Edge thickness")} value={a.glassEdge} min={0} max={100} step={5} onChange={(v) => set("glassEdge", v)} format={(v) => `${v}%`} />
              </Row>
            )}
            <Row label={t("Frost")} hint={a.glassStyle === "clear" ? t("Makes the glass milkier so text stays easy to read") : t("Blurs the wallpaper so text stays easy to read")}>
              <Slider label={t("Frost")} value={a.glassFrost} min={0} max={100} step={5} onChange={(v) => set("glassFrost", v)} format={(v) => (v === 0 ? t("Off") : `${v}%`)} />
            </Row>
            {a.glassStyle !== "clear" && (
              <Row label={t("Color fringe")} hint={t("A thin rainbow where the edges bend the light")}>
                <Slider label={t("Color fringe")} value={a.glassFringe} min={0} max={100} step={5} onChange={(v) => set("glassFringe", v)} format={(v) => (v === 0 ? t("Off") : `${v}%`)} />
              </Row>
            )}
            <Row label={t("Shine")} hint={t("The light along the rim")}>
              <Slider label={t("Shine")} value={a.glassShine} min={0} max={100} step={5} onChange={(v) => set("glassShine", v)} format={(v) => (v === 0 ? t("Off") : `${v}%`)} />
            </Row>
            {a.glassStyle !== "clear" && (
              <Row
                label={t("Use with a live wallpaper")}
                hint={t("Bends the still picture Windows has as your wallpaper instead of clear glass while a live wallpaper app is running. It may not match what's on screen.")}
              >
                <Toggle label={t("Use with a live wallpaper")} checked={a.glassWithLiveWallpaper} onChange={(v) => set("glassWithLiveWallpaper", v)} />
              </Row>
            )}
          </>
        )}
        {!custom && a.theme === "solid" && (
          <Row label={t("Background color")}>
            <Swatches label={t("Background color")} value={a.background} colors={BACKGROUNDS} onChange={(v) => set("background", v)} />
          </Row>
        )}
        <Row label={t("Color tint")} hint={t("Tints every widget's background, on any theme. A widget can pick its own in its Look panel")}>
          <div className="inline-controls">
            <Segmented
              label={t("Color tint")}
              value={a.tint ? "color" : "none"}
              onChange={(v) => set("tint", v === "none" ? "" : a.tint || "#ff6fa8")}
              options={[
                { value: "none", label: t("None") },
                { value: "color", label: t("Color") },
              ]}
            />
            {a.tint && <Swatches label={t("Color tint")} value={a.tint} colors={TINTS} onChange={(v) => set("tint", v)} />}
          </div>
        </Row>
        {a.tint && (
          <Row label={t("Tint strength")}>
            <Slider label={t("Tint strength")} value={a.tintStrength} min={5} max={100} step={5} onChange={(v) => set("tintStrength", v)} format={(v) => `${v}%`} />
          </Row>
        )}
        <Row label={t("Accent color")} hint={t("Today marker, headings and highlights")}>
          <Swatches label={t("Accent color")} value={a.accent} colors={ACCENTS} onChange={(v) => set("accent", v)} />
        </Row>
        <Row label={t("Background opacity")}>
          <Slider label={t("Background opacity")} value={a.opacity} min={0} max={100} step={5} onChange={(v) => set("opacity", v)} format={(v) => `${v}%`} />
        </Row>
      </Section>
      {custom && <ThemeMaker settings={settings} update={update} theme={custom} />}

      <Section title={t("Shape")}>
        <Row label={t("Corner roundness")}>
          <Slider label={t("Corner roundness")} value={a.radius} min={0} max={40} step={1} onChange={(v) => set("radius", v)} format={(v) => `${v} px`} />
        </Row>
        <Row label={t("Border")}>
          <Segmented
            label={t("Border")}
            value={a.border}
            onChange={(v) => set("border", v)}
            options={[
              { value: "theme", label: t("Theme") },
              { value: "none", label: t("None") },
              { value: "custom", label: t("Custom") },
            ]}
          />
        </Row>
        {a.border === "custom" && (
          <Row label={t("Border color")}>
            <Swatches label={t("Border color")} value={a.borderColor} colors={["#ffffff", "#000000", ...ACCENTS.slice(0, 4)]} onChange={(v) => set("borderColor", v)} />
          </Row>
        )}
        <Row label={t("Shadow")} hint={t("Helps widgets stand out on busy wallpapers")}>
          <Slider label={t("Shadow")} value={a.shadow} min={0} max={100} step={5} onChange={(v) => set("shadow", v)} format={(v) => (v === 0 ? t("Off") : `${v}%`)} />
        </Row>
      </Section>

      <Section title={t("Text")}>
        <Row label={t("Font")}>
          <Select
            label={t("Font")}
            value={a.font}
            minWidth={220}
            onChange={(v) => set("font", v)}
            options={fontOptions()}
          />
        </Row>
        <Row label={t("Text color")}>
          <div className="inline-controls">
            <Segmented
              label={t("Text color")}
              value={a.textColor ? "custom" : "theme"}
              onChange={(v) => set("textColor", v === "theme" ? "" : a.textColor || "#ffffff")}
              options={[
                { value: "theme", label: t("Theme") },
                { value: "custom", label: t("Custom") },
              ]}
            />
            {a.textColor && <Swatches label={t("Text color")} value={a.textColor} colors={TEXT_COLORS} onChange={(v) => set("textColor", v)} />}
          </div>
        </Row>
        <Row label={t("Text size")}>
          <Slider label={t("Text size")} value={a.textScale} min={0.85} max={1.25} step={0.05} onChange={(v) => set("textScale", v)} format={pct} />
        </Row>
        <Row label={t("Big numbers")} hint={t("Clock, date and countdown")}>
          <Segmented
            label={t("Big numbers")}
            value={a.numberWeight}
            onChange={(v) => set("numberWeight", v)}
            options={[
              { value: "light", label: t("Light") },
              { value: "regular", label: t("Regular") },
              { value: "bold", label: t("Bold") },
            ]}
          />
        </Row>
        <Row label={t("Uppercase headings")}>
          <Toggle label={t("Uppercase headings")} checked={a.uppercaseHeadings} onChange={(v) => set("uppercaseHeadings", v)} />
        </Row>
      </Section>

      <Section title={t("Events")}>
        <Row label={t("Event style")}>
          <Segmented
            label={t("Event style")}
            value={a.eventStyle}
            onChange={(v) => set("eventStyle", v)}
            options={[
              { value: "filled", label: t("Filled") },
              { value: "tint", label: t("Soft") },
              { value: "outline", label: t("Outline") },
              { value: "bar", label: t("Side bar") },
            ]}
          />
        </Row>
        <Row label={t("Days with events")} hint={t("Marks under dates in month views")}>
          <Segmented
            label={t("Days with events")}
            value={a.dotStyle}
            onChange={(v) => set("dotStyle", v)}
            options={[
              { value: "dot", label: t("Dot") },
              { value: "bar", label: t("Bar") },
              { value: "none", label: t("Hidden") },
            ]}
          />
        </Row>
        {a.dotStyle !== "none" && (
          <Row label={t("Mark color")}>
            <Segmented
              label={t("Mark color")}
              value={a.dotColor}
              onChange={(v) => set("dotColor", v)}
              options={[
                { value: "accent", label: t("Accent") },
                { value: "calendar", label: t("Calendar colors") },
              ]}
            />
          </Row>
        )}
      </Section>

      <Section title={t("Calendar")}>
        <Row label={t("Today marker")}>
          <Segmented
            label={t("Today marker")}
            value={a.todayMarker}
            onChange={(v) => set("todayMarker", v)}
            options={[
              { value: "circle", label: t("Circle") },
              { value: "rounded", label: t("Rounded") },
              { value: "square", label: t("Square") },
              { value: "ring", label: t("Ring") },
              { value: "underline", label: t("Underline") },
            ]}
          />
        </Row>
        <Row label={t("Week starts on")}>
          <Segmented
            label={t("Week starts on")}
            value={settings.general.weekStartsOn}
            onChange={(v) => setGeneral("weekStartsOn", v)}
            options={[
              { value: 0, label: t("Sunday") },
              { value: 1, label: t("Monday") },
            ]}
          />
        </Row>
        <Row label={t("Time format")}>
          <Segmented
            label={t("Time format")}
            value={settings.general.timeFormat}
            onChange={(v) => setGeneral("timeFormat", v)}
            options={[
              { value: "12h", label: "12-hour" },
              { value: "24h", label: "24-hour" },
            ]}
          />
        </Row>
        <Row label={t("Week numbers")}>
          <Toggle label={t("Week numbers")} checked={a.weekNumbers} onChange={(v) => set("weekNumbers", v)} />
        </Row>
        <Row label={t("Highlight weekends")}>
          <Toggle label={t("Highlight weekends")} checked={a.highlightWeekends} onChange={(v) => set("highlightWeekends", v)} />
        </Row>
        <Row label={t("Show days from other months")}>
          <Toggle label={t("Show days from other months")} checked={a.showOtherMonths} onChange={(v) => set("showOtherMonths", v)} />
        </Row>
        <Row label={t("Spacing")}>
          <Segmented
            label={t("Spacing")}
            value={a.density}
            onChange={(v) => set("density", v)}
            options={[
              { value: "comfortable", label: t("Comfortable") },
              { value: "compact", label: t("Compact") },
            ]}
          />
        </Row>
      </Section>

      <Section title={t("Size")}>
        <Row label={t("Fit to screen")} hint={t("Keeps widgets the same share of the screen on laptops, 4K, vertical and ultrawide monitors")}>
          <Toggle label={t("Fit to screen")} checked={a.autoScale} onChange={(v) => set("autoScale", v)} />
        </Row>
        <Row label={t("Widget size")}>
          <Slider label={t("Widget size")} value={a.scale} min={0.75} max={1.5} step={0.05} onChange={(v) => set("scale", v)} format={pct} />
        </Row>
      </Section>
      </div>
    </div>
  );
}

/** Two real widgets with the user's calendars, drawn with the current look. */
export function LivePreview({ settings, sample }: { settings: Settings; sample?: CalendarState }) {
  const real = useCalendars(sample ? null : settings);
  const calendar = sample ?? real;
  const a = settings.appearance;
  const look = lookFor(settings, 1);
  const items: Array<[string, "m" | "s"]> = [
    ["month-next", "m"],
    ["clock-next", "s"],
  ];
  // The preview sits on a sample wallpaper; liquid glass needs each widget's spot on it.
  const box = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ width: number; height: number; spots: Array<{ x: number; y: number }> } | null>(null);
  const liquid = look.theme === "glass" && a.glassStyle !== "classic";
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !liquid) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const spots = [...el.querySelectorAll<HTMLElement>(":scope > .widget")].map((w) => ({ x: w.offsetLeft, y: w.offsetTop }));
      setLayout((old) => (old && old.width === r.width && old.height === r.height && JSON.stringify(old.spots) === JSON.stringify(spots) ? old : { width: r.width, height: r.height, spots }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [liquid]);
  return (
    <>
    <ThemeStyle settings={settings} />
    <div className="live-preview" ref={box} aria-label={t("Preview")} style={{ ["--preview-wallpaper" as string]: `url("${SAMPLE_WALLPAPER}")` }}>
      {items.map(([type, size], i) => {
        const def = widgetRegistry[type];
        const px = SIZE_PX[size];
        const spot = liquid ? layout?.spots[i] : undefined;
        return (
          <div key={type} className={`${look.className} preview${spot ? " is-liquid" : ""}`} {...look.data} style={{ ...look.style, position: "relative", width: px.width, height: px.height }}>
            {spot && layout && (
              <SampleGlass rect={{ ...spot, width: px.width, height: px.height }} box={layout} look={{ width: px.width, height: px.height, radius: a.radius, scale: 1, appearance: a }} />
            )}
            {spot && (look.data["data-tint"] || look.data["data-glass-color"]) && <div className="glass-tint" aria-hidden="true" />}
            <div className="widget-body" style={{ width: px.width, height: px.height }}>
              <def.component settings={settings} calendar={calendar} size={size} options={{}} />
            </div>
          </div>
        );
      })}
    </div>
    </>
  );
}
