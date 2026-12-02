/**
 * Custom dropdown that matches the app in light and dark mode (native
 * <select> lists are drawn by Windows and ignore our theme). Keyboard:
 * Up/Down/Home/End move, Enter/Space choose, Escape closes, typing jumps.
 * The list is portalled to <body> so scrolling panels can't clip it.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./select.css";

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
  /** Optional style for the option text (e.g. a font preview). */
  style?: CSSProperties;
  hint?: string;
  /** Shown as a small heading above the first option of each group. */
  group?: string;
}

interface Props<T extends string | number> {
  value: T;
  options: Array<SelectOption<T>>;
  onChange: (value: T) => void;
  label: string;
  /** "settings" follows the system light/dark theme; "canvas" is always dark (edit mode). */
  tone?: "settings" | "canvas";
  disabled?: boolean;
  className?: string;
  /** Minimum width of the button in px. */
  minWidth?: number;
  icon?: ReactNode;
}

const MAX_LIST = 320;

export function Select<T extends string | number>({ value, options, onChange, label, tone = "settings", disabled, className = "", minWidth, icon }: Props<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; up: boolean } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const id = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  const place = () => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const height = Math.min(MAX_LIST, options.length * 34 + 8);
    const up = r.bottom + height + 8 > window.innerHeight && r.top > height + 8;
    setPos({ left: r.left, top: up ? r.top - height - 4 : r.bottom + 4, width: Math.max(r.width, 160), up });
  };

  const openList = () => {
    if (disabled) return;
    place();
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const choose = (i: number) => {
    const o = options[i];
    if (o) onChange(o.value);
    setOpen(false);
    button.current?.focus();
  };

  // Close on outside click, scroll or resize.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!list.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    const close = (e: Event) => {
      if (!list.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  // Keep the highlighted option in view.
  useLayoutEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKey = (e: KeyboardEvent) => {
    if (disabled) return;
    const last = options.length - 1;
    const move = (i: number) => {
      e.preventDefault();
      if (!open) openList();
      setActive(Math.max(0, Math.min(last, i)));
    };
    switch (e.key) {
      case "ArrowDown":
        return move(open ? active + 1 : active);
      case "ArrowUp":
        return move(open ? active - 1 : active);
      case "Home":
        return move(0);
      case "End":
        return move(last);
      case "Enter":
      case " ":
        e.preventDefault();
        return open ? choose(active) : openList();
      case "Escape":
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
        }
        return;
      case "Tab":
        return setOpen(false);
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const now = Date.now();
          typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
          const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
          if (i >= 0) {
            if (open) setActive(i);
            else onChange(options[i].value);
          }
        }
    }
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`ui-select tone-${tone}${open ? " open" : ""} ${className}`}
        style={minWidth ? { minWidth } : undefined}
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKey}
      >
        {icon}
        <span className="ui-select-value" style={current?.style}>
          {current?.label}
        </span>
        <svg className="ui-select-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open &&
        pos &&
        createPortal(
          <ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            className={`ui-select-list tone-${tone}${pos.up ? " up" : ""}`}
            style={{ left: pos.left, top: pos.top, minWidth: pos.width, maxHeight: MAX_LIST }}
          >
            {options.map((o, i) => (
              <li
                key={String(o.value)}
                id={`${id}-${i}`}
                role="option"
                aria-selected={o.value === value}
                className={`${i === active ? "active" : ""}${o.value === value ? " selected" : ""}`}
                data-group={o.group && o.group !== options[i - 1]?.group ? o.group : undefined}
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                <span className="check" aria-hidden="true">
                  {o.value === value ? "✓" : ""}
                </span>
                <span style={o.style}>{o.label}</span>
                {o.hint && <span className="hint">{o.hint}</span>}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  );
}
