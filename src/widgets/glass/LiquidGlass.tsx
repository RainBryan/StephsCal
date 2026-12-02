import { useContext, useId, useMemo, type CSSProperties, type ReactNode } from "react";
import type { Settings } from "../../settings/schema";
import { BackdropContext } from "./Backdrop";
import { displacementMap, GLASS_PAD, glassParams } from "./lens";

/** Maps by size, so moving a widget or several the same size reuse one. */
const maps = new Map<string, string>();

function mapUrl(w: number, h: number, radius: number, pad: number): string {
  const key = `${w}x${h}r${Math.round(radius)}p${pad}`;
  let url = maps.get(key);
  if (!url) {
    const data = displacementMap(w, h, radius, pad);
    const canvas = document.createElement("canvas");
    canvas.width = w + pad * 2;
    canvas.height = h + pad * 2;
    canvas.getContext("2d")?.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, canvas.width, canvas.height), 0, 0);
    url = canvas.toDataURL();
    if (maps.size > 40) maps.clear();
    maps.set(key, url);
  }
  return url;
}

export interface GlassLook {
  /** The widget's size, CSS px. */
  width: number;
  height: number;
  radius: number;
  scale: number;
  appearance: Settings["appearance"];
}

/**
 * The liquid glass SVG filter for a `width` x `height` box padded by `pad`:
 * frost (blur), a little extra color, then the rim bent inward by the lens
 * map, three times at slightly different strengths for the color fringe.
 * Use it as `filter: url(#id)` on an element the size of the padded box.
 */
function GlassFilter({ id, look, pad }: { id: string; look: GlassLook; pad: number }) {
  const w = Math.round(look.width);
  const h = Math.round(look.height);
  const fw = w + pad * 2;
  const fh = h + pad * 2;
  const map = useMemo(() => mapUrl(w, h, look.radius, pad), [w, h, look.radius, pad]);
  const p = glassParams(look.appearance, look.scale);
  const fringe = p.scale[0] !== p.scale[2];
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <filter id={id} x="0" y="0" width={fw} height={fh} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation={p.blur} edgeMode="duplicate" result="frost" />
        <feColorMatrix in="frost" type="saturate" values="1.25" result="vivid" />
        <feImage href={map} x="0" y="0" width={fw} height={fh} preserveAspectRatio="none" result="map" />
        {fringe ? (
          <>
            <feDisplacementMap in="vivid" in2="map" scale={p.scale[0]} xChannelSelector="R" yChannelSelector="G" result="dr" />
            <feDisplacementMap in="vivid" in2="map" scale={p.scale[1]} xChannelSelector="R" yChannelSelector="G" result="dg" />
            <feDisplacementMap in="vivid" in2="map" scale={p.scale[2]} xChannelSelector="R" yChannelSelector="G" result="db" />
            <feColorMatrix in="dr" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
            <feColorMatrix in="dg" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
            <feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
            <feBlend in="r" in2="g" mode="screen" result="rg" />
            <feBlend in="rg" in2="b" mode="screen" />
          </>
        ) : (
          <feDisplacementMap in="vivid" in2="map" scale={p.scale[0]} xChannelSelector="R" yChannelSelector="G" />
        )}
      </filter>
    </svg>
  );
}

const useFilterId = () => `lg${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

/** The light rim and soft tint over liquid glass, drawn above the bent picture. */
export function GlassRim({ look }: { look: GlassLook }) {
  const { radius, scale } = look;
  const p = glassParams(look.appearance, scale);
  const s = p.shine;
  const px = Math.max(1, scale);
  const style: CSSProperties = {
    borderRadius: radius,
    background: `linear-gradient(180deg, rgba(255,255,255,${0.16 * s}) 0%, rgba(255,255,255,0) 38%), rgba(255,255,255,${p.tint})`,
    boxShadow: [
      `inset 0 ${px}px 0 rgba(255,255,255,${0.8 * s})`,
      `inset 0 -${px}px 0 rgba(255,255,255,${0.3 * s})`,
      `inset ${px}px 0 0 rgba(255,255,255,${0.4 * s})`,
      `inset -${px}px 0 0 rgba(255,255,255,${0.4 * s})`,
      `inset 0 0 ${Math.round(18 * scale)}px rgba(255,255,255,${0.22 * s})`,
    ].join(", "),
  };
  return <div className="liquid-glass-rim" aria-hidden="true" style={style} />;
}

/**
 * The Glass theme's liquid glass over the wallpaper: the piece of wallpaper
 * behind the widget, bent at the rounded edges, frosted and fringed with
 * color, with a light rim (unless `rim` is false: a picture on the widget
 * draws its own). Drawn under the widget's content; costs nothing until the
 * widget moves, resizes or the wallpaper changes.
 */
export function LiquidGlass({ rect, look, rim = true }: { rect: { x: number; y: number }; look: GlassLook; rim?: boolean }) {
  const backdrop = useContext(BackdropContext);
  const id = useFilterId();
  if (!backdrop) return null;
  const copy: CSSProperties = {
    position: "absolute",
    left: -GLASS_PAD,
    top: -GLASS_PAD,
    width: Math.round(look.width) + GLASS_PAD * 2,
    height: Math.round(look.height) + GLASS_PAD * 2,
    backgroundImage: `url("${backdrop.url}")`,
    backgroundSize: `${backdrop.width}px ${backdrop.height}px`,
    backgroundPosition: `${-(rect.x - GLASS_PAD)}px ${-(rect.y - GLASS_PAD)}px`,
    backgroundRepeat: "no-repeat",
    filter: `url(#${id})`,
    willChange: "transform",
  };
  return (
    <div className="liquid-glass" aria-hidden="true" style={{ borderRadius: look.radius }}>
      <GlassFilter id={id} look={look} pad={GLASS_PAD} />
      <div style={copy} />
      {rim && <GlassRim look={look} />}
    </div>
  );
}

/**
 * Liquid glass over the widget's own picture (Look -> Picture): the picture
 * is bent at the rim, frosted and fringed the same way, so a Glass widget
 * with a photo still looks like glass, wallpaper or not.
 */
export function GlassLens({ look, children }: { look: GlassLook; children: ReactNode }) {
  const id = useFilterId();
  return (
    <>
      <GlassFilter id={id} look={look} pad={0} />
      <div className="glass-lens" style={{ filter: `url(#${id})`, willChange: "transform" }}>
        {children}
      </div>
    </>
  );
}
