import { describe, expect, it } from "vitest";
import { activePins, autoFitFactor, calendarRefresh, choosePerformance, defaultSettings, exportDocument, importDocument, migrate, performanceLevel, SETTINGS_VERSION, widgetPx, decorOf, DEFAULT_DECOR } from "./schema";

describe("migrate", () => {
  it("returns defaults for anything that isn't an object", () => {
    for (const raw of [null, undefined, 42, "x", [], true]) {
      expect(migrate(raw)).toEqual(defaultSettings());
    }
  });

  it("keeps valid values", () => {
    const s = defaultSettings();
    s.placement.mode = "floating";
    s.appearance.accent = "#112233";
    s.general.weekStartsOn = 1;
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it("replaces invalid values with defaults and clamps numbers", () => {
    const out = migrate({
      placement: { mode: "sideways", gridSize: 13, snapToGrid: "yes" },
      appearance: { accent: "red", opacity: 500, radius: -4, theme: "neon" },
      general: { timeFormat: "36h", weekStartsOn: 3 },
    });
    const d = defaultSettings();
    expect(out.placement).toEqual(d.placement);
    expect(out.appearance).toEqual({ ...d.appearance, opacity: 100, radius: 0 });
    expect(out.general).toEqual(d.general);
    expect(out.version).toBe(SETTINGS_VERSION);
  });

  it("drops broken widgets and de-duplicates ids", () => {
    const out = migrate({
      widgets: [
        { id: "a", type: "clock", x: 10.6, y: "nope", width: 10, height: 99999 },
        { id: "a", type: "clock" },
        { type: "" },
        "garbage",
      ],
    });
    expect(out.widgets).toHaveLength(2);
    expect(out.widgets[0]).toMatchObject({ id: "a", x: 11, y: 48, size: "s", monitorId: null, options: {} });
    expect(out.widgets[1].id).toBe("a-dup");
  });

  it("validates calendars and drops unsafe ids and duplicates", () => {
    const out = migrate({
      calendars: [
        { id: "abc123", name: "  Family  ", color: "#ABCDEF", refreshMinutes: 5, provider: "google" },
        { id: "abc123", name: "dup" },
        { id: "../../etc", name: "evil" },
        { id: "x1", refreshMinutes: 7, provider: "yahoo", color: "blue" },
      ],
    });
    expect(out.calendars).toEqual([
      { id: "abc123", name: "Family", color: "#abcdef", enabled: true, refreshMinutes: 5, provider: "google", holiday: null },
      { id: "x1", name: "Calendar", color: "#5cc6a0", enabled: true, refreshMinutes: null, provider: "ics", holiday: null },
    ]);
  });

  it("never stores anything that looks like a link in calendars", () => {
    const out = migrate({ calendars: [{ id: "a", url: "https://example.com/secret.ics" }] });
    expect(JSON.stringify(out)).not.toContain("https://");
  });

  it("migrates v1 widgets (placeholder clock, px sizes) to v2", () => {
    const out = migrate({ version: 1, widgets: [{ id: "w", type: "clock", x: 352, y: 256, width: 176, height: 176 }] });
    expect(out.version).toBe(SETTINGS_VERSION);
    expect(out.widgets[0]).toEqual({ id: "w", type: "clock-next", monitorId: null, x: 352, y: 256, size: "s", locked: false, interactive: false, options: {} });
  });

  it("keeps only simple option values", () => {
    const out = migrate({ widgets: [{ type: "agenda", options: { days: 7, cal: "x", ok: true, bad: { a: 1 }, nan: NaN } }] });
    expect(out.widgets[0].options).toEqual({ days: 7, cal: "x", ok: true });
  });

  it("keeps an empty widget list empty", () => {
    expect(migrate({ widgets: [] }).widgets).toEqual([]);
  });
});

describe("appearance", () => {
  it("validates the new appearance options", () => {
    const out = migrate({
      appearance: { theme: "frost", font: "papyrus", textColor: "", textScale: 3, eventStyle: "tint", dotStyle: "bar", border: "custom", borderColor: "#FF0000", shadow: 140 },
    });
    expect(out.appearance).toMatchObject({ theme: "frost", font: "segoe", textColor: "", textScale: 1.25, eventStyle: "tint", dotStyle: "bar", border: "custom", borderColor: "#ff0000", shadow: 100 });
  });

  it("keeps widgets proportional on any screen without shrinking laptops too far", () => {
    expect(autoFitFactor({ width: 1920, height: 1080 })).toBe(1);
    expect(autoFitFactor({ width: 1080, height: 1920 })).toBe(1); // vertical monitor
    expect(autoFitFactor({ width: 3440, height: 1440 })).toBeCloseTo(1.333, 2); // ultrawide
    expect(autoFitFactor({ width: 1366, height: 768 })).toBe(0.9); // small laptop
    expect(autoFitFactor({ width: 7680, height: 4320 })).toBe(2);
    expect(autoFitFactor({ width: 0, height: 0 })).toBe(1);
  });
});

describe("general and profiles", () => {
  it("accepts only sensible shortcuts", () => {
    const hk = (v: unknown) => migrate({ general: { editHotkey: v } }).general.editHotkey;
    expect(hk("Ctrl+Alt+E")).toBe("ctrl+alt+e");
    expect(hk("ctrl+shift+f9")).toBe("ctrl+shift+f9");
    expect(hk("e")).toBe("ctrl+alt+w"); // no modifier
    expect(hk("ctrl+ctrl+e")).toBe("ctrl+alt+w");
    expect(hk("ctrl+alt+delete")).toBe("ctrl+alt+w");
    expect(hk(42)).toBe("ctrl+alt+w");
  });

  it("keeps the shortcut on unless turned off", () => {
    expect(migrate({}).general.editHotkeyEnabled).toBe(true);
    expect(migrate({ general: { editHotkeyEnabled: false } }).general.editHotkeyEnabled).toBe(false);
    expect(migrate({ general: { editHotkeyEnabled: "no" } }).general.editHotkeyEnabled).toBe(true);
  });

  it("validates profiles and their widgets", () => {
    const out = migrate({
      profiles: [
        { id: "p1", name: " Work ", savedAt: 5, widgets: [{ type: "agenda", interactive: true }], appearance: { theme: "paper" } },
        { id: "p2", name: "" },
        "junk",
      ],
    });
    expect(out.profiles).toHaveLength(1);
    expect(out.profiles[0]).toMatchObject({ id: "p1", name: "Work", savedAt: 5 });
    expect(out.profiles[0].widgets[0]).toMatchObject({ type: "agenda", interactive: true });
    expect(out.profiles[0].appearance.theme).toBe("paper");
  });

  it("exports without calendars and imports keeping the current calendars", () => {
    const s = defaultSettings();
    s.calendars = [{ id: "c1", name: "Family", color: "#5a9fd8", enabled: true, refreshMinutes: 15, provider: "google", holiday: null }];
    s.appearance.theme = "midnight";
    const text = exportDocument(s);
    expect(text).not.toContain("Family");
    expect(text).not.toContain("calendars");

    const other = defaultSettings();
    other.calendars = [{ id: "c9", name: "Mine", color: "#5cc6a0", enabled: true, refreshMinutes: 5, provider: "outlook", holiday: null }];
    const merged = importDocument(other, text);
    expect(merged.appearance.theme).toBe("midnight");
    expect(merged.calendars).toEqual(other.calendars);
  });

  it("rejects files that aren't StephsCal exports", () => {
    expect(() => importDocument(defaultSettings(), "not json")).toThrow();
    expect(() => importDocument(defaultSettings(), JSON.stringify({ widgets: [] }))).toThrow();
  });

  it("v2 -> v3: the old update switch never turns on automatic installs", () => {
    const out = migrate({ version: 2, general: { autoUpdate: true, setupDone: true } });
    expect(out.version).toBe(SETTINGS_VERSION);
    expect(out.general.installUpdatesAutomatically).toBe(false);
    expect(out.general.updateNotified).toBe("");
    expect("autoUpdate" in out.general).toBe(false);
    expect(out.general.setupDone).toBe(true);
  });

  it("keeps the automatic install choice and the last announced version", () => {
    const out = migrate({ version: 3, general: { installUpdatesAutomatically: true, updateNotified: "1.2.0" } });
    expect(out.general.installUpdatesAutomatically).toBe(true);
    expect(out.general.updateNotified).toBe("1.2.0");
    expect(migrate({ general: { installUpdatesAutomatically: "yes", updateNotified: 5 } }).general).toMatchObject({
      installUpdatesAutomatically: false,
      updateNotified: "",
    });
  });

  it("v5 -> v6: the picked power level becomes explicit settings", () => {
    const pick = (general: object) => {
      const g = migrate({ version: 5, general }).general;
      return [g.displayCheckSeconds, g.pointerCheckMs];
    };
    expect(pick({ setupDone: true })).toEqual([5, 60]); // Medium
    expect(pick({ powerMode: "low", defaultRefresh: 30 })).toEqual([15, 120]);
    expect(pick({ powerMode: "high" })).toEqual([2, 40]);
    expect(pick({ powerMode: "turbo" })).toEqual([5, 60]);
    expect(migrate({ version: 5, general: { powerMode: "low", defaultRefresh: 30 } }).general).not.toHaveProperty("powerMode");
    // v6 values are kept; invalid ones fall back.
    const g = migrate({ version: 6, general: { displayCheckSeconds: 15, pointerCheckMs: 40 } }).general;
    expect([g.displayCheckSeconds, g.pointerCheckMs]).toEqual([15, 40]);
    const bad = migrate({ version: 6, general: { displayCheckSeconds: 1, pointerCheckMs: "fast" } }).general;
    expect([bad.displayCheckSeconds, bad.pointerCheckMs]).toEqual([5, 60]);
  });

  it("v4 -> v5: calendars on the old default follow the Performance refresh time", () => {
    const out = migrate({
      version: 4,
      general: { defaultRefresh: 15 },
      calendars: [
        { id: "a", refreshMinutes: 15 },
        { id: "b", refreshMinutes: 5 },
        { id: "c", refreshMinutes: 60 },
      ],
    });
    expect(out.calendars.map((c) => c.refreshMinutes)).toEqual([null, 5, 60]);
    // Current documents keep explicit choices, even ones equal to the default.
    const v5 = migrate({ version: 5, general: { defaultRefresh: 15 }, calendars: [{ id: "a", refreshMinutes: 15 }, { id: "b", refreshMinutes: null }] });
    expect(v5.calendars.map((c) => c.refreshMinutes)).toEqual([15, null]);
  });

  it("presets set all four performance settings, and changing any one makes it custom", () => {
    let s = defaultSettings();
    expect(performanceLevel(s.general)).toBe("medium");
    s = choosePerformance(s, "low");
    expect(s.general).toMatchObject({ defaultRefresh: 30, displayCheckSeconds: 15, pointerCheckMs: 120, petAnimation: "light" });
    expect(performanceLevel(s.general)).toBe("low");
    for (const change of [{ defaultRefresh: 15 }, { displayCheckSeconds: 2 }, { pointerCheckMs: 60 }, { petAnimation: "smooth" as const }]) {
      expect(performanceLevel({ ...s.general, ...change })).toBe("custom");
    }
    expect(choosePerformance(s, "high").general).toMatchObject({ defaultRefresh: 5, displayCheckSeconds: 2, pointerCheckMs: 40, petAnimation: "smooth" });
    expect(performanceLevel(choosePerformance(s, "high").general)).toBe("high");
    expect(calendarRefresh({ refreshMinutes: null }, { defaultRefresh: 30 })).toBe(30);
    expect(calendarRefresh({ refreshMinutes: 5 }, { defaultRefresh: 30 })).toBe(5);
  });

  it("v7: pinned event cards are validated, kept with their calendar and never exported", () => {
    const cal = { id: "c1", name: "Family", color: "#5a9fd8", enabled: true, refreshMinutes: null, provider: "google" };
    const pin = { key: "c1:abc:1", calendarId: "c1", monitorId: "M1", x: 40.4, y: -5, end: 2_000 };
    const out = migrate({
      version: 6,
      calendars: [cal],
      pinnedEvents: [pin, pin, { ...pin, key: "c9:x:1", calendarId: "c9" }, { key: "", calendarId: "c1", end: 1 }, "junk"],
    });
    expect(out.pinnedEvents).toEqual([{ key: "c1:abc:1", calendarId: "c1", monitorId: "M1", x: 40, y: 0, end: 2_000 }]);
    expect(migrate({ version: 6 }).pinnedEvents).toEqual([]);
    expect(activePins(out.pinnedEvents, 1_999)).toHaveLength(1);
    expect(activePins(out.pinnedEvents, 2_000)).toHaveLength(0);
    expect(JSON.parse(exportDocument(out))).not.toHaveProperty("pinnedEvents");
    const imported = importDocument(out, JSON.stringify({ app: "StephsCal", pinnedEvents: [] }));
    expect(imported.pinnedEvents).toEqual(out.pinnedEvents);
  });

  it("v8: holiday calendars keep their Google id and daily refresh; holidays are offered once", () => {
    const out = migrate({
      version: 7,
      calendars: [
        { id: "h1", name: "Holidays in United States", refreshMinutes: 1440, holiday: "en.usa", provider: "google" },
        { id: "c2", refreshMinutes: 15, holiday: "https://evil.example/x", provider: "google" },
      ],
    });
    expect(out.calendars.map((c) => [c.holiday, c.refreshMinutes])).toEqual([
      ["en.usa", 1440],
      [null, 15],
    ]);
    expect(out.general.holidaysSetUp).toBe(false);
    expect(migrate({ version: 8, general: { holidaysSetUp: true } }).general.holidaysSetUp).toBe(true);
  });

  it("v9: smart guides start on with a 24 px gap, and keep valid choices", () => {
    expect(migrate({ version: 8, placement: { snapToGrid: true } }).placement).toMatchObject({ guides: true, gap: 24 });
    expect(migrate({ version: 9, placement: { guides: false, gap: 0 } }).placement).toMatchObject({ guides: false, gap: 0 });
    expect(migrate({ version: 9, placement: { gap: 13 } }).placement.gap).toBe(24);
  });

  it("v10: pets become a row across the screen, or an M box if they stayed in their spot", () => {
    const pet = (size: string, options: Record<string, string>) => ({ id: size + (options.roam ?? ""), type: "pet", x: 0, y: 0, size, options });
    const old = { version: 9, widgets: [pet("s", {}), pet("m", { roam: "screen", animal: "cat" }), pet("s", { roam: "spot" }), { id: "c", type: "clock-next", size: "s" }] };
    const out = migrate(old).widgets;
    expect(out.map((w) => w.size)).toEqual(["row", "row", "m", "s"]);
    expect(out[1].options).toEqual({ animal: "cat" });
    expect(out.every((w) => !("roam" in w.options))).toBe(true);
    // Profiles too, and only once.
    expect(migrate({ ...old, profiles: [{ id: "p", name: "Home", widgets: old.widgets }] }).profiles[0].widgets[2].size).toBe("m");
    expect(migrate({ version: 10, widgets: [pet("m", {})] }).widgets[0].size).toBe("m");
  });

  it("v11: pause rules start on, one pet follows at a time, pets animate at the preset in use", () => {
    const g = migrate({ version: 10, general: { defaultRefresh: 30, displayCheckSeconds: 15, pointerCheckMs: 120 } }).general;
    expect(g).toMatchObject({ pauseFullscreen: true, pauseCovered: true, pauseAwayMinutes: 15, pauseBatterySaver: true, petsAtOnce: 1, petAnimation: "light" });
    expect(performanceLevel(g)).toBe("low");
    expect(migrate({ version: 10, general: {} }).general.petAnimation).toBe("normal");
    // Kept when valid, replaced when not.
    const kept = migrate({ version: 11, general: { pauseCovered: false, pauseAwayMinutes: 0, petsAtOnce: 0, petAnimation: "smooth" } }).general;
    expect(kept).toMatchObject({ pauseCovered: false, pauseAwayMinutes: 0, petsAtOnce: 0, petAnimation: "smooth" });
    expect(migrate({ version: 11, general: { pauseAwayMinutes: 7, petsAtOnce: 5, petAnimation: "ultra" } }).general).toMatchObject({ pauseAwayMinutes: 15, petsAtOnce: 1, petAnimation: "normal" });
  });

  it("v12: a widget's own look is validated, and left out until it has one", () => {
    const w = (decor: unknown) => migrate({ version: 11, widgets: [{ id: "a", type: "agenda", size: "m", decor }] }).widgets[0];
    expect(w(undefined).decor).toBeUndefined();
    expect(decorOf(w(undefined))).toEqual(DEFAULT_DECOR);
    const good = w({ font: "nunito", frame: "lace", frameColor: "#F48FB1", image: "3f2a1c9e-1b2c-4d5e.png", imageFit: "fit", imageFade: 30, stickers: [{ kind: "heart", spot: "top-left", size: 3 }] }).decor;
    expect(good).toEqual({
      font: "nunito",
      frame: "lace",
      frameColor: "#f48fb1",
      frameEdges: null,
      image: "3f2a1c9e-1b2c-4d5e.png",
      imageFit: "fit",
      // v14: a 30 % fade became 70 % opacity.
      imageOpacity: 70,
      imageX: 50,
      imageY: 50,
      imageZoom: 100,
      stickers: [{ kind: "heart", spot: "top-left", size: 3, rotate: 0 }],
      tint: "",
      tintStrength: null,
      theme: "",
      card: true,
    });
    // Bad values fall back; pictures must be StephsCal's own copies, never a path.
    const bad = w({ font: "comic-papyrus", frame: "barbed", frameColor: "pink", image: "C:\Users\me\secret.png", imageFade: 400, stickers: [{ kind: "../x", spot: "top-left" }, ...Array(9).fill({ kind: "bow", spot: "middle", size: 9 })] }).decor;
    expect(bad).toMatchObject({ font: null, frame: "none", frameColor: "", image: null, imageOpacity: 5 });
    expect(bad?.stickers).toHaveLength(6);
    expect(bad?.stickers[0]).toEqual({ kind: "bow", spot: "top-right", size: 3, rotate: 0 });
  });

  it("v13: lace can go on any edges; none picked means the frame's own", () => {
    const edges = (v: unknown) => migrate({ version: 12, widgets: [{ id: "a", type: "agenda", size: "m", decor: { frame: "lace", frameEdges: v } }] }).widgets[0].decor?.frameEdges;
    expect(edges(undefined)).toBe(null);
    expect(edges(["right", "top", "top", "middle"])).toEqual(["top", "right"]);
    expect(edges([])).toBe(null);
    expect(edges("all")).toBe(null);
  });

  it("v14: stickers turn, pictures move, size and fade by opacity, and your own stickers are kept", () => {
    const decor = migrate({
      version: 14,
      widgets: [{ id: "a", type: "agenda", size: "m", decor: { imageX: 120, imageY: -5, imageZoom: 50, imageOpacity: 0, stickers: [{ kind: "my:3f2a1c9e-1b2c-4d5e.png", rotate: 400 }, { kind: "my:../evil.png" }] } }],
    }).widgets[0].decor;
    expect(decor).toMatchObject({ imageX: 100, imageY: 0, imageZoom: 100, imageOpacity: 5 });
    expect(decor?.stickers).toEqual([{ kind: "my:3f2a1c9e-1b2c-4d5e.png", spot: "top-right", size: 2, rotate: 180 }]);
    const mine = migrate({ version: 14, myStickers: ["3f2a1c9e-1b2c-4d5e.png", "3f2a1c9e-1b2c-4d5e.png", "C:\secret.png", 7] }).myStickers;
    expect(mine).toEqual(["3f2a1c9e-1b2c-4d5e.png"]);
    expect(migrate({ version: 13 }).myStickers).toEqual([]);
  });

  it("v15: efficiency mode starts on and stays off once turned off", () => {
    expect(migrate({ version: 14, general: {} }).general.efficiencyMode).toBe(true);
    expect(migrate({ version: 15, general: { efficiencyMode: false } }).general.efficiencyMode).toBe(false);
  });

  it("v16: the app theme and language follow Windows until changed", () => {
    expect(migrate({ version: 15, general: {} }).general).toMatchObject({ appTheme: "system", language: "system" });
    expect(migrate({ version: 16, general: { appTheme: "light", language: "pt-BR" } }).general).toMatchObject({ appTheme: "light", language: "pt-BR" });
    expect(migrate({ version: 16, general: { appTheme: "purple", language: "xx" } }).general).toMatchObject({ appTheme: "system", language: "system" });
  });

  it("v17: Glass becomes liquid glass, with its settings kept in range", () => {
    expect(migrate({ version: 16, appearance: { theme: "glass" } }).appearance).toMatchObject({ theme: "glass", glassStyle: "shader", glassBend: 55, glassFrost: 25, glassFringe: 30, glassShine: 60 });
    expect(migrate({ version: 17, appearance: { glassStyle: "classic", glassBend: 140, glassFrost: -5, glassFringe: "x", glassShine: 12.4 } }).appearance).toMatchObject({
      glassStyle: "classic",
      glassBend: 100,
      glassFrost: 0,
      glassFringe: 30,
      glassShine: 12,
    });
    expect(migrate({ version: 17, appearance: { glassStyle: "wobbly" } }).appearance.glassStyle).toBe("shader");
  });

  it("v18: liquid glass over a live wallpaper is off until turned on", () => {
    expect(migrate({ version: 17, appearance: {} }).appearance.glassWithLiveWallpaper).toBe(false);
    expect(migrate({ version: 18, appearance: { glassWithLiveWallpaper: true } }).appearance.glassWithLiveWallpaper).toBe(true);
    expect(migrate({ version: 18, appearance: { glassWithLiveWallpaper: "yes" } }).appearance.glassWithLiveWallpaper).toBe(false);
  });

  it("v19: the glass rim has a thickness, kept in range", () => {
    expect(migrate({ version: 18, appearance: {} }).appearance.glassEdge).toBe(45);
    expect(migrate({ version: 19, appearance: { glassEdge: 300 } }).appearance.glassEdge).toBe(100);
  });

  it("v20: four glass styles; the old liquid one is the shader", () => {
    expect(migrate({ version: 19, appearance: { glassStyle: "liquid" } }).appearance.glassStyle).toBe("shader");
    for (const s of ["classic", "svg", "shader", "clear"]) expect(migrate({ version: 20, appearance: { glassStyle: s } }).appearance.glassStyle).toBe(s);
  });

  it("v21: tints and custom themes, cleaned up", () => {
    const m = migrate({
      version: 20,
      appearance: { tint: "#FF66AA", tintStrength: 500, customTheme: "t-abc" },
      customThemes: [
        { id: "t-abc", name: "  Pink night  ", base: "glass", background: "#ff00aa", text: "nope", css: "& { color: red }" },
        { id: "t-abc", name: "Duplicate" },
        { id: "bad id", name: "Broken" },
      ],
      widgets: [{ id: "w1", type: "agenda", size: "m", x: 0, y: 0, decor: { tint: "none", tintStrength: 2 } }],
    });
    expect(m.appearance).toMatchObject({ tint: "#ff66aa", tintStrength: 100, customTheme: "t-abc" });
    expect(m.customThemes).toEqual([{ id: "t-abc", name: "Pink night", base: "glass", background: "#ff00aa", text: "", muted: "", accent: "", border: "", css: "& { color: red }" }]);
    expect(m.widgets[0].decor).toMatchObject({ tint: "none", tintStrength: 5 });
    expect(migrate({ version: 20 }).appearance).toMatchObject({ tint: "", tintStrength: 30, customTheme: "" });
    expect(migrate({ version: 20 }).customThemes).toEqual([]);
  });

  it("v22: your own verses, and a widget's own theme and card", () => {
    const m = migrate({
      version: 21,
      myVerses: [
        { id: "v-abc", ref: "  1 Corinthians 13:13  (NKJV) ", text: "  And now abide\n faith, hope, love. " },
        { id: "v-abc", ref: "Duplicate", text: "Again" },
        { id: "v-empty", ref: "Nothing", text: "   " },
        { id: "bad id", ref: "", text: "Broken" },
        "nope",
      ],
    });
    expect(m.myVerses).toEqual([{ id: "v-abc", ref: "1 Corinthians 13:13 (NKJV)", text: "And now abide faith, hope, love." }]);
    expect(migrate({ version: 21 }).myVerses).toEqual([]);
    // A widget's own theme and card: kept when valid.
    const look = (decor: unknown) => migrate({ version: 21, widgets: [{ id: "a", type: "verse", size: "m", decor }] }).widgets[0].decor;
    expect(look({ theme: "paper", card: false })).toMatchObject({ theme: "paper", card: false });
    expect(look({ theme: "t-abc" })).toMatchObject({ theme: "t-abc", card: true });
    expect(look({ theme: "neon", card: "no" })).toMatchObject({ theme: "", card: true });
    expect(migrate({ myVerses: [{ id: "v-long", ref: "x".repeat(200), text: "y".repeat(5000) }] }).myVerses[0]).toMatchObject({ ref: "x".repeat(80) });
    expect(migrate({ myVerses: [{ id: "v-long", ref: "", text: "y".repeat(5000) }] }).myVerses[0].text).toHaveLength(1200);
  });

  it("a row is as wide as its screen", () => {
    expect(widgetPx({ size: "row" }, 1.5, { width: 1920 })).toEqual({ width: 1920, height: 237 });
    expect(widgetPx({ size: "m" }, 1, { width: 1920 }).width).toBe(332);
  });
});
