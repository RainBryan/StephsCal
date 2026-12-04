/**
 * StephsCal's own right-click menu, in place of the browser's (Back, Refresh,
 * Print...). A `ContextMenuProvider` wraps a window's content; anything inside
 * adds its items to a right-click with `addMenuItems(e, items)` in its
 * `onContextMenu`, innermost first, and the provider adds its `fallback` items
 * last. Text boxes keep Windows' own menu (cut, copy, paste). Keyboard: Up/Down,
 * Home/End, Enter or Space, Esc closes.
 */
import { createElement, useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./contextMenu.css";

export type MenuItem =
  | {
      label: string;
      onSelect: () => void;
      /** A setting that's on or off: shows a check when on. */
      checked?: boolean;
      danger?: boolean;
      disabled?: boolean;
    }
  | "separator";

type Tone = "settings" | "canvas";

const KEY = "__stephscalMenu";
type Tagged = MouseEvent & { [KEY]?: MenuItem[][] };

/** Adds `items` to the menu this right-click opens (inner elements first). */
export function addMenuItems(e: ReactMouseEvent | MouseEvent, items: MenuItem[]) {
  const native = ("nativeEvent" in e ? e.nativeEvent : e) as Tagged;
  (native[KEY] ??= []).push(items);
}

/** Text boxes keep Windows' own menu. */
export const isTextField = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest("input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, [contenteditable='true']"));

/** Groups joined by separators, without doubled, leading or trailing ones. */
export function joinGroups(groups: MenuItem[][]): MenuItem[] {
  const out: MenuItem[] = [];
  for (const group of groups) {
    const items = group.filter((it, i) => it !== "separator" || (i > 0 && group[i - 1] !== "separator"));
    while (items[0] === "separator") items.shift();
    while (items[items.length - 1] === "separator") items.pop();
    if (!items.length) continue;
    if (out.length) out.push("separator");
    out.push(...items);
  }
  return out;
}

interface Props {
  tone: Tone;
  /** Items for anywhere in the window, after the ones added from inside (null: none). */
  fallback?: (target: Element) => MenuItem[] | null;
  children: ReactNode;
}

export function ContextMenuProvider({ tone, fallback, children }: Props) {
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);

  const onContextMenu = (e: ReactMouseEvent) => {
    if (isTextField(e.target)) return;
    e.preventDefault();
    const native = e.nativeEvent as Tagged;
    const extra = e.target instanceof Element ? fallback?.(e.target) : null;
    const items = joinGroups([...(native[KEY] ?? []), extra ?? []]);
    setMenu(items.length ? { x: e.clientX, y: e.clientY, items } : null);
  };

  // `display: contents`, so the wrapper never changes the layout.
  return createElement(
    "div",
    { style: { display: "contents" }, onContextMenu },
    children,
    menu && <Menu key={`${menu.x},${menu.y}`} {...menu} tone={tone} onClose={() => setMenu(null)} />,
  );
}

function Menu({ x, y, items, tone, onClose }: { x: number; y: number; items: MenuItem[]; tone: Tone; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [active, setActive] = useState(-1);
  const choosable = items.map((it, i) => (it !== "separator" && !it.disabled ? i : -1)).filter((i) => i >= 0);

  // Keep it on screen: open up or to the left near the edges.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const left = x + width + 4 > window.innerWidth ? Math.max(4, x - width) : x;
    const top = y + height + 4 > window.innerHeight ? Math.max(4, y - height) : y;
    setPos({ left, top });
    el.focus();
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const close = () => onClose();
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [onClose]);

  const run = (i: number) => {
    const it = items[i];
    if (!it || it === "separator" || it.disabled) return;
    onClose();
    it.onSelect();
  };

  const onKey = (e: React.KeyboardEvent) => {
    const at = choosable.indexOf(active);
    const go = (n: number) => {
      e.preventDefault();
      setActive(choosable[(n + choosable.length) % choosable.length] ?? -1);
    };
    switch (e.key) {
      case "ArrowDown":
        return go(at + 1);
      case "ArrowUp":
        return go(at < 0 ? -1 : at - 1);
      case "Home":
        return go(0);
      case "End":
        return go(-1);
      case "Enter":
      case " ":
        e.preventDefault();
        return run(active);
      case "Escape":
      case "Tab":
        e.preventDefault();
        e.stopPropagation();
        return onClose();
    }
  };

  return createPortal(
    <div
      ref={ref}
      role="menu"
      tabIndex={-1}
      className={`ctx-menu tone-${tone}`}
      style={pos}
      onKeyDown={onKey}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {items.map((it, i) =>
        it === "separator" ? (
          <div key={i} className="ctx-sep" role="separator" />
        ) : (
          <div
            key={i}
            role={it.checked === undefined ? "menuitem" : "menuitemcheckbox"}
            aria-checked={it.checked}
            aria-disabled={it.disabled}
            className={`ctx-item${i === active ? " active" : ""}${it.danger ? " danger" : ""}${it.disabled ? " disabled" : ""}`}
            onPointerEnter={() => setActive(it.disabled ? -1 : i)}
            onPointerLeave={() => setActive(-1)}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => run(i)}
          >
            <span className="ctx-check" aria-hidden="true">
              {it.checked ? "✓" : ""}
            </span>
            <span>{it.label}</span>
          </div>
        ),
      )}
    </div>,
    document.body,
  );
}
