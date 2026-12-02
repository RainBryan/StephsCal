/**
 * Ready-made themes (Appearance -> More themes). Each is an ordinary custom
 * theme, colors plus CSS, so picking one adds a copy to your themes that you
 * can change in the theme maker. Their CSS goes through the same cleaning as
 * yours (themeCss.ts) and must never load anything from the internet.
 */
import { msg } from "../i18n";
import type { CustomTheme } from "../settings/schema";

export interface ThemePreset {
  key: string;
  /** English, shown through t(). */
  name: string;
  /** The tile: a CSS background and the color of its "Aa". */
  swatch: string;
  ink: string;
  theme: Omit<CustomTheme, "id" | "name">;
}

/** Sets a built-in font for everything in the widget. */
const font = (stack: string) => `.widget-body {
  font-family: ${stack};
  --font: ${stack};
  --font-display: ${stack};
}`;
const NUNITO = '"Nunito Variable", "Segoe UI", sans-serif';
const FREDOKA = '"Fredoka Variable", "Segoe UI", sans-serif';
const QUICKSAND = '"Quicksand Variable", "Segoe UI", sans-serif';
const BALOO = '"Baloo 2 Variable", "Segoe UI", sans-serif';
const MONO = '"Cascadia Mono", Consolas, monospace';

const SHADOW = "0 10px 22px rgba(0, 0, 0, 0.28)";

/** Gingham: two crossing stripes of `c` over `bg`. */
const gingham = (c: string, bg: string) => `repeating-linear-gradient(0deg, ${c} 0 12px, transparent 12px 24px),
    repeating-linear-gradient(90deg, ${c} 0 12px, transparent 12px 24px),
    ${bg}`;

export const THEME_PRESETS: ThemePreset[] = [
  {
    key: "taped-paper",
    name: msg("Taped paper"),
    swatch: "linear-gradient(90deg, transparent 38%, rgba(226, 208, 162, 0.9) 38% 62%, transparent 62%) top / 100% 9px no-repeat, linear-gradient(#fdfcf8, #f4f2ea)",
    ink: "#2b2d33",
    theme: {
      base: "paper", background: "", text: "#2b2d33", muted: "#6b6f78", accent: "", border: "",
      css: `& {
  overflow: visible;
  background: linear-gradient(180deg, #fdfcf8, #f4f2ea);
  border: none;
  border-radius: 2px;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.1)) drop-shadow(0 8px 14px rgba(0, 0, 0, 0.2));
}
&::after {
  content: "";
  position: absolute;
  top: -12px;
  left: 50%;
  width: 96px;
  height: 26px;
  transform: translateX(-50%) rotate(-2deg);
  background: linear-gradient(180deg, rgba(238, 224, 186, 0.86), rgba(226, 208, 162, 0.82));
  clip-path: polygon(2% 0, 98% 0, 100% 20%, 97.5% 40%, 100% 60%, 97.5% 80%, 99% 100%, 1% 100%, 2.5% 80%, 0 60%, 2.5% 40%, 0 20%);
  pointer-events: none;
  z-index: 3;
}`,
    },
  },
  {
    key: "notebook",
    name: msg("Notebook"),
    swatch: "linear-gradient(90deg, transparent 18%, #e58a9b 18% 20%, transparent 20%), repeating-linear-gradient(180deg, #fbfaf4 0 8px, #a9bfe3 8px 9px)",
    ink: "#2b2d33",
    theme: {
      base: "paper", background: "", text: "#2b2d33", muted: "#6b6f78", accent: "", border: "",
      css: `& {
  overflow: visible;
  background: transparent;
  border: none;
  border-radius: 3px;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.12)) drop-shadow(0 6px 12px rgba(0, 0, 0, 0.22));
}
&::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background:
    linear-gradient(90deg, transparent 23px, rgba(222, 110, 130, 0.8) 23px, rgba(222, 110, 130, 0.8) 24.5px, transparent 24.5px),
    repeating-linear-gradient(180deg, transparent 0, transparent 21px, rgba(110, 145, 205, 0.4) 21px, rgba(110, 145, 205, 0.4) 22px),
    linear-gradient(180deg, #fbfaf4, #f3f1e8);
  background-position: 0 0, 0 26px, 0 0;
  background-repeat: no-repeat, repeat-y, no-repeat;
  -webkit-mask: radial-gradient(circle at 10px 50%, transparent 4px, #000 4.5px) 0 8px / 100% 24px;
  mask: radial-gradient(circle at 10px 50%, transparent 4px, #000 4.5px) 0 8px / 100% 24px;
}
.widget-body {
  padding-left: 32px;
}`,
    },
  },
  {
    key: "strawberry-milk",
    name: msg("Strawberry milk"),
    swatch: gingham("rgba(255, 170, 200, 0.45)", "#fff7fa"),
    ink: "#6d3b4e",
    theme: {
      base: "paper", background: "#fff7fa", text: "#6d3b4e", muted: "#b07a8e", accent: "#ff6fa8", border: "",
      css: `& {
  background:
    ${gingham("rgba(255, 170, 200, 0.26)", "#fff7fa")};
  border: 2.5px solid #ffb3cd;
  border-radius: 24px;
  box-shadow: 0 5px 0 #ff9fc0, ${SHADOW};
}
${font(NUNITO)}`,
    },
  },
  {
    key: "cloud-nine",
    name: msg("Cloud nine"),
    swatch: "radial-gradient(circle 12px at 20% 110%, #fff 97%, transparent), radial-gradient(circle 15px at 55% 118%, #fff 97%, transparent), radial-gradient(circle 12px at 88% 110%, #fff 97%, transparent), linear-gradient(#a6d6ff, #e4f3ff)",
    ink: "#2f4a72",
    theme: {
      base: "paper", background: "#d8eeff", text: "#2f4a72", muted: "#5d7aa3", accent: "#5aa9f5", border: "",
      css: `& {
  background:
    radial-gradient(circle 34px at 6% calc(100% + 14px), #fff 97%, transparent),
    radial-gradient(circle 42px at 24% calc(100% + 24px), #fff 97%, transparent),
    radial-gradient(circle 34px at 43% calc(100% + 16px), #fff 97%, transparent),
    radial-gradient(circle 46px at 64% calc(100% + 28px), #fff 97%, transparent),
    radial-gradient(circle 36px at 86% calc(100% + 15px), #fff 97%, transparent),
    radial-gradient(circle 30px at 100% calc(100% + 6px), #fff 97%, transparent),
    linear-gradient(180deg, #a6d6ff, #e4f3ff);
  border: none;
  border-radius: 26px;
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.75), ${SHADOW};
}
${font(FREDOKA)}`,
    },
  },
  {
    key: "lavender-dream",
    name: msg("Lavender dream"),
    swatch: "linear-gradient(135deg, #efe3ff, #ffe1f1 55%, #e0efff)",
    ink: "#4d3d73",
    theme: {
      base: "paper", background: "#f1e6ff", text: "#4d3d73", muted: "#8a7bb0", accent: "#a57cff", border: "",
      css: `& {
  background: linear-gradient(135deg, #efe3ff 0%, #ffe1f1 55%, #e0efff 100%);
  border: 2px solid rgba(255, 255, 255, 0.85);
  border-radius: 28px;
  box-shadow: ${SHADOW};
}
&::after {
  content: "✦ ⋆ ✧";
  position: absolute;
  right: 16px;
  bottom: 12px;
  color: #c39bff;
  font-size: 13px;
  letter-spacing: 4px;
  pointer-events: none;
}
${font(QUICKSAND)}`,
    },
  },
  {
    key: "mint-choco",
    name: msg("Mint choco"),
    swatch: "radial-gradient(circle, #fff 2px, transparent 2.5px) 0 0 / 10px 10px, #cdeedd",
    ink: "#2f5446",
    theme: {
      base: "paper", background: "#d4f3e3", text: "#2f5446", muted: "#5f8576", accent: "#7a4a2f", border: "",
      css: `& {
  background:
    radial-gradient(circle, rgba(255, 255, 255, 0.8) 2.5px, transparent 3px) 0 0 / 20px 20px,
    radial-gradient(circle, rgba(255, 255, 255, 0.8) 2.5px, transparent 3px) 10px 10px / 20px 20px,
    #cdeedd;
  border: 2.5px solid #9fdcbc;
  border-radius: 22px;
  box-shadow: 0 5px 0 #8ccfa9, ${SHADOW};
}
${font(BALOO)}`,
    },
  },
  {
    key: "peach-soda",
    name: msg("Peach soda"),
    swatch: "radial-gradient(circle 5px at 80% 30%, transparent 3px, rgba(255,255,255,0.8) 3.5px 4.5px, transparent 5px), radial-gradient(circle 4px at 65% 65%, transparent 2px, rgba(255,255,255,0.8) 2.5px 3.5px, transparent 4px), linear-gradient(160deg, #ffd8bf, #ffb6c8)",
    ink: "#6b3434",
    theme: {
      base: "paper", background: "#ffd3c2", text: "#6b3434", muted: "#a46262", accent: "#ff7a59", border: "",
      css: `& {
  background:
    radial-gradient(circle 10px at calc(100% - 26px) 22px, transparent 7px, rgba(255, 255, 255, 0.75) 7.5px 9px, transparent 9.5px),
    radial-gradient(circle 6px at calc(100% - 48px) 44px, transparent 4px, rgba(255, 255, 255, 0.75) 4.5px 5.5px, transparent 6px),
    radial-gradient(circle 8px at calc(100% - 20px) 62px, transparent 5px, rgba(255, 255, 255, 0.7) 5.5px 7px, transparent 7.5px),
    radial-gradient(circle 7px at calc(100% - 64px) 14px, transparent 4.5px, rgba(255, 255, 255, 0.65) 5px 6.5px, transparent 7px),
    radial-gradient(circle 5px at 18px calc(100% - 20px), transparent 3px, rgba(255, 255, 255, 0.7) 3.5px 4.5px, transparent 5px),
    radial-gradient(circle 8px at 40px calc(100% - 36px), transparent 5px, rgba(255, 255, 255, 0.6) 5.5px 7px, transparent 7.5px),
    linear-gradient(160deg, #ffdcc4, #ffb9c9);
  border: 2px solid rgba(255, 255, 255, 0.7);
  border-radius: 24px;
  box-shadow: ${SHADOW};
}
${font(FREDOKA)}`,
    },
  },
  {
    key: "bubblegum",
    name: msg("Bubblegum"),
    swatch: "#ffc4de",
    ink: "#7a2650",
    theme: {
      base: "paper", background: "#ffc8e0", text: "#7a2650", muted: "#a65580", accent: "#ff4fa0", border: "",
      css: `& {
  background: linear-gradient(180deg, #ffd2e6, #ffbcd9);
  border: none;
  border-radius: 26px;
  outline: 2px dashed rgba(255, 255, 255, 0.95);
  outline-offset: -7px;
  box-shadow: 0 5px 0 #ff97c6, ${SHADOW};
}
${font(NUNITO)}`,
    },
  },
  {
    key: "sakura",
    name: msg("Sakura"),
    swatch: "radial-gradient(ellipse 6px 4px at 78% 30%, #ffb3c8 97%, transparent), radial-gradient(ellipse 5px 3px at 88% 60%, #ffc6d6 97%, transparent), radial-gradient(ellipse 4px 3px at 20% 75%, #ffc6d6 97%, transparent), #fff3f6",
    ink: "#6a3d4d",
    theme: {
      base: "paper", background: "#fff3f6", text: "#6a3d4d", muted: "#a77486", accent: "#e8799c", border: "",
      css: `& {
  background:
    radial-gradient(ellipse 9px 6px at calc(100% - 30px) 18px, #ffb7cb 96%, transparent),
    radial-gradient(ellipse 7px 5px at calc(100% - 14px) 40px, #ffc9d8 96%, transparent),
    radial-gradient(ellipse 6px 4px at calc(100% - 52px) 34px, #ffd3df 96%, transparent),
    radial-gradient(ellipse 7px 5px at 16px calc(100% - 16px), #ffc9d8 96%, transparent),
    radial-gradient(ellipse 5px 4px at 34px calc(100% - 9px), #ffd3df 96%, transparent),
    linear-gradient(180deg, #fff6f8, #ffeaf0);
  border: 1.5px solid #ffd0dc;
  border-radius: 20px;
  box-shadow: ${SHADOW};
}
${font(QUICKSAND)}`,
    },
  },
  {
    key: "lemonade",
    name: msg("Lemonade"),
    swatch: gingham("rgba(255, 210, 80, 0.45)", "#fffbe6"),
    ink: "#5c4a12",
    theme: {
      base: "paper", background: "#fff9df", text: "#5c4a12", muted: "#94803f", accent: "#f0a500", border: "",
      css: `& {
  background:
    ${gingham("rgba(255, 214, 90, 0.26)", "#fffbe8")};
  border: 2.5px solid #ffd86e;
  border-radius: 22px;
  box-shadow: 0 5px 0 #f7c948, ${SHADOW};
}
${font(NUNITO)}`,
    },
  },
  {
    key: "starry-night",
    name: msg("Starry night"),
    swatch: "radial-gradient(1.5px 1.5px at 20% 30%, #fff 97%, transparent), radial-gradient(1.5px 1.5px at 70% 20%, #fff 97%, transparent), radial-gradient(1px 1px at 50% 70%, #fff 97%, transparent), radial-gradient(1.5px 1.5px at 85% 65%, #ffe9a8 97%, transparent), linear-gradient(160deg, #141b3a, #2a2152)",
    ink: "#eef0ff",
    theme: {
      base: "dark", background: "#1a1f44", text: "#eef0ff", muted: "#a9b0d6", accent: "#ffd36b", border: "",
      css: `& {
  background:
    radial-gradient(1.5px 1.5px at 8% 18%, #fff 97%, transparent),
    radial-gradient(1px 1px at 22% 64%, rgba(255, 255, 255, 0.8) 97%, transparent),
    radial-gradient(1.5px 1.5px at 37% 12%, #ffe9a8 97%, transparent),
    radial-gradient(1px 1px at 52% 84%, rgba(255, 255, 255, 0.8) 97%, transparent),
    radial-gradient(1.5px 1.5px at 66% 30%, #fff 97%, transparent),
    radial-gradient(1px 1px at 79% 72%, rgba(255, 255, 255, 0.8) 97%, transparent),
    radial-gradient(1.5px 1.5px at 92% 14%, #fff 97%, transparent),
    radial-gradient(1px 1px at 95% 52%, #ffe9a8 97%, transparent),
    linear-gradient(160deg, #141b3a, #2a2152);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 20px;
  box-shadow: ${SHADOW};
}
&::after {
  content: "☾";
  position: absolute;
  right: 14px;
  bottom: 8px;
  color: #ffd36b;
  font-size: 16px;
  opacity: 0.85;
  pointer-events: none;
}`,
    },
  },
  {
    key: "retro-terminal",
    name: msg("Retro terminal"),
    swatch: "repeating-linear-gradient(180deg, rgba(125, 255, 154, 0.08) 0 1px, transparent 1px 3px), #0b0f0b",
    ink: "#7dff9a",
    theme: {
      base: "dark", background: "#0b0f0b", text: "#7dff9a", muted: "#45b363", accent: "#7dff9a", border: "#1f3a26",
      css: `& {
  background:
    repeating-linear-gradient(180deg, rgba(0, 0, 0, 0.28) 0 1px, transparent 1px 3px),
    radial-gradient(ellipse at center, #102214, #070a07);
  border-radius: 10px;
  box-shadow: inset 0 0 24px rgba(125, 255, 154, 0.08), ${SHADOW};
  text-shadow: 0 0 6px rgba(125, 255, 154, 0.45);
}
${font(MONO)}`,
    },
  },
];
