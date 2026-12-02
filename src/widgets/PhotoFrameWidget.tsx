import { t } from "../i18n";
import { convertFileSrc } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { ipc } from "../lib/ipc";
import { useNow } from "../lib/useNow";
import { EmptyNote } from "./parts";
import { opt, widgetRegistry, type WidgetProps } from "./registry";

/** A shuffled order of 0..count-1, the same for a given round on every run. */
function shuffledRound(round: number, count: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  let seed = (round * 2654435761) >>> 0 || 1;
  const rand = () => {
    // xorshift32: small and deterministic.
    seed ^= seed << 13;
    seed >>>= 0;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed >>>= 0;
    return seed / 4294967296;
  };
  for (let i = count - 1; i > 0; i--) {
    const k = Math.floor(rand() * (i + 1));
    [order[i], order[k]] = [order[k], order[i]];
  }
  return order;
}

/**
 * Which photo shows in a time slot. In order, or shuffled: each round shows
 * every photo once, and a round never starts with the photo that ended the last.
 */
export function photoIndex(slot: number, count: number, shuffle: boolean): number {
  if (count <= 1) return 0;
  const pos = ((slot % count) + count) % count;
  // Two photos can only alternate.
  if (!shuffle || count === 2) return pos;
  const round = Math.floor(slot / count);
  const order = shuffledRound(round, count);
  const lastBefore = shuffledRound(round - 1, count)[count - 1];
  if (order[0] === lastBefore) [order[0], order[1]] = [order[1], order[0]];
  return order[pos];
}

/** #16: photos from a folder on this PC, changing every few minutes. */
export function PhotoFrameWidget({ options }: WidgetProps) {
  const def = widgetRegistry["photos"];
  const folder = opt<string>(def, options, "folder");
  const minutes = Number(opt<number>(def, options, "interval")) || 5;
  const shuffle = opt<string>(def, options, "order") !== "order";
  const fit = opt<string>(def, options, "fit") === "fit" ? "contain" : "cover";
  const now = useNow(minutes * 60_000);
  const [photos, setPhotos] = useState<string[] | null>(null);
  // Look for new or removed photos about once an hour.
  const hour = Math.floor(now.getTime() / 3_600_000);

  useEffect(() => {
    if (!folder) return setPhotos(null);
    let gone = false;
    ipc
      .listPhotos(folder)
      .then((list) => !gone && setPhotos(list))
      .catch(() => !gone && setPhotos([]));
    return () => {
      gone = true;
    };
  }, [folder, hour]);

  if (!folder) return <EmptyNote>{t("Choose a folder of photos in edit mode")}</EmptyNote>;
  if (photos === null) return null;
  if (photos.length === 0) return <EmptyNote>{t("No photos in this folder")}</EmptyNote>;

  const slot = Math.floor(now.getTime() / (minutes * 60_000));
  const name = photos[photoIndex(slot, photos.length, shuffle)];
  const src = convertFileSrc(`${folder}|${name}`, "photo");
  return (
    <div className="photo-frame">
      {/* Keyed so each new photo fades in. */}
      <img key={src} src={src} alt="" draggable={false} style={{ objectFit: fit }} />
    </div>
  );
}
