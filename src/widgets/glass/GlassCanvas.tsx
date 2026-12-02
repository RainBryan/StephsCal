import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Decor } from "../../settings/schema";
import { pictureUrl } from "../decor/Decor";
import { SAMPLE_WALLPAPER } from "./sampleWallpaper";
import { BackdropContext, type Backdrop } from "./Backdrop";
import { glassRender, pictureRect, shaderParams } from "./compose";
import { drawGlass, glassShaderAvailable } from "./glassGL";
import { LiquidGlass, type GlassLook } from "./LiquidGlass";

/** One scratch canvas for composing what's behind a widget (used synchronously). */
let scratch: HTMLCanvasElement | null = null;
const scratchOf = (w: number, h: number) => {
  scratch ??= document.createElement("canvas");
  if (scratch.width !== w) scratch.width = w;
  if (scratch.height !== h) scratch.height = h;
  return scratch;
};

/** An image WebGL may use (loaded with CORS); null until it has loaded. */
function useCorsImage(url: string | null): HTMLImageElement | null {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!url) return setImg(null);
    let cancelled = false;
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => !cancelled && setImg(el);
    el.onerror = () => !cancelled && setImg(null);
    el.src = url;
    return () => {
      cancelled = true;
    };
  }, [url]);
  return img;
}

interface Props {
  /** The widget's box on its monitor (CSS px). */
  rect: { x: number; y: number; width: number; height: number };
  look: GlassLook;
  /** The widget's own picture to look through (Look -> Picture), if any. */
  picture?: Decor;
  /** Clear glass only: the rim and its light, see-through (nothing behind is drawn). */
  clear?: boolean;
}

/**
 * Liquid glass drawn by the shader (glassGL.ts): composes the wallpaper
 * behind the widget and its own picture at the widget's size, then lets the
 * shader bend, frost, fringe and light it. Redraws only when something it
 * shows changes.
 */
export function GlassCanvas({ rect, look, picture, clear: onlyClear = false }: Props) {
  const backdrop = useContext(BackdropContext);
  const ref = useRef<HTMLCanvasElement>(null);
  // "?glass" asks again with CORS (an earlier plain load may be cached without it).
  const img = useCorsImage(picture?.image ? `${pictureUrl(picture.image)}?glass` : null);
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  const p = shaderParams(look.appearance, look.scale, look.radius);
  const key = [w, h, rect.x, rect.y, onlyClear, JSON.stringify(p), picture?.imageFit, picture?.imageX, picture?.imageY, picture?.imageZoom, picture?.imageOpacity].join("|");

  useLayoutEffect(() => {
    const target = ref.current;
    if (!target) return;
    const src = scratchOf(w, h);
    const ctx = src.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const bg = onlyClear ? undefined : backdrop?.image;
    if (bg && backdrop) {
      const k = bg.width / backdrop.width;
      ctx.drawImage(bg, rect.x * k, rect.y * k, rect.width * k, rect.height * k, 0, 0, w, h);
    }
    if (picture && img && !onlyClear) {
      const r = pictureRect(picture, { w: img.naturalWidth, h: img.naturalHeight }, w, h);
      ctx.globalAlpha = picture.imageOpacity / 100;
      ctx.drawImage(img, r.x, r.y, r.w, r.h);
      ctx.globalAlpha = 1;
    }
    // Nothing to bend (a live wallpaper shows through instead): clear glass.
    const clear = onlyClear || (!(bg && backdrop) && !(picture && img));
    if (!drawGlass(target, src, p, dpr, clear)) {
      // No shader (GPU unavailable): show what's behind, unbent.
      const out = target.getContext("2d");
      out?.clearRect(0, 0, w, h);
      out?.drawImage(src, 0, 0);
    }
    // `key` covers the numbers; the backdrop and picture by identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, backdrop, img]);

  return <canvas ref={ref} className="liquid-glass" width={w} height={h} style={{ width: rect.width, height: rect.height, borderRadius: look.radius }} aria-hidden="true" />;
}

/**
 * Liquid glass over the sample wallpaper (or `wallpaper`), for previews: a
 * widget at `rect` in a `box`-sized area whose background is that picture
 * stretched to fit.
 */
export function SampleGlass({ rect, box, look, wallpaper }: { rect: Props["rect"]; box: { width: number; height: number }; look: GlassLook; wallpaper?: string }) {
  const backdrop = useSampleBackdrop(box.width, box.height, wallpaper);
  if (!backdrop) return null;
  const r = glassRender(look.appearance.glassStyle, glassShaderAvailable(), true, false);
  return (
    <BackdropContext.Provider value={backdrop}>
      {r.wallpaper === "shader" && <GlassCanvas rect={rect} look={look} />}
      {r.wallpaper === "svg" && <LiquidGlass rect={rect} look={look} />}
      {r.wallpaper === "clear" && <GlassCanvas rect={rect} look={look} clear />}
    </BackdropContext.Provider>
  );
}

const samples = new Map<string, Promise<HTMLImageElement>>();

/** The sample wallpaper (or `src`) as a backdrop for a `width` x `height` box (previews), once it has loaded. */
export function useSampleBackdrop(width: number, height: number, src = SAMPLE_WALLPAPER): Backdrop | null {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let sample = samples.get(src);
    if (!sample) {
      sample = new Promise((resolve) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.src = src;
      });
      samples.set(src, sample);
    }
    let cancelled = false;
    void sample.then((el) => !cancelled && setImage(el));
    return () => {
      cancelled = true;
    };
  }, [src]);
  return image && width > 0 && height > 0 ? { url: image.src, image, width, height } : null;
}
