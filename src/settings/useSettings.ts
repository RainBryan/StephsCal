import { useCallback, useEffect, useRef, useState } from "react";
import { ipc, on } from "../lib/ipc";
import { migrate, type Settings } from "./schema";

/**
 * Live settings document shared by every window. `update` applies a change
 * locally right away and persists it; other windows get it through the
 * `settings-changed` event.
 */
export function useSettings(): [Settings | null, (change: (s: Settings) => Settings) => Promise<void>] {
  const [settings, setSettings] = useState<Settings | null>(null);
  const latest = useRef<Settings | null>(null);
  latest.current = settings;

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;
    ipc
      .loadSettings()
      .then((raw) => !disposed && setSettings(migrate(raw)))
      .catch((e) => console.error("couldn't load settings", e));
    on<unknown>("settings-changed", (v) => setSettings(migrate(v))).then((u) => (disposed ? u() : (unlisten = u)));
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const update = useCallback(async (change: (s: Settings) => Settings) => {
    const base = latest.current;
    if (!base) return;
    const next = change(base);
    latest.current = next;
    setSettings(next);
    await ipc.saveSettings(next);
  }, []);

  return [settings, update];
}
