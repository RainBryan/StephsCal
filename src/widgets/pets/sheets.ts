/**
 * Pet sprite sheets: assets/pets/<animal>.png (8 x 10 frames of 64 px), the
 * optional <animal>-moves.png (8 x 8: walking, running, greeting, ...), and
 * the cat's rolling yarn ball (cat-yarn.png, 8 frames of 32 px). See
 * behavior.ts and docs/pet-sprite-prompts.md.
 */
import type { PetAnimal } from "./behavior";

const SHEETS = import.meta.glob("../../../assets/pets/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export const sheetUrl = (file: string) => Object.entries(SHEETS).find(([path]) => path.endsWith(`/${file}.png`))?.[1];

/** An animal is offered only once its main sheet is in assets/pets (a new one is wired up before its art is drawn). */
export const petHasArt = (animal: PetAnimal) => Boolean(sheetUrl(animal));
