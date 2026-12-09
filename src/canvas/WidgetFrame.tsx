import { msg, t } from "../i18n";
import { useContext, useState, type CSSProperties, type PointerEvent } from "react";
import { BackdropContext } from "../widgets/glass/Backdrop";
import { LiquidGlass } from "../widgets/glass/LiquidGlass";
import { GlassCanvas } from "../widgets/glass/GlassCanvas";
import { glassShaderAvailable } from "../widgets/glass/glassGL";
import { glassRender } from "../widgets/glass/compose";
import type { CalendarState } from "../calendar/useCalendars";
import { decorOf, FONT_STACKS, SIZE_LABEL, SIZE_PX, sizeShort, type Decor, type Settings, type WidgetInstance, type WidgetSize } from "../settings/schema";
import { DecorBack, DecorFront, decorReachesOut } from "../widgets/decor/Decor";
import { lookFor } from "../widgets/look";
import { widgetRegistry, type WidgetOptions } from "../widgets/registry";
import { HandIcon, LockIcon, SlidersIcon, SparkleIcon, TrashIcon, UnlockIcon } from "./icons";
import { LookPanel } from "./LookPanel";
import { ANCHORS, type Anchor, type Rect } from "./layout";
import { Boundary } from "./Boundary";
import { ComboBuilder } from "./ComboBuilder";
import { WidgetOptionsPanel } from "./WidgetOptionsPanel";
import { addMenuItems } from "../ui/ContextMenu";

interface Props {
  widget: WidgetInstance;
  rect: Rect;
  settings: Settings;
  calendar: CalendarState;
  /** Final on-screen scale (auto-fit × user size). */
  scale: number;
  editMode: boolean;
  locked: boolean;
  dragging: boolean;
  selected: boolean;
  onPointerDown: (e: PointerEvent) => void;
  onResize: (size: WidgetSize) => void;
  onToggleLock: () => void;
  onToggleInteractive: () => void;
  onOptions: (options: WidgetOptions) => void;
  /** Its own look: font, frame, picture, stickers. */
  onDecor: (decor: Decor) => void;
  /** Combos change size when their layout or slot count changes. */
  onCombo: (options: WidgetOptions, size: WidgetSize) => void;
  onRemove: () => void;
  /** Position buttons: move to one of nine spots on the screen. */
  onPosition: (anchor: Anchor) => void;
  /** Right-click selects the widget before its menu opens. */
  onSelect: () => void;
  onDuplicate: () => void;
}

const ANCHOR_LABEL: Record<Anchor, string> = {
  "top-left": msg("Top left"),
  top: msg("Top center"),
  "top-right": msg("Top right"),
  left: msg("Middle left"),
  center: msg("Center"),
  right: msg("Middle right"),
  "bottom-left": msg("Bottom left"),
  bottom: msg("Bottom center"),
  "bottom-right": msg("Bottom right"),
};

function PositionIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <rect x="1.5" y="1.5" width="13" height="13" rx="2" />
      <rect x="5" y="5" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
    </svg>
  );
}


/** Positions, themes and scales one widget, and shows its edit-mode controls. */
export function WidgetFrame(p: Props) {
  const { widget, rect, settings, calendar, scale, editMode, locked, dragging, selected } = p;
  const def = widgetRegistry[widget.type];
  const a = settings.appearance;
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [positionOpen, setPositionOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  // Frameless widgets (pets, stickers) have no look of their own.
  const decor = def?.bare ? null : decorOf(widget);
  const base = widget.size === "row" ? { width: rect.width / scale, height: SIZE_PX.row.height } : SIZE_PX[widget.size];
  const isCombo = widget.type === "combo";
  const hasOptions = isCombo || Boolean(def?.options);

  const look = lookFor(settings, scale, decor ?? undefined);
  // Liquid glass bends the wallpaper behind the widget (when there's a picture of it to
  // bend: not with a live wallpaper) and the widget's own picture, if it has one.
  const backdrop = useContext(BackdropContext);
  // Glass styles (compose.ts glassRender): what's drawn behind the content and how the photo is shown.
  const glassStyle = look.theme === "glass" && !def?.bare && decor?.card !== false ? a.glassStyle : "classic";
  const glass = glassStyle !== "classic" ? { width: rect.width, height: rect.height, radius: a.radius * scale, scale, appearance: a } : undefined;
  const glassDraw = glassRender(glassStyle, glass ? glassShaderAvailable() : false, backdrop !== null, Boolean(decor?.image));
  const liquid = glassDraw.wallpaper !== "none" || glassDraw.picture !== "plain";
  const style = { ...look.style, left: rect.x, top: rect.y, width: rect.width, height: rect.height } as CSSProperties & Record<string, string | number>;
  if (decor?.font) {
    style["--font"] = FONT_STACKS[decor.font].body;
    style["--font-display"] = FONT_STACKS[decor.font].display;
  }

  const classes = [
    look.className,
    editMode && "is-editing",
    editMode && locked && "is-locked",
    dragging && "is-dragging",
    selected && "is-selected",
    def?.bare && "bare",
    widget.size === "row" && "is-row",
    decor?.image && "has-picture",
    decor && decorReachesOut(decor) && "has-decor",
    liquid && "is-liquid",
  ]
    .filter(Boolean)
    .join(" ");

  const stop = (e: React.PointerEvent) => e.stopPropagation();
  const showBar = editMode && selected && !dragging;
  const barBelow = rect.y < 56;
  // Open option panels on the side with room (panels are ~340 px wide, up to ~460 px tall).
  const panelSide = rect.x + rect.width + 352 > window.innerWidth && rect.x > 352 ? "left" : "right";
  const panelDir = rect.y + 470 > window.innerHeight ? "up" : "down";
  // A row is as wide as the screen: its panels open in the middle, by the bar.
  const panelClass =
    widget.size === "row" ? ` center${barBelow ? " below" : ""}` : `${panelSide === "left" ? " left" : ""}${panelDir === "up" ? " up" : ""}`;

  // Edit mode only: right-click a widget for the edit bar's actions.
  const onContextMenu = (e: React.MouseEvent) => {
    if (!editMode || (e.target as Element).closest(".widget-bar, .position-picker, .options-panel")) return;
    p.onSelect();
    const open = (which: "options" | "look") => {
      setOptionsOpen(which === "options");
      setLookOpen(which === "look");
      setPositionOpen(false);
    };
    addMenuItems(e, [
      ...(hasOptions ? [{ label: isCombo ? t("Edit combo") : t("Options"), onSelect: () => open("options") }] : []),
      ...(decor ? [{ label: t("Look"), onSelect: () => open("look") }] : []),
      "separator",
      { label: t("Interactive"), checked: widget.interactive, onSelect: p.onToggleInteractive },
      { label: t("Locked"), checked: widget.locked, onSelect: p.onToggleLock },
      { label: t("Duplicate"), onSelect: p.onDuplicate },
      "separator",
      { label: t("Remove"), danger: true, onSelect: p.onRemove },
    ]);
  };

  return (
    <div className={classes} style={style} {...look.data} data-widget-id={widget.id} onPointerDown={p.onPointerDown} onContextMenu={onContextMenu}>
      {glass && glassDraw.wallpaper === "shader" && <GlassCanvas rect={rect} look={glass} picture={glassDraw.picture === "shader" && decor ? decor : undefined} />}
      {glass && glassDraw.wallpaper === "svg" && <LiquidGlass rect={rect} look={glass} rim={glassDraw.picture !== "svg"} />}
      {liquid && (look.data["data-tint"] || look.data["data-glass-color"]) && <div className="glass-tint" aria-hidden="true" />}
      {decor && glassDraw.picture !== "shader" && <DecorBack decor={decor} glass={glassDraw.picture === "svg" ? glass : undefined} />}
      {glass && glassDraw.wallpaper === "clear" && <GlassCanvas rect={rect} look={glass} clear />}
      {/* Content is laid out at base size and scaled, so every scale looks identical. */}
      <div
        className="widget-body"
        style={{ width: base.width, height: base.height, transform: `scale(${scale})`, transformOrigin: "0 0" }}
      >
        {def ? (
          <Boundary resetKey={`${widget.size}|${JSON.stringify(widget.options)}`} fallback={<div className="muted">{t("This widget hit a problem. Try other options, or remove it.")}</div>}>
            <def.component settings={settings} calendar={calendar} size={widget.size} options={widget.options} />
          </Boundary>
        ) : (
          <div className="muted">{t("This widget isn't available in this version.")}</div>
        )}
      </div>
      {decor && <DecorFront decor={decor} width={rect.width} height={rect.height} scale={scale} accent={a.accent} radius={a.radius * scale} />}

      {editMode && widget.interactive && !selected && (
        <div className="widget-badge" title={t("Interactive")}>
          <HandIcon />
        </div>
      )}

      {editMode && locked && !selected && (
        <div className="widget-lock" title={t("Locked")}>
          <LockIcon />
        </div>
      )}

      {showBar && (
        <div className={`widget-bar${barBelow ? " below" : ""}`} onPointerDown={stop}>
          {def && def.sizes.length > 1 && !isCombo && (
            <div className="seg" role="radiogroup" aria-label={t("Size")}>
              {def.sizes.map((s) => (
                <button
                  key={s}
                  role="radio"
                  aria-checked={widget.size === s}
                  className={widget.size === s ? "on" : ""}
                  title={t(SIZE_LABEL[s])}
                  onClick={() => p.onResize(s)}
                >
                  {sizeShort(s)}
                </button>
              ))}
            </div>
          )}
          {hasOptions && (
            <button
              className={`bar-btn${optionsOpen ? " on" : ""}${isCombo ? " wide" : ""}`}
              title={isCombo ? t("Edit combo") : t("Options")}
              onClick={() => {
                setOptionsOpen(!optionsOpen);
                setLookOpen(false);
              }}
            >
              {isCombo && <span>{t("Edit combo")}</span>}
              <SlidersIcon />
            </button>
          )}
          {decor && (
            <button
              className={`bar-btn${lookOpen ? " on" : ""}`}
              title={t("Look: font, frame, picture and stickers")}
              aria-expanded={lookOpen}
              onClick={() => {
                setLookOpen(!lookOpen);
                setOptionsOpen(false);
                setPositionOpen(false);
              }}
            >
              <SparkleIcon />
            </button>
          )}
          <button
            className={`bar-btn${widget.interactive ? " on" : ""}`}
            title={widget.interactive ? t("Interactive: can be clicked (sits just above the icons)") : t("Make interactive (clickable)")}
            aria-pressed={widget.interactive}
            onClick={p.onToggleInteractive}
          >
            <HandIcon />
          </button>
          {!locked && (
            <button
              className={`bar-btn${positionOpen ? " on" : ""}`}
              title={t("Position on screen")}
              aria-expanded={positionOpen}
              onClick={() => {
                setPositionOpen(!positionOpen);
                setOptionsOpen(false);
                setLookOpen(false);
              }}
            >
              <PositionIcon />
            </button>
          )}
          <button className="bar-btn" title={widget.locked ? t("Unlock") : t("Lock in place")} onClick={p.onToggleLock}>
            {widget.locked ? <LockIcon /> : <UnlockIcon />}
          </button>
          {confirmRemove ? (
            <button className="bar-btn danger wide" onClick={p.onRemove} onBlur={() => setConfirmRemove(false)} autoFocus>
              {t("Remove?")}
            </button>
          ) : (
            <button className="bar-btn" title={t("Remove")} onClick={() => setConfirmRemove(true)}>
              <TrashIcon />
            </button>
          )}
        </div>
      )}

      {showBar && positionOpen && !locked && (
        <div className={`position-picker${barBelow ? " below" : ""}`} onPointerDown={stop} role="group" aria-label={t("Position on screen")}>
          {ANCHORS.map((anchor) => (
            <button key={anchor} className={`pp-cell pp-${anchor}`} title={t(ANCHOR_LABEL[anchor])} aria-label={t(ANCHOR_LABEL[anchor])} onClick={() => p.onPosition(anchor)}>
              <span />
            </button>
          ))}
        </div>
      )}

      {showBar && lookOpen && decor && (
        <div onPointerDown={stop}>
          <LookPanel decor={decor} customThemes={settings.customThemes} appearanceTheme={settings.appearance} defaultFont={a.font} accent={a.accent} appearanceTint={a.tintStrength} placement={panelClass} onChange={p.onDecor} onClose={() => setLookOpen(false)} />
        </div>
      )}

      {showBar && optionsOpen && isCombo && (
        <div onPointerDown={stop}>
          <ComboBuilder values={widget.options} placement={panelClass} onChange={p.onCombo} onClose={() => setOptionsOpen(false)} />
        </div>
      )}

      {showBar && optionsOpen && !isCombo && def?.options && (
        <div onPointerDown={stop}>
          <WidgetOptionsPanel
            fields={def.options}
            values={widget.options}
            calendars={settings.calendars}
            placement={panelClass}
            onChange={p.onOptions}
            onClose={() => setOptionsOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
