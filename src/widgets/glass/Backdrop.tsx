import { convertFileSrc } from "@tauri-apps/api/core";
import { createContext, useEffect, useRef, useState } from "react";
import type { PxRect, WallpaperInfo } from "../../lib/ipc";
import { wallpaperRect } from "../../canvas/wallpaperFit";

/**
 * The wallpaper behind this canvas, drawn once into a small picture that
 * liquid glass widgets bend and frost. Widget windows are see-through, so the
 * browser itself has nothing behind a widget to bend: this copy stands in for
 * it. Sizes are the monitor's CSS px.
 */
export interface Backdrop {
  url: string;
  /** The same picture, ready to draw (the shader composes from it). */
  image?: HTMLCanvasElement | HTMLImageElement;
  width: number;
  height: number;
}

export const BackdropContext = createContext<Backdrop | null>(null);

/** Glass is blurred and bent, so a copy this wide is plenty and keeps memory low. */
const MAX_WIDTH = 1920;

declare global {
  interface Window {
    /** Previews: a sample wallpaper picture instead of the user's. */
    __STEPHSCAL_PREVIEW_WALLPAPER__?: string;
  }
}

/**
 * Builds the backdrop for one canvas while `enabled` (a liquid glass widget is
 * showing). Returns null without a wallpaper picture, or while a live
 * wallpaper app is drawing the desktop (the picture may not match) unless
 * `withLive` (Appearance -> Use with a live wallpaper).
 */
export function useBackdrop(info: WallpaperInfo | null, label: string, monitor: PxRect, virtualRect: PxRect, enabled: boolean, withLive = false): Backdrop | null {
  const [backdrop, setBackdrop] = useState<Backdrop | null>(null);
  // The picture showing now; freed once a new one replaces it (no flash in between).
  const shown = useRef<string | null>(null);
  const show = (next: Backdrop | null) => {
    const old = shown.current;
    shown.current = next?.url ?? null;
    setBackdrop(next);
    if (old && old !== shown.current) URL.revokeObjectURL(old);
  };
  useEffect(() => () => show(null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const preview = typeof window !== "undefined" ? window.__STEPHSCAL_PREVIEW_WALLPAPER__ : undefined;
  const src = !enabled || !info || (info.live && !withLive) ? null : preview ?? (info.path ? `${convertFileSrc(label, "wallpaper")}?v=${info.version}` : null);
  const key = src ? `${src}|${info?.position}|${info?.color}|${monitor.x},${monitor.y},${monitor.width},${monitor.height}|${virtualRect.width},${virtualRect.height}` : null;

  useEffect(() => {
    if (!src || !info) {
      show(null);
      return;
    }
    let cancelled = false;
    const dpr = window.devicePixelRatio || 1;
    const cssW = monitor.width / dpr;
    const cssH = monitor.height / dpr;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const k = Math.min(1, MAX_WIDTH / monitor.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(monitor.width * k));
      canvas.height = Math.max(1, Math.round(monitor.height * k));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = info.color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(k, k);
      const d = wallpaperRect(info.position, { w: img.naturalWidth, h: img.naturalHeight }, monitor, virtualRect);
      if (d.tile) {
        for (let y = 0; y < monitor.height; y += d.h) for (let x = 0; x < monitor.width; x += d.w) ctx.drawImage(img, x, y, d.w, d.h);
      } else {
        ctx.drawImage(img, d.x, d.y, d.w, d.h);
      }
      try {
        canvas.toBlob(
          (blob) => {
            if (cancelled || !blob) return;
            show({ url: URL.createObjectURL(blob), image: canvas, width: cssW, height: cssH });
          },
          "image/jpeg",
          0.92,
        );
      } catch {
        // A picture the canvas can't read back: glass stays classic.
        show(null);
      }
    };
    img.onerror = () => !cancelled && show(null);
    img.src = src;
    return () => {
      cancelled = true;
    };
    // `key` covers everything the picture depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return src ? backdrop : null;
}
