import { convertFileSrc } from "@tauri-apps/api/core";
import { useEffect, useState, type CSSProperties } from "react";
import type { PxRect, WallpaperInfo } from "../lib/ipc";

interface Props {
  info: WallpaperInfo;
  label: string;
  monitor: PxRect;
  virtualRect: PxRect;
}

/**
 * Redraws the user's wallpaper under the widgets. Needed in embedded mode,
 * where the canvas covers the real wallpaper. Mirrors Windows' fit modes so
 * the switch is invisible.
 */
export function Wallpaper({ info, label, monitor, virtualRect }: Props) {
  const src = info.path ? `${convertFileSrc(label, "wallpaper")}?v=${info.version}` : null;
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      setNatural({ w: img.naturalWidth, h: img.naturalHeight });
      setLoaded(src);
    };
    img.onerror = () => !cancelled && setLoaded(null);
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  const dpr = window.devicePixelRatio || 1;
  const style: CSSProperties = { backgroundColor: info.color };

  if (src && loaded === src && natural) {
    style.backgroundImage = `url("${src}")`;
    // Image pixels are physical; CSS pixels are scaled by the monitor's DPI.
    const nat = `${natural.w / dpr}px ${natural.h / dpr}px`;
    switch (info.position) {
      case "fill":
        Object.assign(style, { backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" });
        break;
      case "fit":
        Object.assign(style, { backgroundSize: "contain", backgroundPosition: "center", backgroundRepeat: "no-repeat" });
        break;
      case "stretch":
        Object.assign(style, { backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" });
        break;
      case "center":
        Object.assign(style, { backgroundSize: nat, backgroundPosition: "center", backgroundRepeat: "no-repeat" });
        break;
      case "tile":
        Object.assign(style, { backgroundSize: nat, backgroundPosition: "0 0", backgroundRepeat: "repeat" });
        break;
      case "span": {
        // One image covers all monitors; show this monitor's slice of it.
        const scale = Math.max(virtualRect.width / natural.w, virtualRect.height / natural.h);
        const w = natural.w * scale;
        const h = natural.h * scale;
        const offX = (virtualRect.width - w) / 2 - (monitor.x - virtualRect.x);
        const offY = (virtualRect.height - h) / 2 - (monitor.y - virtualRect.y);
        Object.assign(style, {
          backgroundSize: `${w / dpr}px ${h / dpr}px`,
          backgroundPosition: `${offX / dpr}px ${offY / dpr}px`,
          backgroundRepeat: "no-repeat",
        });
        break;
      }
    }
  }

  return <div className="wallpaper" style={style} aria-hidden="true" />;
}
