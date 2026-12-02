import { describe, expect, it } from "vitest";
import { glassRender, pictureRect, shaderParams } from "./compose";

describe("glass styles", () => {
  it("draws each style for what's there to bend", () => {
    expect(glassRender("classic", true, true, true)).toEqual({ wallpaper: "none", picture: "plain" });
    expect(glassRender("svg", true, true, false)).toEqual({ wallpaper: "svg", picture: "plain" });
    expect(glassRender("svg", true, false, true)).toEqual({ wallpaper: "none", picture: "svg" });
    expect(glassRender("shader", true, true, true)).toEqual({ wallpaper: "shader", picture: "shader" });
    // A live wallpaper and no photo: clear glass.
    expect(glassRender("shader", true, false, false)).toEqual({ wallpaper: "clear", picture: "plain" });
    // No WebGL: the shader falls back to the SVG version, clear to classic.
    expect(glassRender("shader", false, true, false)).toEqual({ wallpaper: "svg", picture: "plain" });
    expect(glassRender("clear", false, true, true)).toEqual({ wallpaper: "none", picture: "plain" });
    expect(glassRender("clear", true, true, true)).toEqual({ wallpaper: "clear", picture: "plain" });
  });
});

describe("liquid glass shader inputs", () => {
  it("turns the sliders into shader strengths", () => {
    const p = shaderParams({ glassBend: 50, glassFrost: 50, glassFringe: 25, glassShine: 50, glassEdge: 50, opacity: 50 }, 2, 44);
    expect(p).toEqual({ refraction: 0.7, bezel: 66, frost: 14, dispersion: 0.1, shine: 0.8, tint: 0.06, radius: 44 });
    expect(shaderParams({ glassBend: 0, glassFrost: 0, glassFringe: 0, glassShine: 0, glassEdge: 0, opacity: 0 }, 1, 0).bezel).toBe(6);
  });

  it("places a picture like CSS object-fit, object-position and zoom", () => {
    const fill = { imageFit: "fill" as const, imageX: 50, imageY: 50, imageZoom: 100 };
    // A wide 400x100 picture in a 200x200 widget: cover scales to 800x200, centered.
    expect(pictureRect(fill, { w: 400, h: 100 }, 200, 200)).toEqual({ x: -300, y: 0, w: 800, h: 200 });
    expect(pictureRect({ ...fill, imageFit: "fit" }, { w: 400, h: 100 }, 200, 200)).toEqual({ x: 0, y: 75, w: 200, h: 50 });
    // Pinned left, then zoomed 2x about the left middle.
    expect(pictureRect({ ...fill, imageX: 0 }, { w: 400, h: 100 }, 200, 200)).toEqual({ x: 0, y: 0, w: 800, h: 200 });
    expect(pictureRect({ ...fill, imageZoom: 200 }, { w: 100, h: 100 }, 200, 200)).toEqual({ x: -100, y: -100, w: 400, h: 400 });
  });
});
