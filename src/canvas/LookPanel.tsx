import { msg, t } from "../i18n";
import { useState } from "react";
import { activeCustomTheme, EDGE_FRAMES, FONT_STACKS, FRAME_EDGES, FRAMES, MAX_STICKERS, THEMES, type FrameEdge, STICKER_SPOTS, type CustomTheme, type Decor, type FontChoice, type Settings, type Sticker, type StickerSpot } from "../settings/schema";
import { ipc } from "../lib/ipc";
import { Select } from "../ui/Select";
import { ColorButton } from "../ui/ColorPicker";
import { FRAME_LABELS, frameEdges } from "../widgets/decor/frames";
import { pictureUrl } from "../widgets/decor/Decor";
import { stickerStyle } from "../widgets/decor/stickers";
import { StickerPicker } from "./StickerPicker";
import { fontOptions, THEME_NAMES } from "../widgets/look";

interface Props {
  decor: Decor;
  /** Your themes, offered as this widget's own. */
  customThemes: CustomTheme[];
  /** The Appearance look, whose theme widgets use unless they pick their own. */
  appearanceTheme: Settings["appearance"];
  /** The Appearance font, which widgets use unless they pick their own. */
  defaultFont: FontChoice;
  accent: string;
  /** The Appearance tint strength, the starting point for the widget's own. */
  appearanceTint: number;
  /** Extra classes from the frame: " left", " up", " center", " below". */
  placement: string;
  onChange: (decor: Decor) => void;
  onClose: () => void;
}

/** Colors offered for frames; "" is the accent color. */
const TINT_COLORS = ["#ff6fa8", "#e5484d", "#ff9640", "#ffd54f", "#3fbf7f", "#3a8be0", "#8e6cf0", "#000000"];
const FRAME_COLORS = ["", "#f48fb1", "#e57399", "#ce93d8", "#9fa8da", "#90caf9", "#80cbc4", "#ffab91", "#c8a27a", "#ffffff"];

const EDGE_LABELS: Record<FrameEdge, string> = { top: msg("Top"), bottom: msg("Bottom"), left: msg("Left"), right: msg("Right") };

const SPOT_LABELS: Record<StickerSpot, string> = {
  "top-left": msg("Top left"),
  top: msg("Top"),
  "top-right": msg("Top right"),
  left: msg("Left"),
  right: msg("Right"),
  "bottom-left": msg("Bottom left"),
  bottom: msg("Bottom"),
  "bottom-right": msg("Bottom right"),
};

/** Edit mode: a widget's own look. Font, frame, picture and stickers. */
export function LookPanel({ decor, customThemes, appearanceTheme, defaultFont, accent, appearanceTint, placement, onChange, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const set = (patch: Partial<Decor>) => onChange({ ...decor, ...patch });

  const choosePicture = () => {
    setError(null);
    void ipc
      .pickWidgetPicture()
      .then((name) => name && set({ image: name }))
      .catch((e) => setError(typeof e === "string" ? t(e) : t("That picture couldn't be used.")));
  };

  const addSticker = (kind: string) => {
    if (decor.stickers.length >= MAX_STICKERS) return;
    const used = new Set(decor.stickers.map((s) => s.spot));
    const spot = (["top-right", "top-left", "bottom-right", "bottom-left", "top", "bottom", "left", "right"] as StickerSpot[]).find((s) => !used.has(s)) ?? "top-right";
    set({ stickers: [...decor.stickers, { kind, spot, size: 2, rotate: 0 }] });
    setPicking(false);
  };
  const changeSticker = (i: number, patch: Partial<Sticker>) => set({ stickers: decor.stickers.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  const appearanceName = activeCustomTheme({ customThemes }, appearanceTheme)?.name ?? t(THEME_NAMES[appearanceTheme.theme]);

  return (
    <div className={`options-panel look-panel${placement}`} role="dialog" aria-label={t("Widget look")}>
      <div className="op-field">
        <span>{t("Theme")}</span>
        <Select
          tone="canvas"
          label={t("Theme")}
          value={decor.theme}
          onChange={(v) => set({ theme: v })}
          options={[
            { value: "", label: t("Same as Appearance ({theme})", { theme: appearanceName }) },
            ...THEMES.map((th) => ({ value: th, label: t(THEME_NAMES[th]), group: t("Built in") })),
            ...customThemes.map((c) => ({ value: c.id, label: c.name, group: t("Your themes") })),
          ]}
        />
        <div className="seg small look-card" role="group" aria-label={t("Card")}>
          <button aria-pressed={decor.card} className={decor.card ? "on" : ""} onClick={() => set({ card: true })}>
            {t("Card")}
          </button>
          <button aria-pressed={!decor.card} className={decor.card ? "" : "on"} onClick={() => set({ card: false })}>
            {t("No card")}
          </button>
        </div>
      </div>

      <div className="op-field">
        <span>{t("Font")}</span>
        <Select
          tone="canvas"
          label={t("Font")}
          value={decor.font ?? ""}
          onChange={(v) => set({ font: v ? (v as FontChoice) : null })}
          options={[{ value: "", label: t("Default ({font})", { font: FONT_STACKS[defaultFont].label }) }, ...fontOptions()]}
        />
      </div>

      <div className="op-field">
        <span>{t("Frame")}</span>
        <Select tone="canvas" label={t("Frame")} value={decor.frame} onChange={(v) => set({ frame: v })} options={FRAMES.map((f) => ({ value: f, label: t(FRAME_LABELS[f]) }))} />
        {EDGE_FRAMES.includes(decor.frame) && (
          <div className="seg small look-edges" role="group" aria-label={t("Edges")}>
            {FRAME_EDGES.map((edge) => {
              const on = frameEdges(decor.frame, decor.frameEdges);
              const has = on.includes(edge);
              return (
                <button
                  key={edge}
                  aria-pressed={has}
                  className={has ? "on" : ""}
                  title={has && on.length === 1 ? t("At least one edge stays on") : undefined}
                  onClick={() => {
                    // At least one edge stays on.
                    if (has && on.length === 1) return;
                    const next: FrameEdge[] = has ? on.filter((e) => e !== edge) : [...on, edge];
                    set({ frameEdges: FRAME_EDGES.filter((e) => next.includes(e)) });
                  }}
                >
                  {t(EDGE_LABELS[edge])}
                </button>
              );
            })}
            <button className={frameEdges(decor.frame, decor.frameEdges).length === 4 ? "on" : ""} onClick={() => set({ frameEdges: [...FRAME_EDGES] })}>
              {t("All")}
            </button>
          </div>
        )}
        {decor.frame !== "none" && (
          <div className="look-swatches" role="radiogroup" aria-label={t("Frame color")}>
            {FRAME_COLORS.map((c) => (
              <button
                key={c || "accent"}
                role="radio"
                aria-checked={decor.frameColor === c}
                className={`look-swatch${decor.frameColor === c ? " on" : ""}`}
                style={{ background: c || accent }}
                title={c ? c : t("Accent color")}
                onClick={() => set({ frameColor: c })}
              >
                {!c && <span>A</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="op-field">
        <span>{t("Background color")}</span>
        <Select
          tone="canvas"
          label={t("Background color")}
          value={decor.tint === "" ? "" : decor.tint === "none" ? "none" : "color"}
          onChange={(v) => set({ tint: v === "color" ? (decor.tint && decor.tint !== "none" ? decor.tint : "#ff6fa8") : v })}
          options={[
            { value: "", label: t("Same as all widgets") },
            { value: "none", label: t("No tint") },
            { value: "color", label: t("Its own color") },
          ]}
        />
        {decor.tint !== "" && decor.tint !== "none" && (
          <>
            <div className="look-swatches" role="radiogroup" aria-label={t("Background color")}>
              {TINT_COLORS.map((c) => (
                <button key={c} role="radio" aria-checked={decor.tint === c} className={`look-swatch${decor.tint === c ? " on" : ""}`} style={{ background: c }} title={c} onClick={() => set({ tint: c })} />
              ))}
              <ColorButton tone="canvas" className={`look-swatch custom${TINT_COLORS.includes(decor.tint) ? "" : " on"}`} value={decor.tint} label={t("Custom color")} onChange={(v) => set({ tint: v })} />
            </div>
            <Range label={t("Tint strength")} value={decor.tintStrength ?? appearanceTint} min={5} max={100} step={5} unit="%" onChange={(v) => set({ tintStrength: v })} />
          </>
        )}
      </div>

      <div className="op-field">
        <span>{t("Picture")}</span>
        {decor.image ? (
          <>
            <div className="look-picture" style={{ backgroundImage: `url("${pictureUrl(decor.image)}")` }} />
            <div className="look-row">
              <button className="btn-tool" onClick={choosePicture}>
                {t("Change")}
              </button>
              <button className="btn-tool" onClick={() => set({ image: null })}>
                {t("Remove")}
              </button>
            </div>
            <div className="look-row">
              <div className="seg small" role="radiogroup" aria-label={t("Picture fit")}>
                {(["fill", "fit"] as const).map((f) => (
                  <button key={f} role="radio" aria-checked={decor.imageFit === f} className={decor.imageFit === f ? "on" : ""} onClick={() => set({ imageFit: f })}>
                    {f === "fill" ? t("Fill") : t("Fit")}
                  </button>
                ))}
              </div>
              <button className="btn-tool" title={t("Back to the middle, at its normal size")} onClick={() => set({ imageX: 50, imageY: 50, imageZoom: 100 })}>
                {t("Reset")}
              </button>
            </div>
            <Range label={t("Size")} value={decor.imageZoom} min={100} max={400} step={5} unit="%" onChange={(v) => set({ imageZoom: v })} />
            <Range label={t("Left and right")} value={decor.imageX} min={0} max={100} step={1} unit="%" onChange={(v) => set({ imageX: v })} />
            <Range label={t("Up and down")} value={decor.imageY} min={0} max={100} step={1} unit="%" onChange={(v) => set({ imageY: v })} />
            <Range label={t("Opacity")} value={decor.imageOpacity} min={5} max={100} step={5} unit="%" onChange={(v) => set({ imageOpacity: v })} />
          </>
        ) : (
          <button className="btn-tool" onClick={choosePicture}>
            {t("Choose a picture")}
          </button>
        )}
        {error && <p className="look-error">{error}</p>}
      </div>

      <div className="op-field">
        <span>{t("Stickers")}</span>
        {decor.stickers.map((st, i) => (
          <div key={i} className="look-sticker-item">
          <div className="look-sticker-row">
            <span className="look-sticker" style={{ ...stickerStyle(st.kind, 28), transform: st.rotate ? `rotate(${st.rotate}deg)` : undefined }} aria-label={t("Sticker")} />
            <Select tone="canvas" label={t("Sticker spot")} value={st.spot} onChange={(v) => changeSticker(i, { spot: v })} options={STICKER_SPOTS.map((s) => ({ value: s, label: t(SPOT_LABELS[s]) }))} />
            <div className="seg small" role="radiogroup" aria-label={t("Sticker size")}>
              {[1, 2, 3].map((n) => (
                <button key={n} role="radio" aria-checked={st.size === n} className={st.size === n ? "on" : ""} onClick={() => changeSticker(i, { size: n })}>
                  {["S", "M", "L"][n - 1]}
                </button>
              ))}
            </div>
            <button className="bar-btn" title={t("Remove sticker")} onClick={() => set({ stickers: decor.stickers.filter((_, j) => j !== i) })}>
              ×
            </button>
          </div>
          <Range label={t("Turn")} value={st.rotate} min={-180} max={180} step={5} unit="°" onChange={(v) => changeSticker(i, { rotate: v })} />
          </div>
        ))}
        {decor.stickers.length < MAX_STICKERS &&
          (picking ? (
            <StickerPicker onPick={addSticker} />
          ) : (
            <button className="btn-tool" onClick={() => setPicking(true)}>
              {t("Add a sticker")}
            </button>
          ))}
      </div>

      <button className="btn-primary small" onClick={onClose}>
        {t("Done")}
      </button>
    </div>
  );
}

/** A labelled slider showing its value. */
export function Range({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  hideLabel = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
  /** The label is already shown above it: just the value. */
  hideLabel?: boolean;
}) {
  return (
    <label className="look-slider">
      <span>
        {!hideLabel && `${label} `}
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
    </label>
  );
}
