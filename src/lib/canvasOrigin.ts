/**
 * Where this canvas window sits on its monitor, in CSS px. Usually (0, 0):
 * canvases cover the whole monitor. A front canvas holding only pets shrinks
 * to the pets' area (see Canvas.tsx), so positions from Rust (relative to the
 * monitor) and positions reported to it need this offset.
 */
let origin = { x: 0, y: 0 };

export const canvasOrigin = () => origin;

export function setCanvasOrigin(x: number, y: number) {
  origin = { x, y };
}
