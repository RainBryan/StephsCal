/**
 * Pretends to be the Rust side so real app pages (the Settings window) run in
 * a normal browser with sample data. Preview and screenshot pages only.
 */
import type { MonitorSummary } from "../lib/ipc";
import type { Settings } from "../settings/schema";
import { SAMPLE_CALENDARS, sampleIcs, samplePhotoUrl } from "./sample";

export interface MockState {
  settings: Settings;
  monitors: MonitorSummary[];
  /** Version offered by the update banner, or null. */
  pendingUpdate?: string | null;
  /** Widget canvases start in edit mode. */
  editMode?: boolean;
  /** Which canvas the page pretends to be. */
  layer?: "back" | "front";
}

export function installTauriMock(state: MockState): void {
  let nextId = 1;
  const synced = Date.now() - 3 * 60_000;
  const handlers: Record<string, (args: Record<string, unknown>) => unknown> = {
    load_settings: () => state.settings,
    save_settings: (a) => void (state.settings = a.value as Settings),
    calendar_data: () =>
      SAMPLE_CALENDARS.map((c) => ({
        id: c.id,
        ics: sampleIcs(c.id),
        status: { id: c.id, lastSuccess: synced, lastAttempt: synced, syncing: false, error: null },
      })),
    list_monitors: () => state.monitors,
    pending_update: () => state.pendingUpdate ?? null,
    placement_status: () => ({ requested: "embedded", effective: "embedded", reason: null }),
    autostart_enabled: () => true,
    check_for_update: () => ({ configured: true, available: false, current: "1.0.0", version: null, notes: null }),
    canvas_info: () => ({
      monitorId: state.monitors[0]?.id ?? "main",
      primary: true,
      monitorIds: state.monitors.map((m) => m.id),
      rect: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
      virtualRect: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
      wallpaper: { path: null, position: "fill", color: "#000000", version: 0 },
      placement: { requested: "embedded", effective: "embedded", reason: null },
      editMode: state.editMode ?? false,
      drawWallpaper: false,
      layer: state.layer ?? "back",
    }),
    windows_region: () => "US",
    list_photos: () => ["lake.jpg", "sunset.jpg", "forest.jpg"],
    pick_photo_folder: () => "C:\\Sample photos",
    // The browser's own eyedropper stands in for the native one (Esc gives null).
    pick_screen_color: async () => {
      const Dropper = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
      if (!Dropper) return "#7fb6e8";
      return new Dropper().open().then((r) => r.sRGBHex, () => null);
    },
    holiday_feeds: () => [],
    // Pretend Google answered: name the calendar after the holiday id in the link.
    add_calendar: (a) => {
      const id = decodeURIComponent(String(a.url).split("/ical/")[1] ?? "").split("#")[0];
      const names: Record<string, string> = { "en.usa": "Holidays in United States", "en.christian": "Christian Holidays", "en.judaism": "Jewish Holidays" };
      return { id: `cal-${nextId++}`, name: names[id] ?? "Holidays", provider: "google" };
    },
    "plugin:event|listen": (a) => {
      const list = (listeners[String(a.event)] ??= []);
      list.push(Number(a.handler));
      return nextId++;
    },
    "plugin:event|unlisten": () => null,
  };
  const w = window as unknown as Record<string, unknown>;
  // Previews can play the Rust side's events: __mockEmit("pause", { widgets: true, pets: true }).
  const callbacks = new Map<number, (e: unknown) => void>();
  const listeners: Record<string, number[]> = {};
  w.__mockEmit = (event: string, payload: unknown) =>
    (listeners[event] ?? []).forEach((id) => callbacks.get(id)?.({ event, id: 0, payload }));
  w.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: "settings" }, currentWebview: { windowLabel: "settings", label: "settings" } },
    transformCallback: (cb?: (e: unknown) => void) => {
      const id = nextId++;
      if (cb) callbacks.set(id, cb);
      return id;
    },
    // Photo frames get placeholder pictures; anything else passes through.
    convertFileSrc: (p: string, protocol?: string) => (protocol === "photo" || protocol === "wpicture" ? samplePhotoUrl(p.split("|").pop() ?? "") : p),
    invoke: async (cmd: string, args: Record<string, unknown> = {}) => {
      const h = handlers[cmd];
      if (h) return h(args);
      // Window controls and anything else: succeed quietly.
      return null;
    },
  };
  w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => undefined };
  // A browser tab can't move or resize itself like a canvas window does.
  w.__STEPHSCAL_PREVIEW__ = true;
}
