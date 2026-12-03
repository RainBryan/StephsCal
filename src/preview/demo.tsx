/**
 * The demo video (shots.html?shot=demo): 50 seconds of the real widgets
 * with made-up events, as one timeline. Open it in a browser to watch it play;
 * `scripts/record-demo.mjs` adds `&record=1` and renders it frame by frame
 * (window.__demoFrame), then ffmpeg turns the frames into an MP4.
 *
 * Everything follows the soundtrack's grid (scripts/demo-audio.py): 106 BPM,
 * the drums come in at bar 2 (3.6 s), a breakdown in bars 17-18 and the last
 * chord on bar 19 (42.2 s). Scenes change on downbeats, things land on beats.
 */
import { memo, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { SIZE_PX, type CustomTheme, type Decor, type Settings, type Theme, type WidgetSize } from "../settings/schema";
import type { WidgetOptions } from "../widgets/registry";
import { stickerStyle } from "../widgets/decor/stickers";

export const DEMO_FPS = 30;
export const DEMO_LENGTH = 50;

declare global {
  interface Window {
    /** Recording: show frame `n` and resolve once it's painted. */
    __demoFrame?: (n: number) => Promise<void>;
    __demoReady?: boolean;
    __demoLength?: number;
  }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** The soundtrack's grid: bar 2 (the drums) at 3.6 s, bar 19 (the last chord) at 42.2 s. */
export const BAR = (42.2 - 3.6) / 17;
export const BEAT = BAR / 4;
export const bar = (b: number) => 3.6 + (b - 2) * BAR;
/** Bar `b`, plus `beats`. */
const at = (b: number, beats = 0) => bar(b) + beats * BEAT;

const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
const easeIn = (v: number) => Math.pow(clamp01(v), 3);
const easeInOut = (v: number) => {
  const x = clamp01(v);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
/** 0 before `a`, fading in over `d`, 1 until `b`, fading out over `d` before it. */
const span = (t: number, a: number, b: number, d = 0.4) => clamp01((t - a) / d) * clamp01((b - t) / d);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Repeatable "random" numbers for scattered things. */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Seconds into the demo: real time while watching, one frame at a time while recording. */
function useDemoTime(): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    window.__demoLength = DEMO_LENGTH;
    if (new URLSearchParams(location.search).has("record")) {
      // Frames must depend only on the time: no CSS animations or transitions
      // running on the clock (they made some frames flicker).
      const still = document.createElement("style");
      still.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }";
      document.head.appendChild(still);
      // Rendered at once (headless Edge stops firing animation frames after a
      // while); taking the screenshot paints it.
      window.__demoFrame = (n) => {
        flushSync(() => setT(n / DEMO_FPS));
        return new Promise((resolve) => setTimeout(resolve, 0));
      };
      window.__demoReady = true;
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = () => {
      setT(((performance.now() - start) / 1000) % DEMO_LENGTH);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return t;
}

export interface DemoWidgetProps {
  type: string;
  size: WidgetSize;
  x?: number;
  y?: number;
  theme?: Theme;
  options?: WidgetOptions;
  custom?: CustomTheme;
  decor?: Decor;
  accent?: string;
  style?: CSSProperties;
  tweak?: Partial<Settings["appearance"]>;
}

/** What the demo borrows from the screenshot page. */
export interface DemoParts {
  Wallpaper: (p: { children?: ReactNode; style?: CSSProperties }) => ReactNode;
  Taskbar: (p: { solid?: boolean }) => ReactNode;
  W: (p: DemoWidgetProps) => ReactNode;
  preset: (key: string) => CustomTheme;
  looks: Array<{ label: string; type: string; decor: Decor }>;
  kawaii: Array<{ label: string; type: string; theme: CustomTheme; decor?: Decor }>;
  combo: (name: string) => { size: WidgetSize; options: WidgetOptions };
  heroAt: (col: number, row: number) => { x: number; y: number };
  appIcon: string;
  /** The wallpaper picture, for the blurred layer behind the title, Settings and end card. */
  wallpaper: () => string;
  /** An event's details card: open by `anchor`, or pinned at `pin`. */
  EventCard: (p: { title: string; anchor?: { x: number; y: number; width: number; height: number }; pin?: { x: number; y: number } }) => ReactNode;
}

const UI = '"Segoe UI Variable Display", "Segoe UI", sans-serif';
const PETS = import.meta.glob("../../assets/pets/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const sheet = (name: string) => PETS[`../../assets/pets/${name}.png`];
/** Liquid glass with a softer rim: the default shine flickers on video. */
const SOFT_GLASS: Partial<Settings["appearance"]> = { glassShine: 22, glassFringe: 18 };

/** A widget that only redraws when its props change, so frames only move its wrapper. */
const Widget = memo(function Widget({ parts, ...p }: DemoWidgetProps & { parts: DemoParts }) {
  const { W } = parts;
  return <W {...p} tweak={SOFT_GLASS} />;
});

/** A caption pill above the taskbar. */
function Caption({ t, a, b, text, bottom = 92 }: { t: number; a: number; b: number; text: string; bottom?: number }) {
  const out = clamp01((b - t) / 0.3);
  if (t < a || out <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        bottom,
        zIndex: 50,
        transform: `translate(-50%, ${(1 - easeOut((t - a) / 0.45)) * 12}px)`,
        opacity: clamp01((t - a) / 0.18) * out,
        padding: "14px 30px",
        borderRadius: 999,
        background: "rgba(14, 16, 22, 0.8)",
        boxShadow: "0 10px 30px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255,255,255,0.08)",
        color: "#fff",
        font: `600 34px ${UI}`,
        letterSpacing: "-0.01em",
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  );
}

/**
 * Slides its contents in and fades them up at `at` (mounted early, so pictures
 * are ready), and fades them away at `out`. Smooth, no bounce.
 */
function Enter({ t, at: start, out, from = -24, children, z }: { t: number; at: number; out?: number; from?: number; children: ReactNode; z?: number }) {
  const k = easeOut((t - start) / 0.5);
  const leave = out === undefined ? 0 : easeInOut((t - out) / 0.35);
  const o = clamp01((t - start) / 0.35) * (1 - leave);
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: z, opacity: o, visibility: o <= 0 ? "hidden" : undefined, transform: `translateY(${from * (1 - k)}px)`, pointerEvents: "none" }}>
      {children}
    </div>
  );
}

/** The blurred wallpaper behind the title, Settings and the end card (a picture, not a live blur). */
function Veil({ o, src, dim = 0.5 }: { o: number; src: string; dim?: number }) {
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 40, opacity: o, visibility: o <= 0 ? "hidden" : undefined, overflow: "hidden", background: "#0b0d12" }}>
      <img src={src} alt="" style={{ position: "absolute", inset: -60, width: "calc(100% + 120px)", height: "calc(100% + 120px)", filter: "blur(22px)" }} />
      <div style={{ position: "absolute", inset: 0, background: `rgba(8, 10, 14, ${dim})` }} />
    </div>
  );
}

/** A Windows-style arrow pointer. */
function Cursor({ x, y, o = 1, pressed = false }: { x: number; y: number; o?: number; pressed?: boolean }) {
  if (o <= 0) return null;
  return (
    <svg style={{ position: "absolute", left: x, top: y, zIndex: 60, opacity: o, transform: `scale(${pressed ? 0.86 : 1})`, transformOrigin: "0 0", filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.45))" }} width="26" height="38" viewBox="0 0 13 19" aria-hidden="true">
      <path d="M1 1v15.5l3.8-3.6 2.6 5.6 2.6-1.2-2.6-5.4H13z" fill="#fff" stroke="#000" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** A ring that spreads from a click. */
function Ripple({ t, at: start, x, y }: { t: number; at: number; x: number; y: number }) {
  const k = (t - start) / 0.45;
  if (k <= 0 || k >= 1) return null;
  const r = 10 + 34 * easeOut(k);
  return <div style={{ position: "absolute", left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.85)", opacity: 1 - k, zIndex: 59 }} />;
}

/** One frame of a pet's sprite sheet at 3x, for video (rows 0-9 main sheet, 10-17 moves sheet). */
export function PetSprite({ animal, row, frame, x, y, flip, z = 30 }: { animal: string; row: number; frame: number; x: number; y: number; flip?: boolean; z?: number }) {
  const moves = row >= 10;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 192,
        height: 192,
        zIndex: z,
        backgroundImage: `url("${sheet(moves ? `${animal}-moves` : animal)}")`,
        backgroundSize: "1536px auto",
        backgroundPosition: `-${(frame % 8) * 192}px -${(moves ? row - 10 : row) * 192}px`,
        imageRendering: "pixelated",
        transform: flip ? "scaleX(-1)" : undefined,
        filter: "drop-shadow(0 3px 2px rgba(0,0,0,0.35))",
      }}
    />
  );
}

/** A sticker floating up and fading. */
function Floater({ kind, x, y, k, size = 44, spin = 0 }: { kind: string; x: number; y: number; k: number; size?: number; spin?: number }) {
  if (k <= 0 || k >= 1) return null;
  return <span style={{ ...stickerStyle(kind, size), position: "absolute", left: x + Math.sin(k * 5 + x) * 14, top: y - easeOut(k) * 260, opacity: Math.min(1, k * 6) * (1 - k * k), transform: `rotate(${spin * k}deg) scale(${0.7 + 0.3 * easeOut(k * 3)})`, imageRendering: "pixelated", zIndex: 31 }} />;
}

/** The widgets on the desktop, as in the README's main screenshot. */
function useHero(parts: DemoParts) {
  return useMemo(() => {
    const dash = parts.combo("Clock + upcoming");
    const list: Array<{ key: string; type: string; size: WidgetSize; col: number; row: number; options?: WidgetOptions }> = [
      { key: "clock", type: "clock-next", size: "m", col: 0, row: 0 },
      { key: "month", type: "month-next", size: "l", col: 2, row: 0 },
      { key: "timeline", type: "timeline", size: "t", col: 4, row: 0 },
      { key: "date", type: "big-date", size: "s", col: 0, row: 1 },
      { key: "countdown", type: "countdown", size: "s", col: 1, row: 1, options: {} },
      { key: "upnext", type: "up-next", size: "m", col: 0, row: 2 },
      { key: "combo", type: "combo", size: dash.size, col: 2, row: 2, options: dash.options },
    ];
    return list.map((w, i) => {
      const pos = parts.heroAt(w.col, w.row);
      const px = SIZE_PX[w.size];
      return { ...w, ...pos, ...px, cx: pos.x + px.width / 2, cy: pos.y + px.height / 2, order: i };
    });
  }, [parts]);
}
type HeroWidget = ReturnType<typeof useHero>[number];

type Look = { theme?: Theme; custom?: CustomTheme };

// ---- The timeline (bars) ----
// 0-2 title, 2-4 widgets land, 4-6 click an event and pin it, 6-9 themes flip,
// 9-11 liquid glass, 11-13 cute looks, 13-15 pets, 15-17 edit mode and a combo,
// 17-19 Settings (the breakdown), 19 the end card on the last chord.
const FLIPS = [at(6), at(6, 2), at(7), at(7, 2), at(8), at(8, 2)];
const FLIP_TIME = 0.34;

/** Which look a widget shows at `t` while the themes flip, and how far it's turned. */
function flipState(t: number, delay: number): { look: number; angle: number; lift: number } {
  let k = 0;
  while (k < FLIPS.length && t >= FLIPS[k] + delay) k++;
  if (k === 0) return { look: 0, angle: 0, lift: 0 };
  const u = t - (FLIPS[k - 1] + delay);
  if (u >= FLIP_TIME) return { look: k, angle: 0, lift: 0 };
  const half = FLIP_TIME / 2;
  const lift = Math.sin((Math.PI * u) / FLIP_TIME);
  return u < half ? { look: k - 1, angle: 90 * easeIn(u / half), lift } : { look: k, angle: -90 * (1 - easeOut((u - half) / half)), lift };
}

/** Every look of one hero widget, mounted together; only the one showing is drawn. */
function Flipper({ parts, w, looks, t, delay }: { parts: DemoParts; w: HeroWidget; looks: Look[]; t: number; delay: number }) {
  const f = flipState(t, delay);
  return (
    <div style={{ position: "absolute", inset: 0, transform: `perspective(1600px) rotateY(${f.angle}deg)`, transformOrigin: `${w.cx}px ${w.cy}px` }}>
      {looks.map((l, i) => (
        <div key={i} style={{ visibility: i === f.look ? undefined : "hidden" }}>
          <Widget parts={parts} type={w.type} size={w.size} x={w.x} y={w.y} options={w.options} theme={l.theme} custom={l.custom} />
        </div>
      ))}
    </div>
  );
}

export function Demo({ parts }: { parts: DemoParts }) {
  const t = useDemoTime();
  const hero = useHero(parts);
  const looks = useMemo<Look[]>(
    () => [{ theme: "glass" }, { theme: "dark" }, { theme: "paper" }, { custom: parts.preset("strawberry-milk") }, { custom: parts.preset("starry-night") }, { custom: parts.preset("lavender-dream") }, { custom: parts.preset("taped-paper") }],
    [parts],
  );
  const glassOnly = useMemo<Look[]>(() => [looks[0]], [looks]);
  const near = (a: number, b: number) => t >= a - 1.2 && t <= b + 0.1;
  const get = (key: string) => hero.find((w) => w.key === key)!;
  // Left to right, so a wave crosses the desktop.
  const rank = (w: HeroWidget) => [...hero].sort((p, q) => p.x - q.x || p.y - q.y).indexOf(w);

  // ---- 1. Title over the two-bar intro; it lifts away as the drums come in ----
  const titleIn = clamp01((t + 0.3) / 0.6);
  const titleOut = easeIn((t - (at(2) - 0.25)) / 0.4);
  const title = titleIn * (1 - titleOut);

  // ---- 2. Widgets land, one per beat (bars 2-4) ----
  const heroOut = at(9);

  // ---- 3. Click an event (bar 4, beat 2), pin its card (beat 4), it lands on the desktop (bar 5) ----
  const upnext = get("upnext");
  const target = { x: upnext.x + 236, y: upnext.y + 66 };
  const anchor = useMemo(() => ({ x: upnext.x + 171, y: upnext.y + 36, width: 146, height: 66 }), [upnext]);
  const clickAt = at(4, 1);
  const pinAt = at(4, 3);
  const landAt = at(5);
  const popOpen = clamp01((t - clickAt) / 0.3);
  const cardFrom = { x: anchor.x + anchor.width + 10, y: anchor.y };
  const cardTo = { x: 150, y: 150 };
  const fly = easeInOut((t - pinAt) / (landAt - pinAt));
  const pinButton = { x: cardFrom.x + 240, y: cardFrom.y + 27 };
  const pinCursor =
    t < clickAt
      ? { x: lerp(1560, target.x, easeInOut((t - at(3, 3)) / (clickAt - at(3, 3) - 0.05))), y: lerp(860, target.y, easeInOut((t - at(3, 3)) / (clickAt - at(3, 3) - 0.05))) }
      : t < pinAt
        ? { x: lerp(target.x, pinButton.x, easeInOut((t - clickAt - 0.25) / (pinAt - clickAt - 0.35))), y: lerp(target.y, pinButton.y, easeInOut((t - clickAt - 0.25) / (pinAt - clickAt - 0.35))) }
        : { x: pinButton.x + (t - pinAt) * 40, y: pinButton.y + (t - pinAt) * 30 };
  const pinCursorO = span(t, at(3, 3), pinAt + 0.6, 0.2);
  const pressed = (when: number) => t >= when && t < when + 0.14;

  // ---- 4. Liquid glass glides past the mountain (bars 9-11) ----
  const glideK = easeInOut((t - at(9)) / (2 * BAR - 0.3));
  const glideX = lerp(230, 1360, glideK);

  // ---- 5. Cute looks appear on 8ths (bars 11-13) ----
  const cuteCol = (c: number) => 230 + c * 376;
  const cuteRow = (r: number) => 300 + r * 250;
  const floaters = ["heart", "sparkle", "star", "heart-pair", "flower", "music", "heart", "butterfly"];

  // ---- 6. Pets (bars 13-15): the chihuahua walks in from the left, the Yorkie from the right; both wave ----
  const u = t - at(13);
  const walkX = lerp(-220, 330, clamp01((u - 0.05) / (BAR - 0.05)));
  const waveAt = BAR;
  const happyAt = BAR + 2 * BEAT;
  const pet =
    u < waveAt
      ? { row: 10, frame: Math.floor(u * 8) }
      : u < happyAt
        ? { row: 7, frame: Math.min(7, Math.floor((u - waveAt) * 7)) }
        : u < happyAt + 2 * BEAT
          ? { row: 9, frame: Math.floor((u - happyAt) * 7) }
          : { row: 0, frame: Math.floor((u - happyAt) * 4) };
  const rubbing = u > happyAt - 0.1 && u < happyAt + 2 * BEAT;
  const petCursor = {
    x: lerp(1150, 500, easeInOut((u - 0.1) / (0.75 * BAR))) + (rubbing ? Math.sin((u - happyAt) * 2 * Math.PI * (2 / BEAT)) * 18 : 0),
    y: lerp(560, 868, easeInOut((u - 0.1) / (0.75 * BAR))),
  };
  const yorkieX = lerp(1940, 500, clamp01((u - 2 * BEAT) / (BAR - 0.05)));
  const yorkie =
    u < 2 * BEAT + BAR
      ? { row: 10, frame: Math.floor(u * 8) }
      : u < 2 * BEAT + BAR + 2 * BEAT
        ? { row: 7, frame: Math.min(7, Math.floor((u - 2 * BEAT - BAR) * 7)) }
        : { row: 0, frame: Math.floor(u * 4) + 3 };

  // ---- 7. Edit mode (bars 15-17): pick up the date on beat 3, it snaps into place on the next downbeat ----
  const e = t - at(15);
  const date = get("date");
  const pickUp = 2 * BEAT;
  const drop = BAR;
  const dateX = lerp(date.x, date.x - 560, easeInOut((e - pickUp) / (drop - pickUp)));
  const liftedDate = e > pickUp && e < drop;
  const grab = { x: 70, y: 86 };
  const editCursor =
    e < pickUp
      ? { x: lerp(1500, date.x + grab.x, easeInOut((e + 0.45) / (pickUp + 0.35))), y: lerp(760, date.y + grab.y, easeInOut((e + 0.45) / (pickUp + 0.35))) }
      : { x: dateX + grab.x, y: date.y + grab.y };
  const editing = span(t, at(15), at(17), 0.25);
  const guides = span(t, at(15, 3), at(16, 3), 0.15);

  // ---- 8. Settings in the breakdown (bars 17-19), pages turning on the beat; 9. end card on the last chord ----
  const settings = span(t, at(17) - 0.2, at(19) + 0.05, 0.3);
  const shots = ["settings-calendars", "settings-widgets", "settings-appearance"];
  const pageAt = [at(17), at(17, 2), at(18)];
  const end = clamp01((t - at(19)) / 0.35);
  const rise = (a: number, d = 22) => ({ opacity: easeOut((t - a) / 0.4), transform: `translateY(${(1 - easeOut((t - a) / 0.55)) * d}px)` });

  const { Wallpaper, Taskbar, EventCard, W } = parts;
  const veil = Math.max(title, settings, end);

  return (
    <div style={{ position: "relative", width: "100vw", height: "100vh", overflow: "hidden", background: "#000" }}>
      <div style={{ position: "absolute", inset: 0 }}>
        <Wallpaper>
          {/* The taskbar stays on the desktop scenes */}
          <div style={{ position: "absolute", inset: 0, opacity: span(t, at(2) - 0.4, at(17) + 0.3, 0.3), zIndex: 20 }}>
            <Taskbar solid />
          </div>

          {/* 2-3. The desktop's widgets: they land, flip through themes, then fall away */}
          {near(at(2), heroOut + 0.5) &&
            hero.map((w) => (
              <Enter key={w.key} t={t} at={at(2, w.order)} out={heroOut + rank(w) * 0.035}>
                <Flipper parts={parts} w={w} looks={t < FLIPS[0] - 0.6 ? glassOnly : looks} t={t} delay={rank(w) * 0.045} />
              </Enter>
            ))}

          {/* 3. The event's details card, then pinned to the desktop */}
          {near(clickAt, at(6) + 0.4) && (
            <>
              {t < landAt && (
                <div style={{ position: "absolute", inset: 0, zIndex: 35, opacity: popOpen, visibility: popOpen <= 0 ? "hidden" : undefined, transform: `translate(${(cardTo.x - cardFrom.x) * fly}px, ${(cardTo.y - cardFrom.y) * fly}px) scale(${lerp(0.96, 1, easeOut(popOpen))})`, transformOrigin: `${cardFrom.x}px ${cardFrom.y + 20}px` }}>
                  <EventCard title="Lunch with Sam" anchor={anchor} />
                </div>
              )}
              <Enter t={t} at={landAt} out={at(6)} z={35}>
                <EventCard title="Lunch with Sam" pin={cardTo} />
              </Enter>
              <Ripple t={t} at={clickAt} x={target.x} y={target.y} />
              <Ripple t={t} at={pinAt} x={pinButton.x} y={pinButton.y} />
              <Cursor x={pinCursor.x} y={pinCursor.y} o={pinCursorO} pressed={pressed(clickAt) || pressed(pinAt)} />
            </>
          )}

          {/* 4. Liquid glass */}
          {near(at(9), at(11)) && (
            <Enter t={t} at={at(9) - 0.05} out={at(11) - 0.15}>
              <W type="month-next" size="l" x={Math.round(glideX)} y={300} tweak={SOFT_GLASS} />
            </Enter>
          )}

          {/* 5. Cute looks */}
          {near(at(11), at(13)) && (
            <>
              {parts.looks.map((l, i) => (
                <Enter key={l.label} t={t} at={at(11, i * 0.5)} out={at(13) + i * 0.03}>
                    <Widget parts={parts} type={l.type} size="m" x={cuteCol(i)} y={cuteRow(0)} theme="paper" accent="#f06292" decor={l.decor} />
                </Enter>
              ))}
              {parts.kawaii.map((k, i) => (
                <Enter key={k.label} t={t} at={at(11, 2 + i * 0.5)} out={at(13) + (i + 4) * 0.03}>
                    <Widget parts={parts} type={k.type} size="m" x={cuteCol(i)} y={cuteRow(1)} custom={k.theme} decor={k.decor} />
                </Enter>
              ))}
              {Array.from({ length: 8 }, (_, i) => (
                <Floater key={i} kind={floaters[i]} x={180 + hash(i) * 1500} y={820 + hash(i + 9) * 80} k={(t - at(12, i * 0.5)) / 1.6} size={36 + Math.round(hash(i + 3) * 20)} spin={hash(i + 5) > 0.5 ? 30 : -30} />
              ))}
            </>
          )}

          {/* 6-7. The desktop again: pets, then edit mode */}
          {near(at(13), at(17)) && (
            <>
              {hero
                .filter((w) => w.key !== "date")
                .map((w) => (
                  <Enter key={w.key} t={t} at={at(13) + rank(w) * (BEAT / 4)} out={at(17) - 0.15}>
                    <Widget parts={parts} type={w.type} size={w.size} x={w.x} y={w.y} options={w.options} />
                  </Enter>
                ))}
              <Enter t={t} at={at(13) + rank(date) * (BEAT / 4)} out={at(17) - 0.15} z={26}>
                <div style={{ position: "absolute", inset: 0, transform: liftedDate ? "scale(1.03)" : undefined, transformOrigin: `${dateX + 79}px ${date.y + 79}px`, filter: liftedDate ? "drop-shadow(0 18px 24px rgba(0,0,0,0.45))" : undefined }}>
                  <Widget parts={parts} type="big-date" size="s" x={Math.round(dateX)} y={date.y} />
                </div>
              </Enter>
              {/* In edit mode every widget shows its outline */}
              {editing > 0 &&
                hero.map((w) => {
                  const x = w.key === "date" ? dateX : w.x;
                  const lifted = w.key === "date" && liftedDate;
                  return <div key={w.key} style={{ position: "absolute", left: x - 5, top: w.y - 5, width: w.width + 10, height: w.height + 10, borderRadius: 18, border: `2px ${lifted ? "solid #4cc2ff" : "dashed rgba(255,255,255,0.55)"}`, opacity: editing, zIndex: 27 }} />;
                })}
              {guides > 0 &&
                [date.y, date.y + date.height].map((gy) => {
                  const from = dateX - 30;
                  return <div key={gy} style={{ position: "absolute", left: from, width: date.x + 330 - from + 30, top: gy - 1, height: 2, background: "#4cc2ff", boxShadow: "0 0 8px rgba(76,194,255,0.8)", opacity: guides, zIndex: 28 }} />;
                })}

              {u > -0.3 && u < 2 * BAR + 0.5 && <PetSprite animal="chihuahua" row={pet.row} frame={pet.frame} x={Math.round(walkX)} y={851} />}
              {u > 2 * BAR + 0.2 && <PetSprite animal="chihuahua" row={0} frame={Math.floor((u - happyAt) * 4)} x={Math.round(walkX)} y={851} />}
              {u > 2 * BEAT - 0.3 && <PetSprite animal="yorkie" row={yorkie.row} frame={yorkie.frame} x={Math.round(yorkieX)} y={851} flip z={29} />}
              {u > happyAt &&
                u < happyAt + 2.2 &&
                [0, 1, 2, 3, 4].map((i) => {
                  const h = (u - happyAt - i * (BEAT / 2)) / 1.0;
                  if (h <= 0 || h >= 1) return null;
                  return <span key={i} style={{ ...stickerStyle("heart", 40), position: "absolute", left: walkX + 76 + Math.sin(i * 2.1) * 44, top: 860 - h * 140, opacity: 1 - h * h, imageRendering: "pixelated", zIndex: 31 }} />;
                })}
              {u > 0.05 && e < -0.45 && <Cursor x={petCursor.x} y={petCursor.y} o={span(u, 0.05, 2 * BAR - 0.45, 0.2)} />}
              {e > -0.45 && <Cursor x={editCursor.x} y={editCursor.y} o={span(e, -0.45, BAR + 3 * BEAT, 0.2)} pressed={liftedDate} />}
            </>
          )}
        </Wallpaper>
      </div>

      <Caption t={t} a={at(2, 2)} b={at(4) - 0.1} text="Your Google and Outlook calendars, right on your desktop" />
      <Caption t={t} a={at(4) + 0.1} b={at(6) - 0.1} text="Click an event for details, or pin it to your desktop" />
      <Caption t={t} a={at(6) + 0.1} b={at(9) - 0.1} text="Pick a theme, or make your own" />
      <Caption t={t} a={at(9) + 0.1} b={at(11) - 0.1} text="Liquid glass that bends your wallpaper" />
      <Caption t={t} a={at(11) + 0.1} b={at(13) - 0.1} text="Make it cute: frames, stickers and kawaii themes" />
      <Caption t={t} a={at(13) + 0.1} b={at(15) - 0.1} text="Little pets live on your desktop too" bottom={300} />
      <Caption t={t} a={at(15) + 0.1} b={at(17) - 0.1} text="Drag, snap and line things up" />

      {/* The title, Settings and the end card sit on the blurred wallpaper */}
      <Veil o={veil} src={parts.wallpaper()} dim={end > 0 ? lerp(0.5, 0.58, end) : 0.5} />
      {title > 0 && (
        <div style={{ position: "absolute", inset: 0, zIndex: 45, display: "grid", placeContent: "center", justifyItems: "center", gap: 18, color: "#fff", opacity: 1 - titleOut, textAlign: "center" }}>
          <img src={parts.appIcon} width={150} height={150} alt="" style={{ ...rise(at(0, 1)), filter: "drop-shadow(0 12px 30px rgba(0,0,0,0.45))" }} />
          <div style={{ ...rise(at(0, 3)), font: `700 104px ${UI}`, letterSpacing: "-0.03em" }}>StephsCal</div>
          <div style={{ ...rise(at(1, 1)), font: `400 38px ${UI}`, opacity: easeOut((t - at(1, 1)) / 0.4) * 0.9 }}>Calendar widgets for your Windows 11 desktop</div>
        </div>
      )}
      {settings > 0 && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 470,
            zIndex: 45,
            width: 1160,
            height: 780,
            transform: `translate(-50%, calc(-50% + ${(1 - easeOut((t - at(17) + 0.2) / 0.6)) * 40}px))`,
            opacity: settings,
            borderRadius: 10,
            overflow: "hidden",
            boxShadow: "0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08)",
            background: "#202020",
          }}
        >
          {shots.map((s, i) => {
            const k = i === 0 ? 1 : easeOut((t - pageAt[i] + 0.08) / 0.32);
            return <img key={s} src={`/docs/screenshots/${s}.png`} width={1160} height={780} alt="" style={{ position: "absolute", inset: 0, opacity: k, transform: `translateX(${(1 - k) * 70}px)` }} />;
          })}
        </div>
      )}
      <Caption t={t} a={at(17) + 0.1} b={at(19) - 0.15} text="Simple settings, in 10 languages" />
      {end > 0 && (
        <div style={{ position: "absolute", inset: 0, zIndex: 45, display: "grid", placeContent: "center", justifyItems: "center", gap: 14, color: "#fff", textAlign: "center" }}>
          <img src={parts.appIcon} width={128} height={128} alt="" style={{ ...rise(at(19)), filter: "drop-shadow(0 12px 30px rgba(0,0,0,0.45))" }} />
          <div style={{ ...rise(at(19, 1)), font: `700 92px ${UI}`, letterSpacing: "-0.03em" }}>StephsCal</div>
          <div style={{ ...rise(at(19, 2)), font: `400 36px ${UI}`, opacity: 0.92 * easeOut((t - at(19, 2)) / 0.4) }}>Free and open source, for Windows 11</div>
          <div style={{ ...rise(at(19, 3)), marginTop: 18, padding: "14px 30px", borderRadius: 999, background: "rgba(255,255,255,0.12)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.18)", font: `600 34px ${UI}` }}>github.com/RainBryan/StephsCal</div>
          <div style={{ ...rise(at(20)), marginTop: 18, font: `400 28px ${UI}`, opacity: 0.85 * easeOut((t - at(20)) / 0.4) }}>This is just version 0.9, the beta release. More to come.</div>
          <div style={{ ...rise(at(20, 2)), marginTop: 6, font: `400 28px ${UI}`, opacity: 0.85 * easeOut((t - at(20, 2)) / 0.4) }}>Made by Bryan for Stephanie ❤️</div>
        </div>
      )}
      {/* A gentle fade to black at the very end */}
      <div style={{ position: "absolute", inset: 0, zIndex: 70, background: "#000", opacity: clamp01((t - 49.0) / 0.9), pointerEvents: "none" }} />
    </div>
  );
}
