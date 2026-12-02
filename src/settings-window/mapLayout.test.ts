import { describe, expect, it } from "vitest";
import type { MonitorSummary } from "../lib/ipc";
import { AUTO_PLACE, defaultSettings, SIZE_PX, type WidgetInstance } from "../settings/schema";
import { layoutMonitorMap } from "./mapLayout";

const mon = (id: string, x: number, y: number, width: number, height: number, scale = 1, primary = false): MonitorSummary => ({
  id,
  primary,
  x,
  y,
  width,
  height,
  scale,
});

const widget = (id: string, monitorId: string | null, x: number, y: number): WidgetInstance => ({
  id,
  type: "month",
  monitorId,
  x,
  y,
  size: "s",
  locked: false,
  interactive: false,
  options: {},
});

const appearance = { ...defaultSettings().appearance, autoScale: false, scale: 1 };

describe("layoutMonitorMap", () => {
  it("arranges displays as Windows does, numbered in the given order", () => {
    const left = mon("a", -1920, 0, 1920, 1080);
    const main = mon("b", 0, -200, 2560, 1440, 1, true);
    const map = layoutMonitorMap([left, main], [], appearance, () => "b");
    // 4480 wide; y runs from -200 to 1240, so 1440 tall
    expect(map.aspect).toBeCloseTo(4480 / 1440);
    expect(map.monitors.map((m) => m.number)).toEqual([1, 2]);
    expect(map.monitors[0].box.left).toBe(0);
    expect(map.monitors[0].box.top).toBeCloseTo((200 / 1440) * 100);
    expect(map.monitors[1].box.left).toBeCloseTo((1920 / 4480) * 100);
    expect(map.monitors[1].box.top).toBe(0);
    expect(map.monitors[1].primary).toBe(true);
  });

  it("places widgets in CSS pixels, so display scaling is respected", () => {
    // 3840x2160 at 200% is a 1920x1080 CSS-pixel canvas.
    const m = mon("4k", 0, 0, 3840, 2160, 2, true);
    const w = widget("w1", "4k", 960, 540);
    const [map] = layoutMonitorMap([m], [w], appearance, () => "4k").monitors;
    expect(map.widgets[0].box.left).toBeCloseTo(50);
    expect(map.widgets[0].box.top).toBeCloseTo(50);
    expect(map.widgets[0].box.width).toBeCloseTo((SIZE_PX.s.width / 1920) * 100);
  });

  it("keeps widgets on screen and skips ones still waiting for a spot", () => {
    const m = mon("a", 0, 0, 1920, 1080, 1, true);
    const off = widget("off", "a", 5000, 5000);
    const waiting = widget("new", "a", AUTO_PLACE, AUTO_PLACE);
    const [map] = layoutMonitorMap([m], [off, waiting], appearance, () => "a").monitors;
    expect(map.widgets.map((w) => w.id)).toEqual(["off"]);
    const b = map.widgets[0].box;
    expect(b.left + b.width).toBeCloseTo(100);
    expect(b.top + b.height).toBeCloseTo(100);
  });

  it("puts each widget on the monitor it belongs to", () => {
    const a = mon("a", 0, 0, 1920, 1080, 1, true);
    const b = mon("b", 1920, 0, 1920, 1080);
    const widgets = [widget("1", "a", 0, 0), widget("2", "b", 0, 0), widget("3", null, 0, 0)];
    const map = layoutMonitorMap([a, b], widgets, appearance, (w) => w.monitorId ?? "a");
    expect(map.monitors[0].widgets.map((w) => w.id)).toEqual(["1", "3"]);
    expect(map.monitors[1].widgets.map((w) => w.id)).toEqual(["2"]);
  });
});
