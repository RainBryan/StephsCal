/**
 * StephsCal's languages.
 *
 * Text is written in English right in the code and passed through `t()`:
 * `t("Refresh all")`, `t("Synced {time} ago", { time })`. Each other language
 * has a catalog (src/i18n/<code>.ts) mapping the English text to its own; a
 * missing entry falls back to English. `tn()` handles counts with each
 * language's plural rules (Intl.PluralRules): catalogs give the forms as
 * `{ one, few, many, other }`. i18n.test.ts checks every catalog has every
 * string used in the code.
 *
 * The language comes from settings (`general.language`); "system" means the
 * Windows display language (WebView2 reports it as navigator.languages).
 * Windows give every root a chance to call `setLanguage` before rendering.
 */
import { de } from "./de";
import { es } from "./es";
import { fr } from "./fr";
import { hi } from "./hi";
import { id } from "./id";
import { ja } from "./ja";
import { ptBR } from "./pt-BR";
import { ru } from "./ru";
import { zhCN } from "./zh-CN";

export type Plural = { one?: string; two?: string; few?: string; many?: string; other: string };
export type Catalog = Record<string, string | Plural>;

export const LANGUAGES: Array<{ code: string; native: string; english: string }> = [
  { code: "en", native: "English", english: "English" },
  { code: "es", native: "Español", english: "Spanish" },
  { code: "pt-BR", native: "Português (Brasil)", english: "Portuguese (Brazil)" },
  { code: "zh-CN", native: "中文（简体）", english: "Chinese (Simplified)" },
  { code: "hi", native: "हिन्दी", english: "Hindi" },
  { code: "fr", native: "Français", english: "French" },
  { code: "de", native: "Deutsch", english: "German" },
  { code: "ja", native: "日本語", english: "Japanese" },
  { code: "ru", native: "Русский", english: "Russian" },
  { code: "id", native: "Bahasa Indonesia", english: "Indonesian" },
];

export const CATALOGS: Record<string, Catalog> = { es, "pt-BR": ptBR, "zh-CN": zhCN, hi, fr, de, ja, ru, id };

/** The supported language closest to a BCP 47 tag ("pt-PT" -> "pt-BR", "zh-TW" -> "zh-CN"), or null. */
export function match(tag: string): string | null {
  const t = tag.toLowerCase();
  const exact = LANGUAGES.find((l) => l.code.toLowerCase() === t);
  if (exact) return exact.code;
  const base = t.split("-")[0];
  return LANGUAGES.find((l) => l.code.toLowerCase().split("-")[0] === base)?.code ?? null;
}

/** Windows' display language, if StephsCal speaks it; else English. */
export function systemLanguage(tags: readonly string[] = typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language]): string {
  for (const tag of tags) {
    const m = match(tag);
    if (m) return m;
  }
  return "en";
}

/** "system" or a language code -> the language to show. */
export const resolveLanguage = (pref: string | undefined) => (!pref || pref === "system" ? systemLanguage() : (match(pref) ?? "en"));

let current = "en";
let currentLocale = "en";
const subs = new Set<() => void>();

/** Windows' own variant of a language when it's the one shown ("en-GB" for English), for dates and numbers. */
function localeFor(code: string): string {
  const tags = typeof navigator === "undefined" ? [] : (navigator.languages ?? [navigator.language]);
  return tags.find((tag) => match(tag) === code) ?? code;
}

/** Sets the language to show (a code, or "system"). Cheap when nothing changes. */
export function setLanguage(pref: string | undefined) {
  const next = resolveLanguage(pref);
  if (next === current) return;
  current = next;
  currentLocale = localeFor(next);
  if (typeof document !== "undefined") document.documentElement.lang = next;
  subs.forEach((f) => f());
}

export const language = () => current;
/** For Intl date and number formatting: the app's language (in Windows' regional variant when it matches). */
export const locale = () => currentLocale;

export function onLanguageChange(f: () => void): () => void {
  subs.add(f);
  return () => void subs.delete(f);
}

const fill = (s: string, vars?: Record<string, string | number>) =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;

/** Translates English text (with `{name}` placeholders). */
export function t(text: string, vars?: Record<string, string | number>): string {
  const entry = current === "en" ? undefined : CATALOGS[current]?.[text];
  const s = typeof entry === "string" ? entry : typeof entry === "object" ? entry.other : text;
  return fill(s, vars);
}

/** Translates a count: `tn(3, "{n} widget", "{n} widgets")`. The catalog key is the plural (`other`) English text. */
export function tn(n: number, one: string, other: string, vars?: Record<string, string | number>): string {
  const all = { n: n.toLocaleString(current), ...vars };
  if (current === "en") return fill(n === 1 ? one : other, all);
  const entry = CATALOGS[current]?.[other];
  if (!entry) return fill(n === 1 ? one : other, all);
  if (typeof entry === "string") return fill(entry, all);
  const form = new Intl.PluralRules(current).select(n) as keyof Plural;
  return fill(entry[form] ?? entry.other, all);
}

/**
 * Marks English text kept in a table (labels, names, descriptions) that is
 * translated later with t(). Returns it unchanged; it's there so
 * i18n.test.ts finds the text.
 */
export const msg = <S extends string>(text: S): S => text;
