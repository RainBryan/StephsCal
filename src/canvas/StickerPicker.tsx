import { t } from "../i18n";
import { createContext, useContext, useState, type ReactNode } from "react";
import { myKind, myName, STICKERS, stickerStyle } from "../widgets/decor/stickers";

/** Your own stickers, and how to add and remove them (the canvas keeps them in settings). */
export interface StickerLibrary {
  mine: string[];
  /** Asks for a picture and adds it; resolves to its sticker kind, or null if cancelled. */
  add: () => Promise<string | null>;
  remove: (name: string) => void;
}

const Ctx = createContext<StickerLibrary>({ mine: [], add: async () => null, remove: () => undefined });

export function StickerLibraryProvider({ value, children }: { value: StickerLibrary; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStickerLibrary = () => useContext(Ctx);

/** A grid of every sticker: the built-in ones, then yours (add or remove them here). */
export function StickerPicker({ value, onPick }: { value?: string; onPick: (kind: string) => void }) {
  const lib = useStickerLibrary();
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addOwn = () => {
    setError(null);
    lib
      .add()
      .then((kind) => kind && onPick(kind))
      .catch((e) => setError(typeof e === "string" ? t(e) : t("That picture couldn't be used.")));
  };

  return (
    <div className="sticker-picker">
      <div className="look-sticker-grid">
        {STICKERS.map((st) => (
          <button key={st.kind} className={`look-sticker-pick${value === st.kind ? " on" : ""}`} title={t(st.label)} aria-label={t(st.label)} onClick={() => onPick(st.kind)}>
            <span style={stickerStyle(st.kind, 30)} />
          </button>
        ))}
      </div>
      <span className="sticker-picker-head">{t("Your stickers")}</span>
      <div className="look-sticker-grid">
        {lib.mine.map((name) => {
          const kind = myKind(name);
          return (
            <div key={name} className="my-sticker">
              <button className={`look-sticker-pick${value === kind ? " on" : ""}`} title={t("Your sticker")} aria-label={t("Your sticker")} onClick={() => onPick(kind)}>
                <span style={stickerStyle(kind, 30)} />
              </button>
              <button
                className={`my-sticker-remove${confirm === name ? " confirm" : ""}`}
                title={confirm === name ? t("Click again to remove it everywhere") : t("Remove this sticker")}
                aria-label={t("Remove this sticker")}
                onBlur={() => setConfirm(null)}
                onClick={() => {
                  if (confirm !== name) return setConfirm(name);
                  setConfirm(null);
                  lib.remove(name);
                }}
              >
                {confirm === name ? t("Remove?") : "×"}
              </button>
            </div>
          );
        })}
        <button className="look-sticker-pick add" title={t("Add your own sticker from a picture")} aria-label={t("Add your own sticker")} onClick={addOwn}>
          +
        </button>
      </div>
      {error && <p className="look-error">{error}</p>}
    </div>
  );
}

/** Is this kind one of your own stickers? */
export const isMine = (kind: string) => myName(kind) !== null;
