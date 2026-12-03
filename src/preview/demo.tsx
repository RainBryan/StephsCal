/**
 * The demo video (shots.html?shot=demo): 50 seconds of the real widgets
 * with made-up events, as one timeline. Open it in a browser to watch it play;
 * `scripts/record-demo.mjs` adds `&record=1` and renders it frame by frame
 * (window.__demoFrame), then ffmpeg turns the frames into an MP4.
 */
import { memo, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { SIZE_PX, type CustomTheme, type Decor, type Theme, type WidgetSize } from "../settings/schema";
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
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
const easeInOut = (v: number) => {
  const x = clamp01(v);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeOutBack = (v: number) => {
  const x = clamp01(v) - 1;
  return 1 + 2.70158 * x * x * x + 1.70158 * x * x;
};
/** 0 before `a`, fading in over `d`, 1 until `b`, fading out over `d` before it. */
const span = (t: number, a: number, b: number, d = 0.4) => clamp01((t - a) / d) * clamp01((b - t) / d);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Seconds into the demo: real time while watching, one frame at a time while recording. */
function useDemoTime(): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    window.__demoLength = DEMO_LENGTH;
    if (new URLSearchParams(location.search).has("record")) {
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

/** What the demo borrows from the screenshot page. */
export interface DemoParts {
  Wallpaper: (p: { children?: ReactNode; style?: CSSProperties }) => ReactNode;
  Taskbar: (p: { solid?: boolean }) => ReactNode;
  W: (p: { type: string; size: WidgetSize; x?: number; y?: number; theme?: Theme; options?: WidgetOptions; custom?: CustomTheme; decor?: Decor; accent?: string; style?: CSSProperties }) => ReactNode;
  preset: (key: string) => CustomTheme;
  looks: Array<{ label: string; type: string; decor: Decor }>;
  kawaii: Array<{ label: string; type: string; theme: CustomTheme; decor?: Decor }>;
  combo: (name: string) => { size: WidgetSize; options: WidgetOptions };
  heroAt: (col: number, row: number) => { x: number; y: number };
  appIcon: string;
}

const UI = '"Segoe UI Variable Display", "Segoe UI", sans-serif';
const PETS = import.meta.glob("../../assets/pets/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const sheet = (name: string) => PETS[`../../assets/pets/${name}.png`];

/** A caption pill above the taskbar. */
function Caption({ t, a, b, children }: { t: number; a: number; b: number; children: ReactNode }) {
  const o = span(t, a, b, 0.35);
  if (o <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        bottom: 92,
        zIndex: 50,
        transform: `translate(-50%, ${(1 - easeOut((t - a) / 0.45)) * 16}px)`,
        opacity: o,
        padding: "14px 30px",
        borderRadius: 999,
        background: "rgba(16, 18, 24, 0.62)",
        backdropFilter: "blur(14px)",
        boxShadow: "0 10px 30px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255,255,255,0.08)",
        color: "#fff",
        font: `600 34px ${UI}`,
        letterSpacing: "-0.01em",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </div>
  );
}

/** Pops its widget in (scale and fade) from time `at`; mounted early so pictures are ready. */
function Pop({ t, at, x, y, w, h, children, out }: { t: number; at: number; x: number; y: number; w: number; h: number; children: ReactNode; out?: number }) {
  const p = clamp01((t - at) / 0.38);
  const o = easeOut(p) * (out === undefined ? 1 : clamp01((out - t) / 0.35));
  return (
    <div style={{ position: "absolute", inset: 0, opacity: o, transform: `scale(${0.88 + 0.12 * easeOutBack(p)})`, transformOrigin: `${x + w / 2}px ${y + h / 2}px`, pointerEvents: "none" }}>
      {children}
    </div>
  );
}

/** A dark, blurred layer over the wallpaper, for the title, Settings and end card. */
function Veil({ o, strength = 0.42 }: { o: number; strength?: number }) {
  if (o <= 0) return null;
  return <div style={{ position: "absolute", inset: 0, zIndex: 40, opacity: o, background: `rgba(8, 10, 14, ${strength})`, backdropFilter: "blur(18px) saturate(1.1)" }} />;
}

/** A Windows-style arrow pointer. */
function Cursor({ x, y, o = 1, pressed = false }: { x: number; y: number; o?: number; pressed?: boolean }) {
  return (
    <svg style={{ position: "absolute", left: x, top: y, zIndex: 60, opacity: o, transform: `scale(${pressed ? 0.9 : 1})`, transformOrigin: "0 0", filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.45))" }} width="26" height="38" viewBox="0 0 13 19" aria-hidden="true">
      <path d="M1 1v15.5l3.8-3.6 2.6 5.6 2.6-1.2-2.6-5.4H13z" fill="#fff" stroke="#000" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** One frame of a pet's sprite sheet at 3x, for video (rows 0-9 main sheet, 10-17 moves sheet). */
export function PetSprite({ animal, row, frame, x, y, flip }: { animal: string; row: number; frame: number; x: number; y: number; flip?: boolean }) {
  const moves = row >= 10;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 192,
        height: 192,
        zIndex: 30,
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
    return list.map((w) => ({ ...w, ...parts.heroAt(w.col, w.row), ...SIZE_PX[w.size] }));
  }, [parts]);
}

type Look = { theme?: Theme; custom?: CustomTheme };

/** All hero widgets in one look; memoized so frames only move their wrappers. */
const HeroLayer = memo(function HeroLayer({ parts, look, skip }: { parts: DemoParts; look: Look; skip?: string }) {
  const hero = useHero(parts);
  const { W } = parts;
  return (
    <>
      {hero
        .filter((w) => w.key !== skip)
        .map((w) => (
          <div key={w.key} data-hero={w.key}>
            <W type={w.type} size={w.size} x={w.x} y={w.y} options={w.options} theme={look.theme} custom={look.custom} />
          </div>
        ))}
    </>
  );
});

export function Demo({ parts }: { parts: DemoParts }) {
  const t = useDemoTime();
  const hero = useHero(parts);
  const { Wallpaper, Taskbar, W } = parts;
  const looks = useMemo<Look[]>(
    () => [{ theme: "glass" }, { theme: "dark" }, { theme: "paper" }, { custom: parts.preset("strawberry-milk") }, { custom: parts.preset("starry-night") }, { custom: parts.preset("lavender-dream") }, { theme: "glass" }],
    [parts],
  );
  const near = (a: number, b: number) => t >= a - 1 && t <= b + 0.1;

  // Everything follows the soundtrack's grid (scripts/demo-audio.py, psych):
  // 17 bars between the drums coming in (3.6 s) and the last chord (42.2 s).
  // Scenes change on downbeats; things pop in on beats.
  const at = (b: number, beats = 0) => bar(b) + beats * BEAT;

  // ---- 1. Title over the two-bar intro ----
  const title = span(t, -1, at(2), 0.3);

  // ---- 2. Widgets pop in, one per beat (bars 2-5); 3. themes flip every half bar (bars 5-8) ----
  const flipStart = at(5);
  const flipEvery = 2 * BEAT;
  const flip = (t - flipStart) / flipEvery;
  const lookIndex = Math.max(0, Math.min(looks.length - 1, Math.floor(flip) + 1));
  const lookFade = t < flipStart ? 1 : clamp01((flip - Math.floor(flip)) / 0.22);
  const desktopOut = at(8);

  // ---- 4. Liquid glass glides past the mountain (bars 8-10) ----
  const glideK = easeInOut((t - at(8)) / (2 * BAR - 0.2));
  const glideX = lerp(230, 1360, glideK);

  // ---- 5. Cute looks pop in on 8ths (bars 10-13) ----
  const cuteCol = (c: number) => 230 + c * 376;
  const cuteRow = (r: number) => 300 + r * 250;

  // ---- 6. A pet (bars 13-15): walks in for a bar, waves on the downbeat, hearts on 8ths ----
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

  // ---- 7. Edit mode (bars 15-17): pick up on beat 3, snap into place on the next downbeat ----
  const e = t - at(15);
  const date = hero.find((w) => w.key === "date")!;
  const pickUp = 2 * BEAT;
  const drop = BAR;
  const dragK = easeInOut((e - pickUp) / (drop - pickUp));
  const dragX = lerp(date.x, date.x - 560, dragK);
  const lifted = e > pickUp && e < drop;
  const grab = { x: date.x + 70, y: date.y + 86 };
  const editCursor =
    e < pickUp
      ? { x: lerp(1500, grab.x, easeInOut((e - 0.05) / (pickUp - 0.1))), y: lerp(760, grab.y, easeInOut((e - 0.05) / (pickUp - 0.1))) }
      : { x: grab.x + (dragX - date.x), y: grab.y };
  const editing = span(t, at(15), at(17), 0.25);
  const guides = span(t, at(15, 3), at(16, 3), 0.15);

  // ---- 8. Settings in the breakdown (bars 17-19), pages turning on the beat; 9. end card on the last chord ----
  const settings = span(t, at(17) - 0.15, at(19) + 0.1, 0.3);
  const shots = ["settings-calendars", "settings-widgets", "settings-appearance"];
  const pageAt = [at(17), at(17, 2), at(18)];
  const end = clamp01((t - at(19)) / 0.35);
  const rise = (a: number) => ({ opacity: easeOut((t - a) / 0.4), transform: `translateY(${(1 - easeOut((t - a) / 0.5)) * 18}px)` });

  return (
    <Wallpaper>
      {/* The taskbar stays on the desktop scenes */}
      <div style={{ position: "absolute", inset: 0, opacity: span(t, at(2) - 0.3, at(17) + 0.3, 0.3), zIndex: 20 }}>
        <Taskbar solid />
      </div>

      {near(at(2) - 0.3, desktopOut) && (
        <div style={{ position: "absolute", inset: 0, opacity: clamp01((desktopOut - t) / 0.25) }}>
          {t < flipStart ? (
            hero.map((w, i) => (
              <Pop key={w.key} t={t} at={at(2, i)} x={w.x} y={w.y} w={w.width} h={w.height}>
                <W type={w.type} size={w.size} x={w.x} y={w.y} options={w.options} />
              </Pop>
            ))
          ) : (
            <>
              <div style={{ position: "absolute", inset: 0 }}>
                <HeroLayer parts={parts} look={looks[Math.max(0, lookIndex - (lookFade < 1 ? 1 : 0))]} />
              </div>
              {lookFade < 1 && (
                <div style={{ position: "absolute", inset: 0, opacity: lookFade }}>
                  <HeroLayer parts={parts} look={looks[lookIndex]} />
                </div>
              )}
            </>
          )}
        </div>
      )}
      <Caption t={t} a={at(3)} b={at(5) - 0.1}>
        Your Google and Outlook calendars, right on your desktop
      </Caption>
      <Caption t={t} a={at(5) + 0.1} b={at(8) - 0.1}>
        Pick a theme, or make your own
      </Caption>

      {near(at(8) - 0.25, at(10)) && (
        <div style={{ position: "absolute", inset: 0, opacity: span(t, at(8) - 0.25, at(10) + 0.05, 0.25) }}>
          <W type="month-next" size="l" x={Math.round(glideX)} y={300} />
        </div>
      )}
      <Caption t={t} a={at(8) + 0.1} b={at(10) - 0.1}>
        Liquid glass that bends your wallpaper
      </Caption>

      {near(at(10) - 0.25, at(13)) && (
        <div style={{ position: "absolute", inset: 0, opacity: clamp01((at(13) - t) / 0.25) }}>
          {parts.looks.map((l, i) => (
            <Pop key={l.label} t={t} at={at(10, i * 0.5)} x={cuteCol(i)} y={cuteRow(0)} w={332} h={158}>
              <W type={l.type} size="m" x={cuteCol(i)} y={cuteRow(0)} theme="paper" accent="#f06292" decor={l.decor} />
            </Pop>
          ))}
          {parts.kawaii.map((k, i) => (
            <Pop key={k.label} t={t} at={at(11, i * 0.5)} x={cuteCol(i)} y={cuteRow(1)} w={332} h={158}>
              <W type={k.type} size="m" x={cuteCol(i)} y={cuteRow(1)} custom={k.theme} decor={k.decor} />
            </Pop>
          ))}
        </div>
      )}
      <Caption t={t} a={at(10) + 0.1} b={at(13) - 0.1}>
        Make it cute: frames, stickers and kawaii themes
      </Caption>

      {near(at(13) - 0.25, at(17)) && (
        <div style={{ position: "absolute", inset: 0, opacity: span(t, at(13) - 0.25, at(17) + 0.15, 0.25) }}>
          <HeroLayer parts={parts} look={looks[0]} skip="date" />
          {/* In edit mode every widget shows its outline */}
          {editing > 0 &&
            hero.map((w) => (
              <div
                key={w.key}
                style={{ position: "absolute", left: (w.key === "date" ? dragX : w.x) - 5, top: w.y - 5, width: w.width + 10, height: w.height + 10, borderRadius: 18, border: `2px ${w.key === "date" && lifted ? "solid #4cc2ff" : "dashed rgba(255,255,255,0.55)"}`, opacity: editing, zIndex: 25 }}
              />
            ))}
          <div style={{ position: "absolute", inset: 0, transform: lifted ? "scale(1.03)" : undefined, transformOrigin: `${dragX + 79}px ${date.y + 79}px`, filter: lifted ? "drop-shadow(0 18px 24px rgba(0,0,0,0.45))" : undefined, zIndex: 26 }}>
            <W type="big-date" size="s" x={Math.round(dragX)} y={date.y} />
          </div>
          {guides > 0 &&
            [date.y, date.y + date.height].map((gy) => (
              <div key={gy} style={{ position: "absolute", left: dragX - 30, width: date.x + 330 - dragX + 60, top: gy - 1, height: 2, background: "#4cc2ff", boxShadow: "0 0 8px rgba(76,194,255,0.8)", opacity: guides, zIndex: 27 }} />
            ))}
          {u > -0.3 && <PetSprite animal="chihuahua" row={pet.row} frame={pet.frame} x={Math.round(walkX)} y={851} />}
          {u > happyAt &&
            u < happyAt + 2.2 &&
            [0, 1, 2, 3, 4].map((i) => {
              const h = (u - happyAt - i * (BEAT / 2)) / 1.0;
              if (h <= 0 || h >= 1) return null;
              return <span key={i} style={{ ...stickerStyle("heart", 40), position: "absolute", left: walkX + 76 + Math.sin(i * 2.1) * 44, top: 860 - h * 140, opacity: 1 - h * h, imageRendering: "pixelated", zIndex: 31 }} />;
            })}
          {u > 0.05 && e < 0 && <Cursor x={petCursor.x} y={petCursor.y} o={span(u, 0.05, 2 * BAR, 0.2)} />}
          {e > 0 && e < BAR + 3 * BEAT && <Cursor x={editCursor.x} y={editCursor.y} o={span(e, 0, BAR + 3 * BEAT, 0.2)} pressed={lifted} />}
        </div>
      )}
      <Caption t={t} a={at(13) + 0.1} b={at(15) - 0.1}>
        A little pet lives on your desktop too
      </Caption>
      <Caption t={t} a={at(15) + 0.1} b={at(17) - 0.1}>
        Drag, snap and line things up
      </Caption>

      {/* Settings, then the end card */}
      <Veil o={Math.max(title, settings, end)} strength={end > 0 ? lerp(0.42, 0.55, end) : 0.42} />
      {title > 0 && (
        <div style={{ position: "absolute", inset: 0, zIndex: 45, display: "grid", placeContent: "center", justifyItems: "center", gap: 18, color: "#fff", opacity: title, textAlign: "center" }}>
          <img src={parts.appIcon} width={150} height={150} alt="" style={{ ...rise(at(0, 1)), filter: "drop-shadow(0 12px 30px rgba(0,0,0,0.45))" }} />
          <div style={{ ...rise(at(0, 3)), font: `700 104px ${UI}`, letterSpacing: "-0.03em" }}>StephsCal</div>
          <div style={{ ...rise(at(1)), font: `400 38px ${UI}`, opacity: easeOut((t - at(1)) / 0.4) * 0.9 }}>Calendar widgets for your Windows 11 desktop</div>
        </div>
      )}
      {settings > 0 && (
        <div
          style={{ position: "absolute", left: "50%", top: 470, zIndex: 45, width: 1160, height: 780, transform: `translate(-50%, -50%) scale(${lerp(0.94, 1, easeOut((t - at(17) + 0.15) / 0.5))})`, opacity: settings, borderRadius: 10, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08)" }}
        >
          {shots.map((s, i) => (
            <img key={s} src={`/docs/screenshots/${s}.png`} width={1160} height={780} alt="" style={{ position: "absolute", inset: 0, opacity: i === 0 ? 1 : clamp01((t - pageAt[i] + 0.12) / 0.2) }} />
          ))}
        </div>
      )}
      <Caption t={t} a={at(17) + 0.1} b={at(19) - 0.15}>
        Simple settings, in 10 languages
      </Caption>
      {end > 0 && (
        <div style={{ position: "absolute", inset: 0, zIndex: 45, display: "grid", placeContent: "center", justifyItems: "center", gap: 14, color: "#fff", textAlign: "center" }}>
          <img src={parts.appIcon} width={128} height={128} alt="" style={{ ...rise(at(19)), filter: "drop-shadow(0 12px 30px rgba(0,0,0,0.45))" }} />
          <div style={{ ...rise(at(19, 1)), font: `700 92px ${UI}`, letterSpacing: "-0.03em" }}>StephsCal</div>
          <div style={{ ...rise(at(19, 2)), font: `400 36px ${UI}`, opacity: 0.92 * easeOut((t - at(19, 2)) / 0.4) }}>Free and open source, for Windows 11</div>
          <div style={{ ...rise(at(19, 3)), marginTop: 18, padding: "14px 30px", borderRadius: 999, background: "rgba(255,255,255,0.12)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.18)", font: `600 34px ${UI}` }}>github.com/RainBryan/StephsCal</div>
          <div style={{ ...rise(at(20)), marginTop: 22, font: `400 28px ${UI}`, opacity: 0.85 * easeOut((t - at(20)) / 0.4) }}>Made by Bryan for Stephanie ❤️</div>
        </div>
      )}
      {/* A gentle fade to black at the very end */}
      <div style={{ position: "absolute", inset: 0, zIndex: 70, background: "#000", opacity: clamp01((t - 49.0) / 0.9), pointerEvents: "none" }} />
    </Wallpaper>
  );
}
