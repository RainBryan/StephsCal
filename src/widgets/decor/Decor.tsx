/**
 * A widget's own look (Decor, set in the editor's Look panel): a picture
 * behind its content, a frame around it and stickers on it. The frame draws
 * these around the scaled content, in screen pixels.
 */
import { convertFileSrc } from "@tauri-apps/api/core";
import type { Decor, StickerSpot } from "../../settings/schema";
import { FrameArt } from "./frames";
import { isSticker, stickerStyle, twinkles } from "./stickers";
import { GlassLens, GlassRim, type GlassLook } from "../glass/LiquidGlass";

/** URL of a picture StephsCal copied in (served by the `wpicture` scheme). */
export const pictureUrl = (name: string) => convertFileSrc(name, "wpicture");

/** Base size of small, medium and large stickers (times the widget's scale). */
export const STICKER_SIZES = [40, 56, 72] as const;

const SPOT_AT: Record<StickerSpot, [number, number]> = {
  "top-left": [0, 0],
  top: [50, 0],
  "top-right": [100, 0],
  left: [0, 50],
  right: [100, 50],
  "bottom-left": [0, 100],
  bottom: [50, 100],
  "bottom-right": [100, 100],
};

/**
 * Behind the content, over the widget's own background: the picture, filling
 * or fitting the widget, moved and sized as set (X/Y pick which part shows),
 * at its own opacity so text stays readable.
 */
export function DecorBack({ decor, glass }: { decor: Decor; glass?: GlassLook }) {
  if (!decor.image) return null;
  const at = `${decor.imageX}% ${decor.imageY}%`;
  const img = (
      <img
        src={pictureUrl(decor.image)}
        alt=""
        draggable={false}
        style={{
          objectFit: decor.imageFit === "fit" ? "contain" : "cover",
          objectPosition: at,
          transform: decor.imageZoom !== 100 ? `scale(${decor.imageZoom / 100})` : undefined,
          transformOrigin: at,
          opacity: decor.imageOpacity / 100,
        }}
      />
  );
  // Liquid glass bends and frosts the picture too, and puts its rim over it.
  return (
    <div className="widget-picture" aria-hidden>
      {glass ? <GlassLens look={glass}>{img}</GlassLens> : img}
      {glass && <GlassRim look={glass} />}
    </div>
  );
}

/** Over the content: the frame, then the stickers. */
export function DecorFront({ decor, width, height, scale, accent, radius }: { decor: Decor; width: number; height: number; scale: number; accent: string; radius: number }) {
  const stickers = decor.stickers.filter((st) => isSticker(st.kind));
  return (
    <>
      <FrameArt frame={decor.frame} color={decor.frameColor || accent} w={width} h={height} scale={scale} radius={radius} edges={decor.frameEdges} />
      {stickers.map((st, i) => {
        const size = Math.round((STICKER_SIZES[st.size - 1] ?? STICKER_SIZES[1]) * scale);
        const [x, y] = SPOT_AT[st.spot];
        return (
          <span
            key={`${st.kind}-${st.spot}-${i}`}
            className={`widget-sticker${twinkles(st.kind) ? " twinkle" : ""}`}
            aria-hidden
            style={{ ...stickerStyle(st.kind, size), left: `${x}%`, top: `${y}%`, animationDelay: `${(i * 0.37) % 2}s`, ["--rot" as string]: `${st.rotate ?? 0}deg` }}
          />
        );
      })}
    </>
  );
}

/** Whether a widget's decor reaches past its edges (so it mustn't clip). */
export const decorReachesOut = (d: Decor) => d.frame !== "none" || d.stickers.length > 0;
