/**
 * Ribbon and lace frames for widgets, drawn in code (original designs) so
 * they stay sharp at every widget size and take any color. Each frame is an
 * SVG laid over the widget in screen pixels, reaching a little past its edges.
 */
import { msg } from "../../i18n";
import type { ReactNode } from "react";
import { EDGE_FRAMES, type FrameEdge, type FrameStyle } from "../../settings/schema";

/** Mixes two #rrggbb colors; t = 0 gives a, 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p: number, shift: number) => (p >> shift) & 255;
  const c = (shift: number) => Math.round(ch(pa, shift) + (ch(pb, shift) - ch(pa, shift)) * t);
  return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, "0")}`;
}

export const FRAME_LABELS: Record<FrameStyle, string> = {
  none: msg("None"),
  ribbon: msg("Ribbon and bow"),
  lace: msg("Lace"),
  hearts: msg("Heart lace"),
  garland: msg("Bow garland"),
  clouds: msg("Clouds"),
  stitch: msg("Stitches and bows"),
  pixel: msg("Pixel hearts"),
};

/** How far past the widget's edges a frame reaches, in base px (times the scale). */
export const FRAME_REACH = 30;

interface Colors {
  main: string;
  dark: string;
  light: string;
}

/** A bow centered on its knot at (x, y), about 64 x 56 units, scaled by k. */
function Bow({ x, y, k, c, w, turn = 0 }: { x: number; y: number; k: number; c: Colors; w: number; turn?: number }) {
  const loop = "M0 0 C -6 -14 -30 -22 -32 -6 C -33 6 -14 10 0 0 Z";
  const shade = "M -4 -1 C -10 -8 -24 -13 -27 -5 C -27 1 -15 3 -4 -1 Z";
  const tail = "M -3 3 C -6 10 -11 18 -16 27 L -9 24.5 L -6 31 C -2 21 0 12 2 4 Z";
  const line = { stroke: c.dark, strokeWidth: w, vectorEffect: "non-scaling-stroke" as const, strokeLinejoin: "round" as const };
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${k})`}>
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d={tail} fill={c.main} {...line} />
          <path d={loop} fill={c.main} {...line} />
          <path d={shade} fill={c.dark} opacity={0.22} />
          <path d="M -9 -9 C -14 -13 -22 -14 -25 -9" fill="none" stroke={c.light} strokeWidth={w * 0.9} vectorEffect="non-scaling-stroke" strokeLinecap="round" opacity={0.8} />
        </g>
      ))}
      <rect x={-5.5} y={-6.5} width={11} height={13} rx={4.5} fill={c.main} {...line} />
      <path d="M -2.5 -3.5 L 1.5 -3.5" stroke={c.light} strokeWidth={w * 0.9} vectorEffect="non-scaling-stroke" strokeLinecap="round" opacity={0.8} />
    </g>
  );
}

/** A heart centered at (x, y), `size` across. */
const heart = (x: number, y: number, size: number) => {
  const s = size;
  return `M ${x} ${y + 0.35 * s} C ${x - 0.1 * s} ${y + 0.25 * s} ${x - 0.5 * s} ${y} ${x - 0.5 * s} ${y - 0.22 * s} C ${x - 0.5 * s} ${y - 0.45 * s} ${x - 0.2 * s} ${y - 0.55 * s} ${x} ${y - 0.32 * s} C ${x + 0.2 * s} ${y - 0.55 * s} ${x + 0.5 * s} ${y - 0.45 * s} ${x + 0.5 * s} ${y - 0.22 * s} C ${x + 0.5 * s} ${y} ${x + 0.1 * s} ${y + 0.25 * s} ${x} ${y + 0.35 * s} Z`;
};

/** Scallops along y = 0 from x = 0 to `w`, bulging up (`-1`) or down (`1`). */
function scallops(w: number, r: number, dir: 1 | -1): { d: string; centers: number[] } {
  const n = Math.max(3, Math.round(w / (2 * r)));
  const step = w / n;
  const rr = step / 2;
  let d = `M 0 0`;
  const centers: number[] = [];
  for (let i = 0; i < n; i++) {
    d += ` A ${rr} ${rr} 0 0 ${dir === -1 ? 1 : 0} ${(i + 1) * step} 0`;
    centers.push(i * step + rr);
  }
  return { d: `${d} Z`, centers };
}

/**
 * Edge pieces are drawn along one edge, x from 0 to `w`, with the outside
 * at -y; `along` turns them onto each edge (clockwise: top, right, bottom,
 * left, so each runs from its start corner to its end corner). `turn` keeps
 * hearts and bows upright on the sides. Where an end meets another picked
 * edge (`joinStart` / `joinEnd`) the piece stops short and one corner piece
 * joins the two; a free end stops before the widget's rounded corner with a
 * neat finish.
 */
interface EdgeProps {
  w: number;
  s: number;
  c: Colors;
  turn: number;
  joinStart: boolean;
  joinEnd: boolean;
  /** The widget's corner radius (screen px). */
  radius: number;
}

/** Where a piece starts and stops along its edge. */
const span = (p: EdgeProps, join: number, free: number) => {
  const a = p.joinStart ? join : free;
  const b = p.w - (p.joinEnd ? join : free);
  return { a, b, len: Math.max(0, b - a) };
};

/** A free end clears the rounded corner. */
const freeEnd = (p: EdgeProps, min: number) => Math.max(min, p.radius * 0.75);

/** Lace along an edge. */
function LaceEdge(p: EdgeProps) {
  const { s, c } = p;
  const { a, b, len } = span(p, 10 * s, freeEnd(p, 5 * s));
  if (len < 20 * s) return null;
  const { d, centers } = scallops(len, 7 * s, -1);
  const rr = len / centers.length / 2;
  return (
    <g>
      <g transform={`translate(${a} 0)`}>
        <rect x={0} y={-1} width={len} height={6 * s} fill="#ffffff" opacity={0.92} />
        <path d={d} fill="#ffffff" opacity={0.95} stroke={c.main} strokeWidth={1.2 * s} />
        {centers.map((x) => (
          <circle key={x} cx={x} cy={-rr * 0.45} r={rr * 0.26} fill={c.main} opacity={0.6} />
        ))}
        <line x1={0} y1={6 * s} x2={len} y2={6 * s} stroke={c.main} strokeWidth={1.2 * s} />
        <line x1={2 * s} y1={3 * s} x2={len - 2 * s} y2={3 * s} stroke={c.main} strokeWidth={1.4 * s} strokeDasharray={`${1.6 * s} ${3 * s}`} strokeLinecap="round" opacity={0.75} />
      </g>
      {/* Free ends: a little bead. */}
      {!p.joinStart && <circle cx={a} cy={2.6 * s} r={3.2 * s} fill="#ffffff" stroke={c.main} strokeWidth={1.2 * s} />}
      {!p.joinEnd && <circle cx={b} cy={2.6 * s} r={3.2 * s} fill="#ffffff" stroke={c.main} strokeWidth={1.2 * s} />}
    </g>
  );
}

/** Where two lace edges meet: a lace rosette. */
function LaceRosette({ x, y, s, c }: { x: number; y: number; s: number; c: Colors }) {
  const ring = 8.6 * s;
  const petals = 10;
  return (
    <g>
      {Array.from({ length: petals }, (_, i) => {
        const t = (i / petals) * Math.PI * 2;
        return <circle key={`p${i}`} cx={x + ring * Math.cos(t)} cy={y + ring * Math.sin(t)} r={3.8 * s} fill="#ffffff" stroke={c.main} strokeWidth={1.2 * s} />;
      })}
      <circle cx={x} cy={y} r={ring} fill="#ffffff" stroke={c.main} strokeWidth={1.2 * s} />
      {Array.from({ length: 6 }, (_, i) => {
        const t = (i / 6) * Math.PI * 2;
        return <circle key={`h${i}`} cx={x + 5 * s * Math.cos(t)} cy={y + 5 * s * Math.sin(t)} r={1.2 * s} fill={c.main} opacity={0.6} />;
      })}
      <circle cx={x} cy={y} r={2.2 * s} fill={c.main} opacity={0.75} />
    </g>
  );
}

/** A band with heart eyelets and small scallops on its inner side, along an edge. */
function HeartEdge(p: EdgeProps) {
  const { s, c, turn } = p;
  const band = 15 * s;
  // Joined ends stop exactly at the corner tile; free ends round off before the corner.
  const { a, b, len } = span(p, band / 2, freeEnd(p, band / 2));
  if (len < band) return null;
  const { d } = scallops(len, 4 * s, 1);
  const n = Math.max(2, Math.round(len / (22 * s)));
  const left = p.joinStart ? 0 : band / 2;
  const right = p.joinEnd ? 0 : band / 2;
  return (
    <g>
      <g transform={`translate(${a} ${band / 2})`}>
        <path d={d} fill={c.light} stroke={c.main} strokeWidth={1 * s} />
      </g>
      {/* The band, with rounded free ends. */}
      <path
        d={`M ${a + left} ${-band / 2} H ${b - right} ${right ? `A ${band / 2} ${band / 2} 0 0 1 ${b - right} ${band / 2}` : `V ${band / 2}`} H ${a + left} ${left ? `A ${band / 2} ${band / 2} 0 0 1 ${a + left} ${-band / 2}` : `V ${-band / 2}`} Z`}
        fill={c.main}
        stroke={c.dark}
        strokeWidth={0.8 * s}
      />
      {Array.from({ length: n }, (_, i) => {
        const x = a + left + ((i + 0.5) * (len - left - right)) / n;
        return <path key={i} d={heart(x, 0.6 * s, 8.5 * s)} transform={`rotate(${-turn} ${x} 0)`} fill="#ffffff" opacity={0.95} />;
      })}
    </g>
  );
}

/** Where two heart bands meet: a square tile with a heart. */
function HeartTile({ x, y, s, c }: { x: number; y: number; s: number; c: Colors }) {
  const band = 15 * s;
  return (
    <g>
      <rect x={x - band / 2} y={y - band / 2} width={band} height={band} rx={3 * s} fill={c.main} stroke={c.dark} strokeWidth={0.8 * s} />
      <path d={heart(x, y + 0.6 * s, 9.5 * s)} fill="#ffffff" />
    </g>
  );
}

/** Pearls hanging between bows along an edge. Joined ends leave their bow to the corner. */
function Garland(p: EdgeProps) {
  const { s, c, turn } = p;
  const inset = 2 * s;
  const { a, len } = span(p, inset, Math.max(10 * s, p.radius * 0.6));
  if (len < 40 * s) return null;
  const n = Math.max(1, Math.round(len / (95 * s)));
  const xs = Array.from({ length: n + 1 }, (_, i) => a + (i * len) / n);
  const pearls: ReactNode[] = [];
  xs.slice(0, -1).forEach((x0, i) => {
    const x1 = xs[i + 1];
    const sag = 13 * s;
    const count = Math.max(4, Math.round((x1 - x0) / (6.2 * s)));
    for (let j = 1; j < count; j++) {
      const t = j / count;
      const x = x0 + (x1 - x0) * t;
      const y = 3 * s + 4 * sag * t * (1 - t);
      pearls.push(<circle key={`${i}-${j}`} cx={x} cy={y} r={2.3 * s} fill="#ffffff" stroke={c.main} strokeWidth={0.9 * s} />);
    }
  });
  const bows = xs.filter((_, i) => !(i === 0 && p.joinStart) && !(i === xs.length - 1 && p.joinEnd));
  return (
    <g>
      {pearls}
      {bows.map((x) => (
        <Bow key={x} x={x} y={2 * s} k={0.42 * s} c={c} w={1.1 * s} turn={-turn} />
      ))}
    </g>
  );
}

function Cloud({ x, y, k, c, s }: { x: number; y: number; k: number; c: Colors; s: number }) {
  const puffs: Array<[number, number, number]> = [
    [0, 0, 14],
    [-16, 4, 10],
    [16, 4, 11],
    [-6, -8, 10],
    [8, -9, 11],
    [27, 8, 7],
    [-27, 8, 7],
  ];
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      {puffs.map(([px, py, r], i) => (
        <circle key={`o${i}`} cx={px} cy={py} r={r} fill={c.main} stroke={c.main} strokeWidth={(2.4 * s) / k} />
      ))}
      {puffs.map(([px, py, r], i) => (
        <circle key={`f${i}`} cx={px} cy={py} r={r} fill="#ffffff" />
      ))}
      <path d="M -10 -2 C -8 -6 -3 -7 0 -5" fill="none" stroke={c.light} strokeWidth={2} strokeLinecap="round" />
    </g>
  );
}

/** The edges clockwise, and the corner after each one (where it meets the next). */
const CLOCKWISE: FrameEdge[] = ["top", "right", "bottom", "left"];

/** Where each edge is: the transform onto it, its length, and its turn. */
function onEdge(edge: FrameEdge, w: number, h: number): { transform?: string; length: number; turn: number } {
  switch (edge) {
    case "top":
      return { length: w, turn: 0 };
    case "bottom":
      return { transform: `translate(${w} ${h}) rotate(180)`, length: w, turn: 180 };
    case "left":
      return { transform: `translate(0 ${h}) rotate(-90)`, length: h, turn: -90 };
    case "right":
      return { transform: `translate(${w} 0) rotate(90)`, length: h, turn: 90 };
  }
}

/** The edges a frame goes on: the ones picked, or the frame's own default. */
export function frameEdges(frame: FrameStyle, picked: readonly FrameEdge[] | null): FrameEdge[] {
  if (!EDGE_FRAMES.includes(frame)) return [];
  if (picked && picked.length) return [...picked];
  return frame === "garland" ? ["top"] : ["top", "bottom"];
}

const sparkle = (x: number, y: number, r: number) =>
  `M ${x} ${y - r} Q ${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q ${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q ${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q ${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;

const PIXEL_HEART = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];

function PixelHeart({ x, y, u, c }: { x: number; y: number; u: number; c: Colors }) {
  const cells: ReactNode[] = [];
  PIXEL_HEART.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch !== "X") return;
      const shine = j === 1 && i === 1;
      cells.push(<rect key={`${i}-${j}`} x={Math.round(x + (i - 3.5) * u)} y={Math.round(y + (j - 3) * u)} width={Math.ceil(u)} height={Math.ceil(u)} fill={shine ? "#ffffff" : c.main} />);
    }),
  );
  return <g>{cells}</g>;
}

/** The frame itself, for a widget `w` x `h` screen px at `scale`, with corners of `radius` px. */
export function FrameArt({
  frame,
  color,
  w,
  h,
  scale,
  radius,
  edges = null,
}: {
  frame: FrameStyle;
  color: string;
  w: number;
  h: number;
  scale: number;
  radius: number;
  /** For lace, heart lace and garland: which edges (null = the frame's default). */
  edges?: readonly FrameEdge[] | null;
}) {
  if (frame === "none" || w <= 0 || h <= 0) return null;
  const s = scale;
  const pad = FRAME_REACH * s;
  const c: Colors = { main: color, dark: mix(color, "#000000", 0.38), light: mix(color, "#ffffff", 0.6) };
  let art: ReactNode = null;
  const Piece = frame === "lace" ? LaceEdge : frame === "hearts" ? HeartEdge : Garland;
  const along = () => {
    const on = new Set(frameEdges(frame, edges));
    const pieces = CLOCKWISE.filter((e) => on.has(e)).map((edge) => {
      const i = CLOCKWISE.indexOf(edge);
      const at = onEdge(edge, w, h);
      return (
        <g key={edge} transform={at.transform}>
          <Piece w={at.length} s={s} c={c} turn={at.turn} radius={radius} joinStart={on.has(CLOCKWISE[(i + 3) % 4])} joinEnd={on.has(CLOCKWISE[(i + 1) % 4])} />
        </g>
      );
    });
    // One corner piece wherever two picked edges meet: top-right, bottom-right, bottom-left, top-left.
    const corners: Array<[FrameEdge, FrameEdge, number, number]> = [
      ["top", "right", w, 0],
      ["right", "bottom", w, h],
      ["bottom", "left", 0, h],
      ["left", "top", 0, 0],
    ];
    const joins = corners
      .filter(([a, b]) => on.has(a) && on.has(b))
      .map(([a, b, x, y]) => {
        const key = `${a}-${b}`;
        if (frame === "lace") return <LaceRosette key={key} x={x} y={y} s={s} c={c} />;
        if (frame === "hearts") return <HeartTile key={key} x={x} y={y} s={s} c={c} />;
        // Garland: one bow, a little inside the corner.
        const ix = x === 0 ? 2 * s : x - 2 * s;
        const iy = y === 0 ? 2 * s : y - 2 * s;
        return <Bow key={key} x={ix} y={iy} k={0.46 * s} c={c} w={1.1 * s} />;
      });
    return [...pieces, ...joins];
  };

  switch (frame) {
    case "ribbon":
      art = (
        <>
          <rect x={0} y={0} width={w} height={h} rx={radius} fill="none" stroke={c.dark} strokeWidth={7.6 * s} />
          <rect x={0} y={0} width={w} height={h} rx={radius} fill="none" stroke={c.main} strokeWidth={5.6 * s} />
          <rect x={0} y={0} width={w} height={h} rx={radius} fill="none" stroke={c.light} strokeWidth={1.2 * s} opacity={0.85} />
          <Bow x={w / 2} y={1 * s} k={1.3 * s} c={c} w={1.5 * s} />
        </>
      );
      break;
    case "lace":
    case "hearts":
    case "garland":
      art = along();
      break;
    case "clouds":
      art = (
        <>
          <rect x={0} y={0} width={w} height={h} rx={radius} fill="none" stroke={c.main} strokeWidth={2.4 * s} />
          <Cloud x={20 * s} y={2 * s} k={0.75 * s} c={c} s={s} />
          <Cloud x={w - 20 * s} y={h - 2 * s} k={0.75 * s} c={c} s={s} />
          <path d={sparkle(w * 0.78, -7 * s, 6 * s)} fill={c.main} />
          <path d={sparkle(w * 0.2, h + 7 * s, 5 * s)} fill={c.main} />
          <path d={sparkle(w - 9 * s, 12 * s, 3.5 * s)} fill={c.light} />
        </>
      );
      break;
    case "stitch": {
      const inset = 7 * s;
      art = (
        <>
          <rect
            x={inset}
            y={inset}
            width={Math.max(0, w - 2 * inset)}
            height={Math.max(0, h - 2 * inset)}
            rx={Math.max(0, radius - inset / 2)}
            fill="none"
            stroke={c.main}
            strokeWidth={1.8 * s}
            strokeDasharray={`${6 * s} ${4.5 * s}`}
            strokeLinecap="round"
          />
          {[
            [inset, inset],
            [w - inset, inset],
            [inset, h - inset],
            [w - inset, h - inset],
          ].map(([x, y]) => (
            <Bow key={`${x}-${y}`} x={x} y={y} k={0.36 * s} c={c} w={1 * s} />
          ))}
        </>
      );
      break;
    }
    case "pixel": {
      const u = Math.max(2, Math.round(3 * s));
      const W = Math.round(w);
      const H = Math.round(h);
      art = (
        <g shapeRendering="crispEdges">
          <rect x={2 * u} y={0} width={W - 4 * u} height={u} fill={c.main} />
          <rect x={2 * u} y={H - u} width={W - 4 * u} height={u} fill={c.main} />
          <rect x={0} y={2 * u} width={u} height={H - 4 * u} fill={c.main} />
          <rect x={W - u} y={2 * u} width={u} height={H - 4 * u} fill={c.main} />
          {[
            [u, u],
            [W - 2 * u, u],
            [u, H - 2 * u],
            [W - 2 * u, H - 2 * u],
          ].map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width={u} height={u} fill={c.main} />
          ))}
          <rect x={2 * u} y={u} width={W - 4 * u} height={u} fill={c.light} opacity={0.7} />
          <PixelHeart x={2 * u} y={2 * u} u={u} c={c} />
          <PixelHeart x={W - 2 * u} y={2 * u} u={u} c={c} />
          <PixelHeart x={2 * u} y={H - u} u={u} c={c} />
          <PixelHeart x={W - 2 * u} y={H - u} u={u} c={c} />
        </g>
      );
      break;
    }
  }

  return (
    <svg
      className="widget-frame-art"
      aria-hidden
      width={w + 2 * pad}
      height={h + 2 * pad}
      viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`}
      style={{ left: -pad, top: -pad }}
    >
      {art}
    </svg>
  );
}
