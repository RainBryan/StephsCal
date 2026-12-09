import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useCalendars } from "../calendar/useCalendars";
import { ipc, on, windowLabel, type CanvasInfo, type PlacementStatus, type PxRect, type WallpaperInfo } from "../lib/ipc";
import { activePins, effectiveScale, isAutoPlaced, DEFAULT_DECOR, MAX_MY_STICKERS, MAX_MY_VERSES, MAX_PINNED_EVENTS, migrate, myVerseOf, widgetPx, type PinnedEvent, type Settings, type WidgetInstance, type WidgetSize } from "../settings/schema";
import { setCanvasOrigin } from "../lib/canvasOrigin";
import { setPause, useAnimationLevel, type Pause } from "../lib/pause";
import { useNow } from "../lib/useNow";
import { widgetRegistry, type WidgetOptions } from "../widgets/registry";
import { EditToolbar } from "./EditToolbar";
import { anchorPosition, clampToBounds, dragTo, findFreeSpot, snapToGuides, type Anchor, type Guide, type Rect } from "./layout";
import { Wallpaper } from "./Wallpaper";
import { WidgetFrame } from "./WidgetFrame";
import { WidgetGallery } from "./WidgetGallery";
import { EventPopover, PinnedEventCard } from "./EventPopover";
import { InteractionProvider } from "../widgets/interaction";
import { myKind, myName } from "../widgets/decor/stickers";
import { StickerLibraryProvider, type StickerLibrary } from "./StickerPicker";
import { newVerseId, VerseLibraryProvider, type VerseLibrary } from "../widgets/verse/library";
import { NOTICE_MARGIN } from "../widgets/pets/behavior";
import { canvasOrigin } from "../lib/canvasOrigin";
import { setLanguage, t } from "../i18n";
import { ContextMenuProvider, type MenuItem } from "../ui/ContextMenu";
import { useAppTheme } from "../settings-window/theme";
import { BackdropContext, useBackdrop } from "../widgets/glass/Backdrop";
import { ThemeStyle } from "../widgets/ThemeStyle";

const NO_RECT = { x: 0, y: 0, width: 0, height: 0 };

/** Room above pets in a shrunk front canvas for hearts and name tags (base px). */
const PET_HEADROOM = 64;
import type { CalendarEvent } from "../calendar/ics";


/** One per monitor. Draws this monitor's widgets (and the wallpaper copy in opaque mode). */
export function Canvas() {
  const label = windowLabel();
  const [info, setInfo] = useState<CanvasInfo | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [paused, setPaused] = useState<Pause | null>(null);
  const [placement, setPlacement] = useState<PlacementStatus | null>(null);
  const [wallpaper, setWallpaper] = useState<WallpaperInfo | null>(null);
  const [drag, setDrag] = useState<{ id: string; rect: Rect } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  // The editor, popovers and pinned cards follow the app theme and language.
  useAppTheme(settings?.general.appTheme, false);
  setLanguage(settings?.general.language);
  // Arrow keys nudge the selected widget; the handler is set after the early return below.
  const nudgeKey = useRef<(e: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => nudgeKey.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [popover, setPopover] = useState<{ event: CalendarEvent; anchor: DOMRect } | null>(null);
  const calendar = useCalendars(settings);
  const now = useNow(60_000);
  const latest = useRef<Settings | null>(null);
  latest.current = settings;

  // --- Load state and subscribe to changes from Rust -----------------------
  useEffect(() => {
    let disposed = false;
    const unlisten: Array<() => void> = [];
    const refreshInfo = () =>
      ipc.canvasInfo().then((i) => {
        if (disposed) return;
        setInfo(i);
        setEditMode(i.editMode);
        setPlacement(i.placement);
        setWallpaper(i.wallpaper);
        return i;
      });

    (async () => {
      const [i, raw] = await Promise.all([refreshInfo(), ipc.loadSettings()]);
      if (disposed) return;
      let s = migrate(raw);
      if (raw == null) s = placeDefaultWidgets(s);
      setSettings(s);
      // First run (or an older schema): the primary canvas writes the current document.
      if (i?.primary && JSON.stringify(raw) !== JSON.stringify(s)) await ipc.saveSettings(s);
    })().catch((e) => console.error("canvas init failed", e));

    const subs = [
      on<unknown>("settings-changed", (v) => setSettings(migrate(v))),
      on<boolean>("edit-mode", (on) => {
        setEditMode(on);
        if (!on) {
          setSelected(null);
          setGalleryOpen(false);
        }
      }),
      on<PlacementStatus>("placement-changed", setPlacement),
      on<WallpaperInfo>("wallpaper-changed", setWallpaper),
      on<Pause>("pause", setPaused),
      on<null>("monitors-changed", () => void refreshInfo()),
    ];
    subs.forEach((p) => p.then((u) => (disposed ? u() : unlisten.push(u))));
    return () => {
      disposed = true;
      unlisten.forEach((u) => u());
    };
  }, []);

  // Paused by the pause rules (full screen, covered, away, battery saver); never while editing.
  useEffect(() => {
    const now = editMode ? null : paused;
    setPause(now);
    // Stickers' twinkle and theme animations (CSS) stop too.
    document.documentElement.dataset.paused = now?.widgets ? "1" : "0";
  }, [editMode, paused]);
  // Themes that move stand still at Light, or on battery saver, and while resting.
  useAnimationLevel(!editMode && paused?.light ? "light" : settings?.general.petAnimation, !editMode && Boolean(paused?.widgets));

  // Esc closes the gallery first, then leaves edit mode.
  useEffect(() => {
    if (!editMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (galleryOpen) setGalleryOpen(false);
      else void ipc.setEditMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editMode, galleryOpen]);

  const save = useCallback((change: (s: Settings) => Settings) => {
    const base = latest.current;
    if (!base) return;
    const next = change(base);
    latest.current = next;
    setSettings(next);
    ipc.saveSettings(next).catch((e) => console.error(e));
  }, []);

  const updateWidget = useCallback(
    (id: string, patch: Partial<WidgetInstance>) =>
      save((s) => ({ ...s, widgets: s.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)) })),
    [save],
  );

  // --- Which widgets live on this monitor ----------------------------------
  const front = info?.layer === "front";
  const widgets: WidgetInstance[] =
    settings && info
      ? settings.widgets.filter(
          (w) =>
            (w.monitorId === info.monitorId ||
              (info.primary && (w.monitorId === null || !info.monitorIds.includes(w.monitorId)))) &&
            // Back canvas: everything while editing, else the non-interactive ones.
            // Front canvas: interactive widgets (it's hidden while editing).
            (front ? w.interactive && !editMode : editMode || !w.interactive),
        )
      : [];
  // Event cards pinned to this monitor (front layer only; hidden while editing).
  const onThisMonitor = (monitorId: string | null) =>
    Boolean(info) && (monitorId === info!.monitorId || (info!.primary && (monitorId === null || !info!.monitorIds.includes(monitorId))));
  const pins: PinnedEvent[] = settings && front && !editMode ? activePins(settings.pinnedEvents, now.getTime()).filter((p) => onThisMonitor(p.monitorId)) : [];

  // Cards go away once their event is over.
  const expired = settings && front ? settings.pinnedEvents.filter((p) => p.end <= now.getTime() && onThisMonitor(p.monitorId)).map((p) => p.key) : [];
  useEffect(() => {
    if (expired.length) save((s) => ({ ...s, pinnedEvents: s.pinnedEvents.filter((p) => !expired.includes(p.key)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired.join("|")]);

  const pinEvent = (event: CalendarEvent, x: number, y: number) => {
    if (!info) return;
    const pin: PinnedEvent = { key: event.key, calendarId: event.calendarId, monitorId: info.monitorId, x: Math.round(x), y: Math.round(y), end: event.end.getTime() };
    save((s) => ({ ...s, pinnedEvents: [...s.pinnedEvents.filter((p) => p.key !== event.key), pin].slice(-MAX_PINNED_EVENTS) }));
    setPopover(null);
  };
  const movePin = (key: string, x: number, y: number) =>
    save((s) => ({ ...s, pinnedEvents: s.pinnedEvents.map((p) => (p.key === key ? { ...p, x, y, monitorId: info?.monitorId ?? p.monitorId } : p)) }));
  const unpin = (key: string) => save((s) => ({ ...s, pinnedEvents: s.pinnedEvents.filter((p) => p.key !== key) }));

  // Auto-fit keeps widgets the same share of the screen on laptops, 4K,
  // vertical and ultrawide monitors; the user's size setting multiplies it.
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  // While a front canvas is shrunk to its pets, the window is smaller than the
  // monitor on purpose: keep laying out for the whole monitor.
  const shrunk = useRef(false);
  useEffect(() => {
    const onResize = () => {
      if (!shrunk.current) setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const scale = settings ? effectiveScale(settings.appearance, viewport) : 1;
  // Widgets always stay fully on screen, even after a resolution change.
  const rectOf = (w: WidgetInstance): Rect => clampToBounds({ x: w.x, y: w.y, ...widgetPx(w, scale, viewport) }, viewport);

  // --- Your own stickers: added from a picture, removed from everywhere -----
  const stickerLibrary: StickerLibrary = {
    mine: settings?.myStickers ?? [],
    add: async () => {
      const name = await ipc.pickWidgetPicture(true);
      if (!name) return null;
      save((s) => ({ ...s, myStickers: [...s.myStickers.filter((n) => n !== name), name].slice(-MAX_MY_STICKERS) }));
      return myKind(name);
    },
    remove: (name) => {
      const gone = (kind: unknown) => typeof kind === "string" && myName(kind) === name;
      const clean = (list: WidgetInstance[]) =>
        list.map((w) => ({
          ...w,
          ...(w.decor ? { decor: { ...w.decor, stickers: w.decor.stickers.filter((st) => !gone(st.kind)) } } : {}),
          ...(gone(w.options.kind) ? { options: { ...w.options, kind: "heart" } } : {}),
        }));
      save((s) => ({
        ...s,
        myStickers: s.myStickers.filter((n) => n !== name),
        widgets: clean(s.widgets),
        profiles: s.profiles.map((p) => ({ ...p, widgets: clean(p.widgets) })),
      }));
      // Once the app has the new settings, its copy of the picture goes too.
      window.setTimeout(() => void ipc.prunePictures().catch(() => undefined), 800);
    },
  };

  // --- Your own verses (Verse widget) --------------------------------------
  const verseLibrary: VerseLibrary = {
    mine: settings?.myVerses ?? [],
    add: (ref, text) => {
      const verse = myVerseOf({ id: newVerseId(), ref, text });
      if (!verse) return "";
      save((s) => ({ ...s, myVerses: [...s.myVerses, verse].slice(0, MAX_MY_VERSES) }));
      return verse.id;
    },
    remove: (id) => save((s) => ({ ...s, myVerses: s.myVerses.filter((v) => v.id !== id) })),
  };

  // --- A front canvas with only pets covers just their area -----------------
  // A full-monitor transparent window costs graphics memory; pets only need
  // their rows (plus a little room above for hearts and name tags). Anything
  // else (calendar widgets with popovers, pinned cards) keeps the whole monitor.
  const region: Rect | null = (() => {
    if (!front || editMode || !settings || !info || popover || widgets.length === 0 || "__STEPHSCAL_PREVIEW__" in window) return null;
    if (pins.length > 0 || !widgets.every((w) => widgetRegistry[w.type]?.bare)) return null;
    const rs = widgets.map(rectOf);
    const left = Math.max(0, Math.floor(Math.min(...rs.map((r) => r.x)) - 8));
    const top = Math.max(0, Math.floor(Math.min(...rs.map((r) => r.y)) - PET_HEADROOM * scale));
    const right = Math.min(viewport.width, Math.ceil(Math.max(...rs.map((r) => r.x + r.width)) + 8));
    const bottom = Math.min(viewport.height, Math.ceil(Math.max(...rs.map((r) => r.y + r.height)) + 8));
    // Not worth it when the pets are spread over most of the screen.
    if ((right - left) * (bottom - top) > 0.7 * viewport.width * viewport.height) return null;
    return { x: left, y: top, width: right - left, height: bottom - top };
  })();
  const regionKey = region ? `${region.x},${region.y},${region.width},${region.height}` : "";
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (!front) return;
    const dpr = window.devicePixelRatio || 1;
    shrunk.current = region !== null;
    const o = region ? { x: region.x, y: region.y } : { x: 0, y: 0 };
    setCanvasOrigin(o.x, o.y);
    setOrigin(o);
    void ipc
      .setFrontRegion(region ? { x: Math.round(region.x * dpr), y: Math.round(region.y * dpr), width: Math.round(region.width * dpr), height: Math.round(region.height * dpr) } : null)
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionKey, front]);

  // --- Report widget areas so floating mode can be click-through elsewhere --
  const layerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    let frame = 0;
    // Each report is a call into the app's main thread: only send what changed.
    let last = "";
    const send = (rects: PxRect[], watch: PxRect[] = []) => {
      const payload = JSON.stringify([rects, watch]);
      if (payload === last) return;
      last = payload;
      void ipc.reportHitRects(rects, watch);
    };
    const report = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!front) return send([]);
        const dpr = window.devicePixelRatio || 1;
        // Relative to the monitor: the window may cover only part of it.
        const o = canvasOrigin();
        const px = (el: Element, margin = 0) => {
          const r = el.getBoundingClientRect();
          return { x: (r.left + o.x - margin) * dpr, y: (r.top + o.y - margin) * dpr, width: (r.width + margin * 2) * dpr, height: (r.height + margin * 2) * dpr };
        };
        const els = Array.from(document.querySelectorAll<HTMLElement>("[data-widget-id]:not(.bare), .bare [data-hit], .event-popover, .widget-bar"));
        // Pets watch the pointer a little way around them (it stays click-through there),
        // or anywhere on the screen while one is following it.
        const whole = { x: 0, y: 0, width: viewport.width * dpr, height: viewport.height * dpr };
        const watch = Array.from(document.querySelectorAll<HTMLElement>("[data-watch]")).map((el) =>
          el.dataset.watch === "screen" ? whole : px(el, NOTICE_MARGIN * scale),
        );
        send(els.map((el) => px(el)), watch);
      });
    };
    report();
    const ro = new ResizeObserver(report);
    layer.querySelectorAll("[data-widget-id]").forEach((el) => ro.observe(el));
    // A pet's animation frames, hearts and yarn don't move anything clickable; only the pet itself walking does.
    const moves = (m: MutationRecord) => {
      const el = m.target instanceof Element ? m.target : m.target.parentElement;
      return !el?.closest(".pet") || (m.type === "attributes" && el.classList.contains("pet-sprite"));
    };
    const mo = new MutationObserver((list) => {
      if (list.some(moves)) report();
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "data-watch"] });
    return () => {
      ro.disconnect();
      mo.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [widgets.map((w) => `${w.id}:${w.x}:${w.y}:${w.size}`).join("|"), scale, front, origin.x, origin.y]);

  // Widgets added from the setup guide arrive without a position: give each a free spot.
  const pendingPlacement = Boolean(info?.primary && info.layer === "back" && settings?.widgets.some(isAutoPlaced));
  useEffect(() => {
    if (!pendingPlacement || !settings) return;
    const placed: Rect[] = settings.widgets.filter((w) => !isAutoPlaced(w) && (w.monitorId === null || w.monitorId === info?.monitorId)).map(rectOf);
    const next = settings.widgets.map((w) => {
      if (!isAutoPlaced(w)) return w;
      const px = widgetPx(w, scale, viewport);
      const spot = findFreeSpot(px, placed, viewport, { step: settings.placement.gridSize });
      placed.push({ ...spot, ...px });
      return { ...w, ...spot };
    });
    save(() => ({ ...settings, widgets: next }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPlacement]);

  // The SVG and shader glass styles bend a copy of this monitor's wallpaper; only made for those.
  const glassOn = Boolean(settings && settings.appearance.theme === "glass" && (settings.appearance.glassStyle === "svg" || settings.appearance.glassStyle === "shader") && settings.widgets.length > 0);
  const backdrop = useBackdrop(wallpaper, label, info?.rect ?? NO_RECT, info?.virtualRect ?? NO_RECT, glassOn, settings?.appearance.glassWithLiveWallpaper);

  if (!settings || !info) return null;

  const showWallpaper = info.drawWallpaper && placement?.effective === "embedded";
  const allLocked = settings.placement.locked;
  const bounds = viewport;

  const startDrag = (w: WidgetInstance, e: React.PointerEvent) => {
    if (!editMode || e.button !== 0) return;
    setSelected(w.id);
    if (allLocked || w.locked) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const start = rectOf(w);
    const opts = { snapToGrid: settings.placement.snapToGrid, gridSize: settings.placement.gridSize, bounds };
    const others = widgets.filter((o) => o.id !== w.id).map(rectOf);
    let last = start;
    let moved = false;

    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 3) return;
      moved = true;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      last = dragTo(start, dx, dy, opts);
      let lines: Guide[] = [];
      // Smart guides win over the grid where they apply; Alt drags freely.
      if (settings.placement.guides && !ev.altKey) {
        const raw = clampToBounds({ ...start, x: start.x + dx, y: start.y + dy }, bounds);
        const g = snapToGuides(raw, others, bounds, { gap: settings.placement.gap });
        last = clampToBounds({ ...last, x: g.x ?? last.x, y: g.y ?? last.y }, bounds);
        lines = g.guides;
      }
      setDrag({ id: w.id, rect: last });
      setGuides(lines);
    };
    const end = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      setDrag(null);
      setGuides([]);
      if (moved && (last.x !== w.x || last.y !== w.y)) {
        updateWidget(w.id, { x: last.x, y: last.y, monitorId: info.monitorId });
      }
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };

  // Position buttons: one of nine spots, `gap` from the screen edges.
  const moveToAnchor = (w: WidgetInstance, anchor: Anchor) => {
    const r = rectOf(w);
    const at = anchorPosition(anchor, { width: r.width, height: r.height }, bounds, settings.placement.gap);
    updateWidget(w.id, { ...at, monitorId: info.monitorId });
  };

  // Arrow keys: 1 px, or the gap with Shift.
  nudgeKey.current = (e: KeyboardEvent) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir || !editMode || !selected || allLocked) return;
    if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]")) return;
    const w = widgets.find((x) => x.id === selected);
    if (!w || w.locked) return;
    e.preventDefault();
    const step = e.shiftKey ? Math.max(1, settings.placement.gap) : 1;
    const r = clampToBounds({ ...rectOf(w), x: rectOf(w).x + dir[0] * step, y: rectOf(w).y + dir[1] * step }, bounds);
    if (r.x !== w.x || r.y !== w.y) updateWidget(w.id, { x: r.x, y: r.y, monitorId: info.monitorId });
  };

  const resize = (w: WidgetInstance, size: WidgetSize) => {
    // Keep the widget on screen after it grows.
    const r = { x: w.x, y: w.y, ...widgetPx({ size }, scale, bounds) };
    const x = Math.max(0, Math.min(r.x, bounds.width - r.width));
    const y = Math.max(0, Math.min(r.y, bounds.height - r.height));
    updateWidget(w.id, { size, x, y });
  };

  const addWidget = (type: string, size: WidgetSize, options: WidgetOptions = {}) => {
    const px = widgetPx({ size }, scale, bounds);
    const spot = findFreeSpot(px, widgets.map(rectOf), bounds, { step: settings.placement.gridSize });
    const id = `w-${type}-${Date.now().toString(36)}`;
    save((s) => ({
      ...s,
      widgets: [
        ...s.widgets,
        {
          id,
          type,
          monitorId: info.monitorId,
          x: spot.x,
          y: spot.y,
          size,
          locked: false,
          interactive: Boolean(widgetRegistry[type]?.interactive),
          options,
          ...(widgetRegistry[type]?.decor ? { decor: { ...DEFAULT_DECOR, ...widgetRegistry[type].decor } } : {}),
        },
      ],
    }));
    setGalleryOpen(false);
    setSelected(id);
  };

  // A copy in the nearest free spot, unlocked, with the same look and options.
  const duplicate = (w: WidgetInstance) => {
    const r = rectOf(w);
    const spot = findFreeSpot({ width: r.width, height: r.height }, widgets.map(rectOf), bounds, { step: settings.placement.gridSize });
    const id = `w-${w.type}-${Date.now().toString(36)}`;
    save((s) => ({ ...s, widgets: [...s.widgets, { ...w, id, monitorId: info.monitorId, x: spot.x, y: spot.y, locked: false }] }));
    setSelected(id);
  };

  // Right-click in edit mode: on a widget its own actions (WidgetFrame), then these;
  // on the empty desktop just these. Panels and the toolbar get none.
  const placementSet = (patch: Partial<Settings["placement"]>) => save((s) => ({ ...s, placement: { ...s.placement, ...patch } }));
  const editMenu = (target: Element): MenuItem[] | null =>
    editMode && (target.closest(".edit-backdrop") || (target.closest("[data-widget-id]") && !target.closest(".widget-bar, .position-picker, .options-panel")))
      ? [
          { label: t("Add widget"), onSelect: () => setGalleryOpen(true) },
          "separator",
          { label: t("Snap to grid"), checked: settings.placement.snapToGrid, onSelect: () => placementSet({ snapToGrid: !settings.placement.snapToGrid }) },
          { label: t("Smart guides"), checked: settings.placement.guides, onSelect: () => placementSet({ guides: !settings.placement.guides }) },
          { label: t("Lock positions"), checked: settings.placement.locked, onSelect: () => placementSet({ locked: !settings.placement.locked }) },
          "separator",
          { label: t("Open Settings"), onSelect: () => void ipc.showSettings() },
          { label: t("Done editing"), onSelect: () => void ipc.setEditMode(false) },
        ]
      : null;

  return (
    <ContextMenuProvider tone="canvas" fallback={editMenu}>
    <div className={`canvas${editMode ? " editing" : ""}`}>
      {showWallpaper && wallpaper && (
        <Wallpaper info={wallpaper} label={label} monitor={info.rect} virtualRect={info.virtualRect} />
      )}
      {editMode && (
        <div
          className="edit-backdrop"
          style={settings.placement.snapToGrid ? gridStyle(settings.placement.gridSize) : undefined}
          onPointerDown={() => setSelected(null)}
        />
      )}
      <ThemeStyle settings={settings} />
      <BackdropContext.Provider value={backdrop}>
      <StickerLibraryProvider value={stickerLibrary}>
      <VerseLibraryProvider value={verseLibrary}>
      <InteractionProvider value={{ interactive: front, openEvent: (event, anchor) => setPopover((p) => (p?.event.key === event.key ? null : { event, anchor })) }}>
      <div className="widget-layer" ref={layerRef} style={origin.x || origin.y ? { transform: `translate(${-origin.x}px, ${-origin.y}px)` } : undefined}>
        {[...widgets].sort((a, b) => Number(b.size === "row") - Number(a.size === "row")).map((w) => (
          <WidgetFrame
            key={w.id}
            widget={w}
            rect={drag?.id === w.id ? drag.rect : rectOf(w)}
            settings={settings}
            calendar={calendar}
            scale={scale}
            editMode={editMode}
            locked={allLocked || w.locked}
            dragging={drag?.id === w.id}
            selected={selected === w.id}
            onPointerDown={(e) => startDrag(w, e)}
            onResize={(size) => resize(w, size)}
            onToggleLock={() => updateWidget(w.id, { locked: !w.locked })}
            onPosition={(anchor) => moveToAnchor(w, anchor)}
            onToggleInteractive={() => updateWidget(w.id, { interactive: !w.interactive })}
            onOptions={(options) => updateWidget(w.id, { options })}
            onDecor={(decor) => updateWidget(w.id, { decor })}
            onCombo={(options, size) => {
              // Grow or shrink with the combo, staying on screen.
              const r = clampToBounds({ x: w.x, y: w.y, ...widgetPx({ size }, scale, bounds) }, bounds);
              updateWidget(w.id, { options, size, x: r.x, y: r.y });
            }}
            onRemove={() => {
              save((s) => ({ ...s, widgets: s.widgets.filter((x) => x.id !== w.id) }));
              setSelected(null);
            }}
            onSelect={() => setSelected(w.id)}
            onDuplicate={() => duplicate(w)}
          />
        ))}
      </div>
      </InteractionProvider>
      </VerseLibraryProvider>
      </StickerLibraryProvider>
      </BackdropContext.Provider>
      {popover && front && (
        <EventPopover
          event={popover.event}
          anchor={popover.anchor}
          settings={settings}
          color={calendar.colors[popover.event.calendarId] ?? settings.appearance.accent}
          onClose={() => setPopover(null)}
          onPin={(x, y) => pinEvent(popover.event, x, y)}
        />
      )}
      {pins.map((p) => {
        const event = calendar.events.find((e) => e.key === p.key);
        // Not shown until its calendar has loaded (or if the event was deleted).
        return (
          event && (
            <PinnedEventCard
              key={p.key}
              pin={p}
              event={event}
              settings={settings}
              color={calendar.colors[event.calendarId] ?? settings.appearance.accent}
              onMove={(x, y) => movePin(p.key, x, y)}
              onUnpin={() => unpin(p.key)}
            />
          )
        );
      })}
      {editMode &&
        guides.map((g, i) => (
          <div
            key={i}
            className={`align-guide ${g.axis}`}
            style={g.axis === "x" ? { left: g.at, top: g.from, height: g.to - g.from } : { top: g.at, left: g.from, width: g.to - g.from }}
          />
        ))}
      {editMode && (
        <EditToolbar
          settings={settings}
          placement={info.primary ? placement : null}
          widgetCount={widgets.length}
          onChange={(next) => save(() => next)}
          onAdd={() => setGalleryOpen(true)}
          onDone={() => void ipc.setEditMode(false)}
        />
      )}
      {editMode && galleryOpen && (
        <WidgetGallery settings={settings} calendar={calendar} onAdd={addWidget} onClose={() => setGalleryOpen(false)} />
      )}
    </div>
    </ContextMenuProvider>
  );
}

/** First run: center default widgets horizontally on the primary monitor. */
function placeDefaultWidgets(s: Settings): Settings {
  return {
    ...s,
    widgets: s.widgets.map((w) => {
      if (!widgetRegistry[w.type]) return w;
      const { width } = widgetPx(w, effectiveScale(s.appearance, { width: window.innerWidth, height: window.innerHeight }), { width: window.innerWidth });
      return { ...w, x: Math.max(0, Math.round((window.innerWidth - width) / 2 / 16) * 16) };
    }),
  };
}

function gridStyle(size: number): React.CSSProperties {
  const line = "rgba(255,255,255,0.09)";
  return {
    backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
    backgroundSize: `${size}px ${size}px`,
  };
}
