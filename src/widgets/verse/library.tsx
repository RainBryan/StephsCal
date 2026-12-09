/** Your own verses (settings.myVerses), shared by the canvas with the options panel. */
import { createContext, useContext, type ReactNode } from "react";
import type { MyVerse } from "../../settings/schema";

export interface VerseLibrary {
  mine: MyVerse[];
  /** Adds a verse and returns its id. */
  add: (ref: string, text: string) => string;
  remove: (id: string) => void;
}

const Ctx = createContext<VerseLibrary>({
  mine: [],
  add: () => "",
  remove: () => undefined,
});

export function VerseLibraryProvider({
  value,
  children,
}: {
  value: VerseLibrary;
  children: ReactNode;
}) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useVerseLibrary = () => useContext(Ctx);

export const newVerseId = () =>
  `v-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
