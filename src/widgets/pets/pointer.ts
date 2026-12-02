import { canvasOrigin } from "../../lib/canvasOrigin";
import { on } from "../../lib/ipc";

/**
 * The pointer in client CSS pixels, or null when it's away. `desktop`: you're
 * on the desktop (no app has focus), so pets may follow it.
 */
export type PointerPos = { x: number; y: number; desktop: boolean } | null;

const subs = new Set<(p: PointerPos) => void>();
let started = false;

/**
 * Pointer moves for pets. Over a pet the webview sees real mouse moves; near
 * one (where the canvas is click-through) Rust sends `pointer` events
 * instead, in physical pixels, and says whether the desktop is in front.
 * Both arrive here. Outside the app (previews) the desktop counts as in front.
 */
function start() {
  if (started) return;
  started = true;
  let desktop = true;
  const send = (p: PointerPos) => subs.forEach((f) => f(p));
  window.addEventListener("mousemove", (e) => send({ x: e.clientX, y: e.clientY, desktop }));
  document.documentElement.addEventListener("mouseleave", () => send(null));
  if ("__TAURI_INTERNALS__" in window) {
    on<{ x: number; y: number; desktop?: boolean } | null>("pointer", (p) => {
      const dpr = window.devicePixelRatio || 1;
      if (p) desktop = p.desktop !== false;
      // Rust says where on the monitor; the window may cover only part of it.
      const o = canvasOrigin();
      send(p ? { x: p.x / dpr - o.x, y: p.y / dpr - o.y, desktop } : null);
    }).catch(() => undefined);
  }
}

const alertSubs = new Set<() => void>();
let alertsStarted = false;

/** Error and warning popups from any app (the app only says one appeared). */
export function subscribeAlerts(f: () => void): () => void {
  if (!alertsStarted && "__TAURI_INTERNALS__" in window) {
    alertsStarted = true;
    on<number>("alert", () => alertSubs.forEach((g) => g())).catch(() => undefined);
  }
  alertSubs.add(f);
  return () => void alertSubs.delete(f);
}

export function subscribePointer(f: (p: PointerPos) => void): () => void {
  start();
  subs.add(f);
  return () => void subs.delete(f);
}
