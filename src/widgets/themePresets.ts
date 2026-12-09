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

/**
 * A moving layer behind the widget's content, for themes that move. It's on
 * the body (scaled with the widget, and clipped even when a frame lets the
 * card overflow). Animated themes follow the rules in
 * docs/plans/animated-themes.md: only `transform`/`translate`/`opacity`
 * move, at most two layers, slow cycles.
 */
const layer = (pseudo: "before" | "after", css: string) => `.widget-body::${pseudo} {
  content: "";
  position: absolute;
  z-index: -1;
  pointer-events: none;
${css}
}`;
/** Two moving layers; the body becomes its own stack so they sit above the card and below the text. */
const moving = (before: string, after: string) => `.widget-body {
  isolation: isolate;
}
${layer("before", before)}
${layer("after", after)}`;

/**
 * Drawn sprites falling in a layer `inset: -FALL px` above the widget: each
 * `[sprite, x, y, width]` repeats every FALL px down to the tallest widget
 * (t4, 680 px), so moving the layer down FALL px loops seamlessly. Sprites
 * come from assets/theme-sprites through `--sprite-*` (widgets.css).
 */
const FALL = 180;
const falling = (sprites: [string, string, number, number][]) =>
  sprites
    .flatMap(([sprite, x, y, w]) =>
      [0, 1, 2, 3, 4].map((k) => `var(--sprite-${sprite}) ${x} ${y + k * FALL}px / ${w}px auto no-repeat`),
    )
    .join(",\n    ");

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
  {
    key: "sakura-drift",
    name: msg("Sakura drift"),
    swatch: "var(--sprite-sakura-1) 14% 24% / 13px auto no-repeat, var(--sprite-sakura-7) 28% 78% / 14px auto no-repeat, var(--sprite-sakura-2) 84% 82% / 12px auto no-repeat, linear-gradient(#fff6f8, #ffe6ee)",
    ink: "#6a3d4d",
    theme: {
      base: "paper", background: "#fff3f6", text: "#6a3d4d", muted: "#a77486", accent: "#e8799c", border: "",
      css: `& {
  background: linear-gradient(180deg, #fff6f8, #ffeaf0);
  border: 1.5px solid #ffd0dc;
  border-radius: 20px;
  box-shadow: ${SHADOW};
}
${font(QUICKSAND)}
${moving(`  inset: -${FALL}px -12px 0;
  background:
    ${falling([["sakura-1", "18%", 30, 18], ["sakura-3", "74%", 112, 15], ["sakura-7", "48%", 160, 17], ["sakura-6", "30%", 96, 16]])};
  animation: fall 19s linear infinite, sway 5s ease-in-out infinite alternate;`, `  inset: -${FALL}px -12px 0;
  background:
    ${falling([["sakura-2", "40%", 64, 15], ["sakura-5", "90%", 150, 16], ["sakura-8", "8%", 100, 17], ["sakura-4", "64%", 6, 13]])};
  opacity: 0.9;
  animation: fall 27s linear -9s infinite, sway 7s ease-in-out -3s infinite alternate;`)}
@keyframes fall {
  from { translate: 0 0; }
  to { translate: 0 ${FALL}px; }
}
@keyframes sway {
  from { transform: translateX(-7px); }
  to { transform: translateX(7px); }
}`,
    },
  },
  {
    key: "twinkle-night",
    name: msg("Twinkle night"),
    swatch: "radial-gradient(2px 2px at 20% 30%, #fff 97%, transparent), radial-gradient(1.5px 1.5px at 70% 20%, #fff 97%, transparent), radial-gradient(1px 1px at 50% 70%, #fff 97%, transparent), linear-gradient(115deg, transparent 58%, rgba(255, 255, 255, 0.9) 60%, transparent 61%) 0 0 / 60% 40% no-repeat, linear-gradient(160deg, #141b3a, #2a2152)",
    ink: "#eef0ff",
    theme: {
      base: "dark", background: "#1a1f44", text: "#eef0ff", muted: "#a9b0d6", accent: "#ffd36b", border: "",
      css: `& {
  background:
    radial-gradient(circle 7px at calc(100% - 15px) calc(100% - 22px), #2a2152 96%, transparent),
    radial-gradient(circle 8px at calc(100% - 20px) calc(100% - 19px), #ffd36b 96%, transparent),
    radial-gradient(1.5px 1.5px at 8% 18%, #fff 97%, transparent),
    radial-gradient(1px 1px at 22% 64%, rgba(255, 255, 255, 0.8) 97%, transparent),
    radial-gradient(1.5px 1.5px at 66% 30%, #fff 97%, transparent),
    radial-gradient(1px 1px at 95% 52%, #ffe9a8 97%, transparent),
    linear-gradient(160deg, #141b3a, #2a2152);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 20px;
  box-shadow: ${SHADOW};
}
${moving(`  inset: 0;
  background:
    radial-gradient(2px 2px at 37% 12%, #ffe9a8 97%, transparent),
    radial-gradient(1.5px 1.5px at 52% 84%, #fff 97%, transparent),
    radial-gradient(2px 2px at 79% 72%, #fff 97%, transparent),
    radial-gradient(1.5px 1.5px at 92% 14%, #fff 97%, transparent),
    radial-gradient(1.5px 1.5px at 14% 88%, #fff 97%, transparent),
    radial-gradient(2px 2px at 28% 40%, #fff 97%, transparent);
  animation: twinkle 4.6s ease-in-out infinite alternate;`, `  top: 16%;
  left: 6%;
  width: 72px;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.95));
  opacity: 0;
  animation: shoot 21s linear 6s infinite;`)}
@keyframes twinkle {
  from { opacity: 1; }
  to { opacity: 0.15; }
}
@keyframes shoot {
  0% { opacity: 0; transform: translate(0, 0) rotate(20deg); }
  1% { opacity: 1; }
  5% { opacity: 0; transform: translate(170px, 62px) rotate(20deg); }
  100% { opacity: 0; transform: translate(170px, 62px) rotate(20deg); }
}`,
    },
  },
  {
    key: "drifting-clouds",
    name: msg("Drifting clouds"),
    swatch: "radial-gradient(circle 12px at 20% 110%, #fff 97%, transparent), radial-gradient(circle 15px at 55% 118%, #fff 97%, transparent), radial-gradient(circle 12px at 88% 110%, #fff 97%, transparent), radial-gradient(ellipse 12px 5px at 30% 30%, rgba(255, 255, 255, 0.7) 96%, transparent), radial-gradient(ellipse 10px 4px at 75% 22%, rgba(255, 255, 255, 0.7) 96%, transparent), linear-gradient(#a6d6ff, #e4f3ff)",
    ink: "#2f4a72",
    theme: {
      base: "paper", background: "#d8eeff", text: "#2f4a72", muted: "#5d7aa3", accent: "#5aa9f5", border: "",
      css: `& {
  background: linear-gradient(180deg, #a6d6ff, #e4f3ff);
  border: none;
  border-radius: 26px;
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.75), ${SHADOW};
}
${font(FREDOKA)}
${moving(`  left: 0;
  bottom: -2px;
  width: 200%;
  height: 76px;
  background:
    radial-gradient(circle 34px at 0% calc(100% + 14px), #fff 97%, transparent),
    radial-gradient(circle 30px at 26% calc(100% + 12px), #fff 97%, transparent),
    radial-gradient(circle 38px at 52% calc(100% + 18px), #fff 97%, transparent),
    radial-gradient(circle 30px at 77% calc(100% + 10px), #fff 97%, transparent),
    radial-gradient(circle 34px at 100% calc(100% + 14px), #fff 97%, transparent);
  background-size: 50% 100%;
  animation: drift 52s linear infinite;`, `  left: 0;
  top: 12px;
  width: 200%;
  height: 40px;
  background:
    radial-gradient(ellipse 26px 10px at 22% 62%, #fff 96%, transparent),
    radial-gradient(ellipse 14px 9px at 18% 42%, #fff 96%, transparent),
    radial-gradient(ellipse 22px 9px at 68% 44%, #fff 96%, transparent),
    radial-gradient(ellipse 12px 8px at 72% 28%, #fff 96%, transparent);
  background-size: 50% 100%;
  opacity: 0.6;
  animation: drift 88s linear -30s infinite;`)}
@keyframes drift {
  from { translate: 0 0; }
  to { translate: -50% 0; }
}`,
    },
  },
  {
    key: "soda-pop",
    name: msg("Soda pop"),
    swatch: "radial-gradient(circle 5px at 80% 30%, transparent 3px, rgba(255,255,255,0.8) 3.5px 4.5px, transparent 5px), radial-gradient(circle 4px at 65% 65%, transparent 2px, rgba(255,255,255,0.8) 2.5px 3.5px, transparent 4px), radial-gradient(circle 3px at 30% 50%, transparent 1.5px, rgba(255,255,255,0.8) 2px 3px, transparent 3px), linear-gradient(160deg, #ffd8bf, #ffb6c8)",
    ink: "#6b3434",
    theme: {
      base: "paper", background: "#ffd3c2", text: "#6b3434", muted: "#a46262", accent: "#ff7a59", border: "",
      css: `& {
  background: linear-gradient(160deg, #ffdcc4, #ffb9c9);
  border: 2px solid rgba(255, 255, 255, 0.7);
  border-radius: 24px;
  box-shadow: ${SHADOW};
}
${font(FREDOKA)}
${moving(`  inset: 0 -10px -150px;
  background:
    radial-gradient(circle 8px at 82% 24px, transparent 5px, rgba(255, 255, 255, 0.75) 5.5px 7px, transparent 7.5px),
    radial-gradient(circle 6px at 12% 70px, transparent 4px, rgba(255, 255, 255, 0.7) 4.5px 5.5px, transparent 6px),
    radial-gradient(circle 5px at 58% 118px, transparent 3px, rgba(255, 255, 255, 0.7) 3.5px 4.5px, transparent 5px);
  background-size: 100% 150px;
  animation: rise 11s linear infinite, wobble 3.5s ease-in-out infinite alternate;`, `  inset: 0 -10px -150px;
  background:
    radial-gradient(circle 10px at 30% 40px, transparent 7px, rgba(255, 255, 255, 0.65) 7.5px 9px, transparent 9.5px),
    radial-gradient(circle 4px at 92% 96px, transparent 2px, rgba(255, 255, 255, 0.7) 2.5px 3.5px, transparent 4px),
    radial-gradient(circle 6px at 70% 138px, transparent 4px, rgba(255, 255, 255, 0.6) 4.5px 5.5px, transparent 6px);
  background-size: 100% 150px;
  animation: rise 16s linear -6s infinite, wobble 4.5s ease-in-out -2s infinite alternate;`)}
@keyframes rise {
  from { translate: 0 0; }
  to { translate: 0 -150px; }
}
@keyframes wobble {
  from { transform: translateX(-4px); }
  to { transform: translateX(4px); }
}`,
    },
  },
  {
    key: "snow-day",
    name: msg("Snow day"),
    swatch: "radial-gradient(circle 2.5px at 20% 25%, #fff 90%, transparent), radial-gradient(circle 2px at 62% 40%, #fff 90%, transparent), radial-gradient(circle 3px at 84% 18%, #fff 90%, transparent), radial-gradient(circle 2px at 40% 62%, #fff 90%, transparent), radial-gradient(circle 14px at 30% 118%, #fff 97%, transparent), radial-gradient(circle 16px at 78% 122%, #fff 97%, transparent), linear-gradient(#8cb3df, #c9dcf0)",
    ink: "#1d3352",
    theme: {
      base: "paper", background: "#b4cfec", text: "#1d3352", muted: "#3f5b7e", accent: "#3f7fd1", border: "",
      css: `& {
  background:
    radial-gradient(ellipse 70px 14px at 14% 100%, #f4f8fd 96%, transparent),
    radial-gradient(ellipse 90px 16px at 62% calc(100% + 3px), #eaf2fb 96%, transparent),
    radial-gradient(ellipse 70px 13px at 100% 100%, #f4f8fd 96%, transparent),
    linear-gradient(180deg, #8cb3df, #c9dcf0);
  border: 2px solid rgba(255, 255, 255, 0.8);
  border-radius: 22px;
  box-shadow: ${SHADOW};
}
${font(NUNITO)}
${moving(`  inset: -150px -12px 0;
  background:
    radial-gradient(circle 4.5px at 12% 20px, #fff 62%, rgba(255, 255, 255, 0)),
    radial-gradient(circle 4px at 46% 84px, #fff 62%, rgba(255, 255, 255, 0)),
    radial-gradient(circle 4.5px at 80% 46px, #fff 62%, rgba(255, 255, 255, 0)),
    radial-gradient(circle 4px at 30% 118px, #fff 62%, rgba(255, 255, 255, 0)),
    radial-gradient(circle 4px at 64% 136px, #fff 62%, rgba(255, 255, 255, 0));
  background-size: 100% 150px;
  animation: snow 13s linear infinite, drift 4s ease-in-out infinite alternate;`, `  inset: -110px -12px 0;
  background:
    radial-gradient(circle 2.5px at 28% 14px, #fff 62%, rgba(255, 255, 255, 0)),
    radial-gradient(circle 2.5px at 58% 52px, #fff 62%, rgba(255, 255, 255, 0)),
    radial-gradient(circle 2.5px at 90% 30px, #fff 62%, rgba(255, 255, 255, 0)),
    radial-gradient(circle 2px at 6% 80px, #fff 62%, rgba(255, 255, 255, 0)),
    radial-gradient(circle 2.5px at 72% 96px, #fff 62%, rgba(255, 255, 255, 0));
  background-size: 100% 110px;
  opacity: 0.85;
  animation: snow-far 19s linear infinite, drift 6s ease-in-out -2s infinite alternate;`)}
@keyframes snow {
  from { translate: 0 0; }
  to { translate: 0 150px; }
}
@keyframes snow-far {
  from { translate: 0 0; }
  to { translate: 0 110px; }
}
@keyframes drift {
  from { transform: translateX(-6px); }
  to { transform: translateX(6px); }
}`,
    },
  },
  {
    key: "aurora",
    name: msg("Aurora"),
    swatch: "radial-gradient(ellipse 70% 40% at 30% 40%, rgba(80, 230, 170, 0.55), transparent 70%), radial-gradient(ellipse 60% 35% at 72% 30%, rgba(160, 110, 255, 0.5), transparent 70%), linear-gradient(170deg, #0a1022, #0f1a33 55%, #171530)",
    ink: "#eaf4ff",
    theme: {
      base: "dark", background: "#0f1a33", text: "#eaf4ff", muted: "#9fb2cc", accent: "#7cf0c0", border: "",
      css: `& {
  background:
    radial-gradient(1px 1px at 12% 20%, rgba(255, 255, 255, 0.7) 97%, transparent),
    radial-gradient(1px 1px at 58% 12%, rgba(255, 255, 255, 0.6) 97%, transparent),
    radial-gradient(1.5px 1.5px at 86% 24%, rgba(255, 255, 255, 0.7) 97%, transparent),
    linear-gradient(170deg, #0a1022, #0f1a33 55%, #171530);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 20px;
  box-shadow: ${SHADOW};
}
${moving(`  inset: -30% -25%;
  background:
    radial-gradient(ellipse 45% 22% at 32% 42%, rgba(80, 230, 170, 0.38), transparent 70%),
    radial-gradient(ellipse 35% 18% at 62% 34%, rgba(90, 200, 255, 0.22), transparent 70%);
  animation: glow 24s ease-in-out infinite alternate;`, `  inset: -30% -25%;
  background:
    radial-gradient(ellipse 40% 20% at 70% 46%, rgba(160, 110, 255, 0.34), transparent 70%),
    radial-gradient(ellipse 30% 14% at 40% 58%, rgba(255, 120, 200, 0.16), transparent 70%);
  animation: glow-2 33s ease-in-out infinite alternate;`)}
@keyframes glow {
  from { transform: translate(-8%, 3%) rotate(-5deg); opacity: 0.65; }
  to { transform: translate(8%, -3%) rotate(5deg); opacity: 1; }
}
@keyframes glow-2 {
  from { transform: translate(7%, -2%) rotate(4deg) scale(1); opacity: 1; }
  to { transform: translate(-7%, 3%) rotate(-4deg) scale(1.1); opacity: 0.6; }
}`,
    },
  },
];
