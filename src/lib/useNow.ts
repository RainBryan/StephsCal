import { useEffect, useState } from "react";
import { usePause } from "./pause";

/**
 * Current time, re-rendered on the next tick boundary (e.g. exactly at each
 * second or minute) rather than drifting with setInterval. While the canvas
 * is paused (nobody can see it) it stops ticking, and catches up at once when
 * it's back.
 */
export function useNow(stepMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  const { widgets: paused } = usePause();
  useEffect(() => {
    if (paused) return;
    let timer: number;
    const schedule = () => {
      const delay = stepMs - (Date.now() % stepMs) + 5;
      timer = window.setTimeout(() => {
        setNow(new Date());
        schedule();
      }, delay);
    };
    setNow(new Date());
    schedule();
    return () => window.clearTimeout(timer);
  }, [stepMs, paused]);
  return now;
}
