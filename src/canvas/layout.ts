/** Pure layout math for placing widgets on a canvas. */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function snap(value: number, grid: number): number {
  return grid > 0 ? Math.round(value / grid) * grid : Math.round(value);
}

/** Keeps a rect fully inside the bounds (or pinned top-left if it's bigger). */
export function clampToBounds(r: Rect, bounds: { width: number; height: number }): Rect {
  const x = Math.max(0, Math.min(r.x, bounds.width - r.width));
  const y = Math.max(0, Math.min(r.y, bounds.height - r.height));
  return { ...r, x: Math.round(x), y: Math.round(y) };
}

/** Where a widget ends up after being dragged by (dx, dy). */
export function dragTo(
  start: Rect,
  dx: number,
  dy: number,
  opts: { snapToGrid: boolean; gridSize: number; bounds: { width: number; height: number } },
): Rect {
  let x = start.x + dx;
  let y = start.y + dy;
  if (opts.snapToGrid) {
    x = snap(x, opts.gridSize);
    y = snap(y, opts.gridSize);
  }
  return clampToBounds({ ...start, x, y }, opts.bounds);
}

function intersects(a: Rect, b: Rect, gap: number): boolean {
  return a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;
}

/**
 * First free spot for a new widget, scanning rows from the top, starting at
 * the horizontal center and working outwards. Falls back to the center.
 */
export function findFreeSpot(
  size: { width: number; height: number },
  taken: Rect[],
  bounds: { width: number; height: number },
  opts: { margin?: number; top?: number; step?: number; gap?: number } = {},
): { x: number; y: number } {
  const margin = opts.margin ?? 48;
  const step = opts.step ?? 16;
  const gap = opts.gap ?? 16;
  const centerX = Math.round((bounds.width - size.width) / 2);
  const maxX = bounds.width - size.width - margin;
  const maxY = bounds.height - size.height - margin;
  const xs: number[] = [];
  for (let d = 0; centerX - d >= margin || centerX + d <= maxX; d += step) {
    if (centerX + d <= maxX) xs.push(centerX + d);
    if (d > 0 && centerX - d >= margin) xs.push(centerX - d);
  }
  const top = opts.top ?? margin;
  for (let y = top; y <= maxY; y += step) {
    for (const x of xs) {
      const r = { x, y, ...size };
      if (!taken.some((t) => intersects(r, t, gap))) return { x: snap(x, step), y };
    }
  }
  return { x: Math.max(0, centerX), y: top };
}

// ---------------------------------------------------------------------------
// Alignment: smart guides, position buttons, nudging
// ---------------------------------------------------------------------------

/** A guide line to draw while dragging: vertical (x) or horizontal (y). */
export interface Guide {
  axis: "x" | "y";
  /** The line's x (vertical) or y (horizontal) position. */
  at: number;
  /** Where the line starts and ends along the other axis. */
  from: number;
  to: number;
}

interface Candidate {
  /** How far to move the rect to line up. */
  delta: number;
  guide: Guide;
}

/** Pixels within which a dragged widget snaps to a guide. */
export const GUIDE_THRESHOLD = 8;

function best(cands: Candidate[], threshold: number): Candidate | null {
  let pick: Candidate | null = null;
  for (const c of cands) if (Math.abs(c.delta) <= threshold && (!pick || Math.abs(c.delta) < Math.abs(pick.delta))) pick = c;
  return pick;
}

/**
 * Smart guides: lines a dragged rect up with the screen (edges at `gap`,
 * center) and with other widgets (same left/center/right or top/middle/
 * bottom, or `gap` away from their sides). Each axis snaps on its own; an
 * axis that isn't near anything is left alone (null).
 */
export function snapToGuides(
  r: Rect,
  others: Rect[],
  bounds: { width: number; height: number },
  opts: { gap: number; threshold?: number },
): { x: number | null; y: number | null; guides: Guide[] } {
  const t = opts.threshold ?? GUIDE_THRESHOLD;
  const g = opts.gap;
  const xs: Candidate[] = [];
  const ys: Candidate[] = [];
  const screenV = (at: number) => ({ axis: "x" as const, at, from: 0, to: bounds.height });
  const screenH = (at: number) => ({ axis: "y" as const, at, from: 0, to: bounds.width });

  // The screen: margins and center.
  xs.push({ delta: g - r.x, guide: screenV(g) });
  xs.push({ delta: bounds.width - g - (r.x + r.width), guide: screenV(bounds.width - g) });
  xs.push({ delta: bounds.width / 2 - (r.x + r.width / 2), guide: screenV(bounds.width / 2) });
  ys.push({ delta: g - r.y, guide: screenH(g) });
  ys.push({ delta: bounds.height - g - (r.y + r.height), guide: screenH(bounds.height - g) });
  ys.push({ delta: bounds.height / 2 - (r.y + r.height / 2), guide: screenH(bounds.height / 2) });

  for (const o of others) {
    const vSpan = (at: number) => ({ axis: "x" as const, at, from: Math.min(r.y, o.y), to: Math.max(r.y + r.height, o.y + o.height) });
    const hSpan = (at: number) => ({ axis: "y" as const, at, from: Math.min(r.x, o.x), to: Math.max(r.x + r.width, o.x + o.width) });
    // Same edges and centers.
    xs.push({ delta: o.x - r.x, guide: vSpan(o.x) });
    xs.push({ delta: o.x + o.width - (r.x + r.width), guide: vSpan(o.x + o.width) });
    xs.push({ delta: o.x + o.width / 2 - (r.x + r.width / 2), guide: vSpan(o.x + o.width / 2) });
    ys.push({ delta: o.y - r.y, guide: hSpan(o.y) });
    ys.push({ delta: o.y + o.height - (r.y + r.height), guide: hSpan(o.y + o.height) });
    ys.push({ delta: o.y + o.height / 2 - (r.y + r.height / 2), guide: hSpan(o.y + o.height / 2) });
    // Side by side, `gap` apart.
    xs.push({ delta: o.x + o.width + g - r.x, guide: vSpan(o.x + o.width + g) });
    xs.push({ delta: o.x - g - (r.x + r.width), guide: vSpan(o.x - g) });
    ys.push({ delta: o.y + o.height + g - r.y, guide: hSpan(o.y + o.height + g) });
    ys.push({ delta: o.y - g - (r.y + r.height), guide: hSpan(o.y - g) });
  }

  const bx = best(xs, t);
  const by = best(ys, t);
  return {
    x: bx ? Math.round(r.x + bx.delta) : null,
    y: by ? Math.round(r.y + by.delta) : null,
    guides: [bx?.guide, by?.guide].filter((x): x is Guide => Boolean(x)),
  };
}

export type Anchor = "top-left" | "top" | "top-right" | "left" | "center" | "right" | "bottom-left" | "bottom" | "bottom-right";

export const ANCHORS: Anchor[] = ["top-left", "top", "top-right", "left", "center", "right", "bottom-left", "bottom", "bottom-right"];

/** Where a widget goes for a position button, `gap` from the screen edges. */
export function anchorPosition(anchor: Anchor, size: { width: number; height: number }, bounds: { width: number; height: number }, gap: number): { x: number; y: number } {
  const col = anchor.endsWith("left") ? 0 : anchor.endsWith("right") ? 2 : 1;
  const row = anchor.startsWith("top") ? 0 : anchor.startsWith("bottom") ? 2 : 1;
  const x = [gap, (bounds.width - size.width) / 2, bounds.width - size.width - gap][col];
  const y = [gap, (bounds.height - size.height) / 2, bounds.height - size.height - gap][row];
  const r = clampToBounds({ x, y, ...size }, bounds);
  return { x: r.x, y: r.y };
}
