import { useEffect, useSyncExternalStore } from "react";
import { paceThemeAnimations } from "./themePace";

/**
 * Whether this canvas is paused (Settings -> Settings -> When to rest), as the
 * app last said in a `pause` event. One per window.
 * - widgets: everything rests: clocks stop ticking, pets sleep.
 * - pets: pets go to sleep and stop.
 * - light: pets animate at the lightest level (battery saver).
 */
export interface Pause {
  widgets: boolean;
  pets: boolean;
  light: boolean;
}

const AWAKE: Pause = { widgets: false, pets: false, light: false };
let current: Pause = AWAKE;
const subs = new Set<() => void>();

export function setPause(p: Partial<Pause> | null) {
  const next = { widgets: Boolean(p?.widgets), pets: Boolean(p?.pets), light: Boolean(p?.light) };
  if (next.widgets === current.widgets && next.pets === current.pets && next.light === current.light) return;
  current = next;
  subs.forEach((f) => f());
}

export const getPause = () => current;

export function subscribePause(f: () => void): () => void {
  subs.add(f);
  return () => void subs.delete(f);
}

export const usePause = () => useSyncExternalStore(subscribePause, getPause, getPause);

/**
 * Puts the animation level (Settings -> Performance -> Animation) on <html>
 * as `data-animation`, so themes that move stand still at Light
 * (themeCss.ts). Battery saver makes it Light too (`light` above). At Normal
 * their animations run at a gentle frame rate (themePace.ts) unless the
 * window is resting, when CSS holds them still and nothing ticks.
 */
export function useAnimationLevel(level: string | undefined, resting = false) {
  useEffect(() => {
    const value = level ?? "normal";
    document.documentElement.dataset.animation = value;
    if (value !== "normal" || resting) return;
    const stop = paceThemeAnimations();
    return () => {
      stop();
      document.documentElement.dataset.animation = value;
    };
  }, [level, resting]);
}
