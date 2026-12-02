/**
 * Stickers for widgets (Look panel) and the Sticker widget.
 * - Built in: assets/stickers/<kind>.png (128 px, cut from the sticker sheet).
 * - Your own: pictures you added, copied into StephsCal's picture folder;
 *   their kind is "my:<file name>" (settings.customStickers lists them).
 */
import { msg } from "../../i18n";
import { convertFileSrc } from "@tauri-apps/api/core";
import { isImageName } from "../../settings/schema";

const FILES = import.meta.glob("../../../assets/stickers/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const urlOf = (kind: string) => Object.entries(FILES).find(([p]) => p.endsWith(`/${kind}.png`))?.[1];

export const STICKERS = [
  { kind: "heart", label: msg("Heart") },
  { kind: "sparkle", label: msg("Sparkle"), twinkle: true },
  { kind: "star", label: msg("Star"), twinkle: true },
  { kind: "bow", label: msg("Bow") },
  { kind: "cherries", label: msg("Cherries") },
  { kind: "butterfly", label: msg("Butterfly") },
  { kind: "flower", label: msg("Flower") },
  { kind: "cloud", label: msg("Cloud") },
  { kind: "strawberry", label: msg("Strawberry") },
  { kind: "rainbow", label: msg("Rainbow") },
  { kind: "moon", label: msg("Moon"), twinkle: true },
  { kind: "sun", label: msg("Sun") },
  { kind: "cupcake", label: msg("Cupcake") },
  { kind: "teddy", label: msg("Teddy bear") },
  { kind: "bunny", label: msg("Bunny") },
  { kind: "kitty", label: msg("Kitty") },
  { kind: "tulip", label: msg("Tulip") },
  { kind: "daisy", label: msg("Daisy") },
  { kind: "clover", label: msg("Clover") },
  { kind: "mushroom", label: msg("Mushroom") },
  { kind: "music", label: msg("Music note") },
  { kind: "letter", label: msg("Love letter") },
  { kind: "gift", label: msg("Gift") },
  { kind: "ice-cream", label: msg("Ice cream") },
  { kind: "heart-pair", label: msg("Two hearts") },
  { kind: "twinkles", label: msg("Twinkles"), twinkle: true },
  { kind: "ribbon", label: msg("Ribbon") },
  { kind: "pearl", label: msg("Pearl") },
  { kind: "boba", label: msg("Bubble tea") },
  { kind: "peach", label: msg("Peach") },
  { kind: "shell", label: msg("Shell") },
  { kind: "crown", label: msg("Crown"), twinkle: true },
] as const;

/** "my:<name>" for a sticker you added yourself. */
export const MY_PREFIX = "my:";
export const myKind = (name: string) => `${MY_PREFIX}${name}`;
export const myName = (kind: string) => (kind.startsWith(MY_PREFIX) && isImageName(kind.slice(MY_PREFIX.length)) ? kind.slice(MY_PREFIX.length) : null);

export const isSticker = (kind: string) => Boolean(urlOf(kind)) || myName(kind) !== null;
export const twinkles = (kind: string) => Boolean(STICKERS.find((s) => s.kind === kind && "twinkle" in s && s.twinkle));

/** Where the sticker's picture is. */
export function stickerUrl(kind: string): string | undefined {
  const mine = myName(kind);
  if (mine) return convertFileSrc(mine, "wpicture");
  return urlOf(kind);
}

/** CSS to show one sticker at `size` px. */
export function stickerStyle(kind: string, size: number) {
  const url = stickerUrl(kind) ?? urlOf("heart");
  return {
    width: size,
    height: size,
    backgroundImage: url ? `url("${url}")` : undefined,
    backgroundSize: "contain",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  };
}
