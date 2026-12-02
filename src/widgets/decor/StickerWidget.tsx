import { t } from "../../i18n";
import { opt, widgetRegistry, type WidgetProps } from "../registry";
import { isSticker, stickerStyle, twinkles } from "./stickers";

const SIZES: Record<string, number> = { small: 64, medium: 96, large: 128 };

/** #18: one cute sticker (built in or your own) on its own on the desktop. */
export function StickerWidget({ options }: WidgetProps) {
  const def = widgetRegistry["sticker"];
  const raw = opt<string>(def, options, "kind");
  const kind = isSticker(raw) ? raw : "heart";
  const size = SIZES[opt<string>(def, options, "size")] ?? SIZES.medium;
  const twinkle = opt<string>(def, options, "twinkle") !== "off" && twinkles(kind);
  const rotate = Number(opt<number>(def, options, "rotate")) || 0;
  return (
    <div className="sticker-widget">
      <div style={rotate ? { transform: `rotate(${rotate}deg)` } : undefined}>
        <span className={`sticker-art${twinkle ? " twinkle" : ""}`} role="img" aria-label={t("Sticker")} style={stickerStyle(kind, size)} />
      </div>
    </div>
  );
}
