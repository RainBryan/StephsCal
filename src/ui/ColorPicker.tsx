/**
 * The custom-color button and its picker: a shade square, a hue bar, a hex
 * box and "pick from screen", which picks a color anywhere on the screen
 * (wallpaper, web pages, other apps) through the native eyedropper
 * (`src-tauri/src/eyedropper.rs`; Esc stops it). Replaces <input type="color">,
 * whose Windows dialog didn't open from the app's windows and has no eyedropper.
 * The picker is portalled to <body> like the Select list, so panels can't clip it.
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { t } from "../i18n";
import { ipc } from "../lib/ipc";
import { hsvToHex, parseHex, syncHsv, type Hsv } from "./color";
import "./colorPicker.css";

interface Props {
  value: string;
  onChange: (hex: string) => void;
  /** Read out for the button. */
  label: string;
  /** Classes for the button (the rainbow swatch of each page). */
  className: string;
  /** "settings" follows the app theme; "canvas" is the edit-mode style. */
  tone?: "settings" | "canvas";
}

const POP_W = 236;
const POP_H = 248;
/** At most this often while dragging: every change is saved and sent to every window. */
const THROTTLE_MS = 60;

export function ColorButton({ value, onChange, label, className, tone = "settings" }: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);

  const place = () => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const below = r.bottom + 6 + POP_H <= window.innerHeight || r.top < POP_H + 6;
    const left = Math.max(6, Math.min(r.left + r.width / 2 - POP_W / 2, window.innerWidth - POP_W - 6));
    setPos({ left, top: below ? Math.min(r.bottom + 6, window.innerHeight - POP_H - 6) : r.top - 6 - POP_H });
  };

  const close = (focus = true) => {
    setOpen(false);
    if (focus) button.current?.focus();
  };

  // Close on a click elsewhere, scrolling the page or resizing.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!pop.current?.contains(target) && !button.current?.contains(target)) close(false);
    };
    const onScroll = (e: Event) => {
      if (!pop.current?.contains(e.target as Node)) close(false);
    };
    const onResize = () => close(false);
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        title={t("Custom color")}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (open) return close();
          place();
          setOpen(true);
        }}
      />
      {open &&
        pos &&
        createPortal(
          <div
            ref={pop}
            role="dialog"
            aria-label={label}
            className={`color-pop tone-${tone}`}
            style={{ left: pos.left, top: pos.top, width: POP_W }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                close();
              }
            }}
          >
            <Picker value={value} onChange={onChange} />
          </div>,
          document.body,
        )}
    </>
  );
}

/** Calls `fn` at most every `ms`, always with the last value. */
function useThrottled(fn: (v: string) => void, ms: number) {
  const latest = useRef(fn);
  latest.current = fn;
  const state = useRef<{ last: number; timer: number | null; pending: string | null }>({ last: 0, timer: null, pending: null });
  useEffect(
    () => () => {
      const s = state.current;
      if (s.timer !== null) window.clearTimeout(s.timer);
      if (s.pending !== null) latest.current(s.pending);
    },
    [],
  );
  return (v: string) => {
    const s = state.current;
    s.pending = v;
    const flush = () => {
      s.timer = null;
      s.last = Date.now();
      if (s.pending !== null) latest.current(s.pending);
      s.pending = null;
    };
    const wait = ms - (Date.now() - s.last);
    if (wait <= 0 && s.timer === null) flush();
    else if (s.timer === null) s.timer = window.setTimeout(flush, Math.max(0, wait));
  };
}

function Picker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const start = parseHex(value) ?? "#ffffff";
  const [hsv, setHsv] = useState<Hsv>(() => syncHsv(start, { h: 0, s: 0, v: 1 }));
  const [text, setText] = useState(start.toUpperCase());
  const [picking, setPicking] = useState(false);
  const send = useThrottled(onChange, THROTTLE_MS);
  const square = useRef<HTMLDivElement>(null);
  const hue = useRef<HTMLDivElement>(null);
  const editingText = useRef(false);

  // Follow the value when it changes from outside (a swatch, the eyedropper).
  useLayoutEffect(() => {
    const hex = parseHex(value);
    if (!hex) return;
    setHsv((cur) => syncHsv(hex, cur));
    if (!editingText.current) setText(hex.toUpperCase());
  }, [value]);

  const apply = (next: Hsv) => {
    setHsv(next);
    const hex = hsvToHex(next);
    setText(hex.toUpperCase());
    send(hex);
  };

  const clamp = (v: number) => Math.min(1, Math.max(0, v));

  const dragOn = (el: HTMLDivElement | null, e: ReactPointerEvent, move: (x: number, y: number) => void) => {
    if (!el || e.button !== 0) return;
    e.preventDefault();
    el.focus();
    el.setPointerCapture(e.pointerId);
    const at = (ev: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      move(clamp((ev.clientX - r.left) / r.width), clamp((ev.clientY - r.top) / r.height));
    };
    at(e);
    const onMove = (ev: PointerEvent) => at(ev);
    const onUp = () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
  };

  const squareKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const moves: Record<string, Partial<Hsv>> = {
      ArrowLeft: { s: clamp(hsv.s - step) },
      ArrowRight: { s: clamp(hsv.s + step) },
      ArrowUp: { v: clamp(hsv.v + step) },
      ArrowDown: { v: clamp(hsv.v - step) },
    };
    if (!moves[e.key]) return;
    e.preventDefault();
    apply({ ...hsv, ...moves[e.key] });
  };

  const hueKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 1;
    const delta = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -step : e.key === "ArrowRight" || e.key === "ArrowUp" ? step : 0;
    if (!delta) return;
    e.preventDefault();
    apply({ ...hsv, h: Math.min(360, Math.max(0, hsv.h + delta)) });
  };

  const commitText = () => {
    editingText.current = false;
    const hex = parseHex(text);
    if (!hex) return setText(hsvToHex(hsv).toUpperCase());
    setText(hex.toUpperCase());
    if (hex !== hsvToHex(hsv)) apply(syncHsv(hex, hsv));
  };

  const pickFromScreen = async () => {
    setPicking(true);
    try {
      const picked = await ipc.pickScreenColor(t("Click to pick, Esc to stop"));
      const hex = picked ? parseHex(picked) : null;
      if (hex) apply(syncHsv(hex, hsv));
    } catch {
      // Picking isn't available here; nothing changes.
    } finally {
      setPicking(false);
    }
  };

  const current = hsvToHex(hsv);
  const pure = hsvToHex({ h: hsv.h, s: 1, v: 1 });

  return (
    <div className="color-picker">
      <div
        ref={square}
        className="cp-square"
        style={{ background: pure }}
        tabIndex={0}
        role="slider"
        aria-label={t("Saturation and brightness")}
        aria-valuetext={current.toUpperCase()}
        aria-valuenow={Math.round(hsv.s * 100)}
        onPointerDown={(e) => dragOn(square.current, e, (x, y) => apply({ ...hsv, s: x, v: 1 - y }))}
        onKeyDown={squareKey}
      >
        <span className="cp-thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: current }} />
      </div>
      <div
        ref={hue}
        className="cp-hue"
        tabIndex={0}
        role="slider"
        aria-label={t("Hue")}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        onPointerDown={(e) => dragOn(hue.current, e, (x) => apply({ ...hsv, h: x * 360 }))}
        onKeyDown={hueKey}
      >
        <span className="cp-thumb" style={{ left: `${(hsv.h / 360) * 100}%`, background: pure }} />
      </div>
      <div className="cp-row">
        <span className="cp-preview" style={{ background: current }} aria-hidden="true" />
        <input
          className="cp-hex"
          value={text}
          spellCheck={false}
          maxLength={7}
          aria-label={t("Hex color")}
          onFocus={() => (editingText.current = true)}
          onChange={(e) => {
            setText(e.target.value);
            const hex = parseHex(e.target.value);
            if (hex && e.target.value.replace("#", "").length === 6) {
              setHsv((cur) => syncHsv(hex, cur));
              send(hex);
            }
          }}
          onBlur={commitText}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitText();
            }
          }}
        />
        <button
          type="button"
          className={`cp-drop${picking ? " on" : ""}`}
          title={t("Pick a color from your screen")}
          aria-label={t("Pick a color from your screen")}
          disabled={picking}
          onClick={pickFromScreen}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m2 22 1-1h3l9-9" />
            <path d="M3 21v-3l9-9" />
            <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
          </svg>
        </button>
      </div>
      <p className="cp-hint">{picking ? t("Click to pick, Esc to stop") : t("Pick a color from your screen")}</p>
    </div>
  );
}
