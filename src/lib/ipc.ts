/** Typed wrappers around the Rust commands and events (see src-tauri/src/lib.rs). */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";

export interface PxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type WallpaperPosition = "center" | "tile" | "stretch" | "fit" | "fill" | "span";

export interface WallpaperInfo {
  path: string | null;
  /** A live-wallpaper app is drawing the desktop, so `path` isn't what's on screen. */
  live?: boolean;
  position: WallpaperPosition;
  color: string;
  version: number;
}

export interface PlacementStatus {
  requested: "embedded" | "floating";
  effective: "embedded" | "floating";
  reason: string | null;
}

export interface CanvasInfo {
  monitorId: string;
  primary: boolean;
  monitorIds: string[];
  rect: PxRect;
  virtualRect: PxRect;
  wallpaper: WallpaperInfo;
  placement: PlacementStatus;
  editMode: boolean;
  drawWallpaper: boolean;
  /** "back" = behind the icons; "front" = interactive widgets above them. */
  layer: "back" | "front";
}

export interface MonitorSummary {
  id: string;
  primary: boolean;
  width: number;
  height: number;
  x: number;
  y: number;
  /** Windows display scale (1.5 = 150%). Widget positions are in pixels / scale. */
  scale: number;
}

export interface CalendarStatus {
  id: string;
  lastSuccess: number | null;
  lastAttempt: number | null;
  syncing: boolean;
  error: string | null;
}

export interface CalendarData {
  id: string;
  ics: string | null;
  status: CalendarStatus;
}

export interface NewCalendar {
  id: string;
  name: string | null;
  provider: "google" | "outlook" | "ics";
}

export interface UpdateInfo {
  configured: boolean;
  available: boolean;
  current: string;
  version: string | null;
  notes: string | null;
}

export const ipc = {
  loadSettings: () => invoke<unknown | null>("load_settings"),
  saveSettings: (value: unknown) => invoke<void>("save_settings", { value }),
  canvasInfo: () => invoke<CanvasInfo>("canvas_info"),
  setEditMode: (on: boolean) => invoke<void>("set_edit_mode", { on }),
  /** Clickable areas, and areas (around pets) where the canvas wants `pointer` events. */
  reportHitRects: (rects: PxRect[], watch: PxRect[] = []) => invoke<void>("report_hit_rects", { rects, watch }),
  /** A front canvas covers only this part of its monitor (physical px), or all of it (null). */
  setFrontRegion: (region: PxRect | null) => invoke<void>("set_front_region", { region }),
  showSettings: () => invoke<void>("show_settings"),
  // Calendar links go straight to Rust and are never kept in the webview.
  addCalendar: (url: string) => invoke<NewCalendar>("add_calendar", { url }),
  updateCalendarLink: (id: string, url: string) => invoke<void>("update_calendar_link", { id, url }),
  removeCalendar: (id: string) => invoke<void>("remove_calendar", { id }),
  refreshCalendars: (ids?: string[]) => invoke<void>("refresh_calendars", { ids: ids ?? null }),
  calendarData: () => invoke<CalendarData[]>("calendar_data"),
  listMonitors: () => invoke<MonitorSummary[]>("list_monitors"),
  /** Version found by the last update check, without going online. */
  pendingUpdate: () => invoke<string | null>("pending_update"),
  setEditHotkey: (shortcut: string) => invoke<void>("set_edit_hotkey", { shortcut }),
  setEditHotkeyEnabled: (enabled: boolean) => invoke<void>("set_edit_hotkey_enabled", { enabled }),
  /** Opens a save dialog and writes the file; false if cancelled. */
  exportSettings: (contents: string, kind?: "theme") => invoke<boolean>("export_settings", { contents, kind: kind ?? null }),
  /** Opens a file picker; null if cancelled. */
  importSettings: (kind?: "theme") => invoke<string | null>("import_settings", { kind: kind ?? null }),
  autostartEnabled: () => invoke<boolean>("autostart_enabled"),
  placementStatus: () => invoke<PlacementStatus>("placement_status"),
  checkForUpdate: () => invoke<UpdateInfo>("check_for_update"),
  /** Installs and restarts the app on success. */
  installUpdate: () => invoke<void>("install_update"),
  /** Opens Windows' folder picker for a Photo frame widget; null if cancelled. */
  pickPhotoFolder: () => invoke<string | null>("pick_photo_folder"),
  /** Picks a picture for a widget's background; returns the name of StephsCal's copy. */
  pickWidgetPicture: (sticker = false) => invoke<string | null>("pick_widget_picture", { sticker }),
  /** Lets the user pick a color anywhere on the screen ("#rrggbb"); null if they press Esc. */
  pickScreenColor: (hint: string) => invoke<string | null>("pick_screen_color", { hint }),
  /** Deletes picture copies nothing uses any more (after removing one of your stickers). */
  prunePictures: () => invoke<void>("prune_pictures"),
  /** Picture file names in a Photo frame widget's folder. */
  listPhotos: (folder: string) => invoke<string[]>("list_photos", { folder }),
  /** Country set in Windows ("US"), or null. */
  windowsRegion: () => invoke<string | null>("windows_region"),
  /** Calendars that are Google holiday calendars, with their public holiday id. */
  holidayFeeds: () => invoke<Array<{ id: string; holiday: string }>>("holiday_feeds"),
  /** Opens an event in Google Calendar or Outlook, bringing the browser to the front. */
  openEventLink: (url: string) => invoke<void>("open_event_link", { url }),
};

/** Events are app-wide except `wallpaper-changed`, `pointer` and `pause`, which target one canvas. */
export function on<T>(event: string, handler: (payload: T) => void): Promise<UnlistenFn> {
  if (event === "wallpaper-changed" || event === "pointer" || event === "pause") {
    return getCurrentWebviewWindow().listen<T>(event, (e) => handler(e.payload));
  }
  return listen<T>(event, (e) => handler(e.payload));
}

export const windowLabel = () => getCurrentWebviewWindow().label;
