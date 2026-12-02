import { describe, expect, it } from "vitest";
import { hotkeyFromEvent, prettyHotkey } from "./hotkey";

const ev = (code: string, mods: Partial<{ ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }> = {}) => ({
  key: "",
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe("hotkeys", () => {
  it("turns key presses into shortcuts", () => {
    expect(hotkeyFromEvent(ev("KeyE", { ctrlKey: true, altKey: true }))).toBe("ctrl+alt+e");
    expect(hotkeyFromEvent(ev("F9", { ctrlKey: true, shiftKey: true }))).toBe("ctrl+shift+f9");
    expect(hotkeyFromEvent(ev("Digit3", { metaKey: true, altKey: true }))).toBe("alt+super+3");
  });

  it("ignores lone keys, shift-only and unsupported keys", () => {
    expect(hotkeyFromEvent(ev("KeyE"))).toBeNull();
    expect(hotkeyFromEvent(ev("KeyE", { shiftKey: true }))).toBeNull();
    expect(hotkeyFromEvent(ev("ControlLeft", { ctrlKey: true }))).toBeNull();
    expect(hotkeyFromEvent(ev("Space", { ctrlKey: true }))).toBeNull();
  });

  it("formats shortcuts for display", () => {
    expect(prettyHotkey("ctrl+alt+w")).toBe("Ctrl + Alt + W");
    expect(prettyHotkey("super+shift+f2")).toBe("Win + Shift + F2");
  });
});
