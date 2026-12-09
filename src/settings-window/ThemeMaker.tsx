import { useEffect, useState } from "react";
import { msg, t } from "../i18n";
import { ipc } from "../lib/ipc";
import { customThemeOf, MAX_CUSTOM_THEMES, MAX_THEME_CSS, THEMES, type CustomTheme, type Settings, type Theme } from "../settings/schema";
import { Select } from "../ui/Select";
import type { ThemePreset } from "../widgets/themePresets";
import { Row, Section, Segmented, Swatches } from "./controls";
import { isAnimated } from "../widgets/themeCss";

type Update = (change: (s: Settings) => Settings) => Promise<void>;

/** Built-in theme names, shown through t(). */
export const BUILT_IN_NAMES: Record<Theme, string> = {
  dark: msg("Dark"),
  midnight: msg("Midnight"),
  glass: msg("Glass"),
  frost: msg("Frost"),
  paper: msg("Paper"),
  solid: msg("Solid color"),
  minimal: msg("Minimal"),
  system: msg("Match Windows"),
};

const COLORS = ["#ff6fa8", "#e5484d", "#ff9640", "#ffd54f", "#3fbf7f", "#3a8be0", "#8e6cf0", "#000000", "#1c1c1e", "#ffffff"] as const;

const newId = () => `t-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Makes a new theme from the current look and switches to it. Returns an error to show, if any. */
export async function addTheme(settings: Settings, update: Update, from?: CustomTheme, base: Theme = settings.appearance.theme): Promise<string | null> {
  if (settings.customThemes.length >= MAX_CUSTOM_THEMES) return t("You can keep up to {n} themes. Delete one first.", { n: MAX_CUSTOM_THEMES });
  const n = settings.customThemes.length + 1;
  const theme: CustomTheme = from
    ? { ...from, id: newId(), name: t("{name} copy", { name: from.name }).slice(0, 40) }
    : { id: newId(), name: t("My theme {n}", { n }), base, background: "", text: "", muted: "", accent: "", border: "", css: "" };
  await update((s) => ({ ...s, customThemes: [...s.customThemes, theme], appearance: { ...s.appearance, customTheme: theme.id } }));
  return null;
}

/** Switches to a ready-made theme: your copy of it if you have one unchanged, else a new copy. Returns an error to show, if any. */
export async function addPreset(settings: Settings, update: Update, preset: ThemePreset): Promise<string | null> {
  const have = settings.customThemes.find((x) => x.css === preset.theme.css && x.base === preset.theme.base);
  if (have) {
    await update((s) => ({ ...s, appearance: { ...s.appearance, customTheme: have.id } }));
    return null;
  }
  if (settings.customThemes.length >= MAX_CUSTOM_THEMES) return t("You can keep up to {n} themes. Delete one first.", { n: MAX_CUSTOM_THEMES });
  const theme: CustomTheme = { ...preset.theme, id: newId(), name: t(preset.name) };
  await update((s) => ({ ...s, customThemes: [...s.customThemes, theme], appearance: { ...s.appearance, customTheme: theme.id } }));
  return null;
}

/** Saves a theme to a file. Returns what to say, or null if it was cancelled. */
export async function exportTheme(theme: CustomTheme): Promise<string | null> {
  const { id: _id, ...rest } = theme;
  try {
    return (await ipc.exportSettings(JSON.stringify({ stephscalTheme: 1, theme: rest }, null, 2), "theme")) ? t("Theme exported.") : null;
  } catch (e) {
    return typeof e === "string" ? t(e) : t("Something went wrong. Try again.");
  }
}

/** Deletes one of your themes; widgets using it go back to the theme underneath. */
export function deleteTheme(update: Update, theme: CustomTheme) {
  return update((s) => ({
    ...s,
    customThemes: s.customThemes.filter((x) => x.id !== theme.id),
    appearance: s.appearance.customTheme === theme.id ? { ...s.appearance, customTheme: "", theme: theme.base } : s.appearance,
  }));
}

/** Asks for a theme file and adds it. Returns an error to show, or null. */
export async function importTheme(settings: Settings, update: Update): Promise<string | null> {
  if (settings.customThemes.length >= MAX_CUSTOM_THEMES) return t("You can keep up to {n} themes. Delete one first.", { n: MAX_CUSTOM_THEMES });
  const text = await ipc.importSettings("theme");
  if (text === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return t("That file isn't a StephsCal theme.");
  }
  const raw = data && typeof data === "object" && "theme" in data ? (data as { theme: unknown }).theme : data;
  // A fresh id, so it never clashes; its CSS is cleaned whenever it's used.
  const theme = customThemeOf(raw, newId());
  if (!theme) return t("That file isn't a StephsCal theme.");
  await update((s) => ({ ...s, customThemes: [...s.customThemes, theme], appearance: { ...s.appearance, customTheme: theme.id } }));
  return null;
}

/** A color picker with "the theme's own" as its first choice ("" = own). */
function ColorChoice({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-controls">
      <Segmented
        label={label}
        value={value ? "custom" : "own"}
        onChange={(v) => onChange(v === "own" ? "" : value || "#ff6fa8")}
        options={[
          { value: "own", label: t("Theme's own") },
          { value: "custom", label: t("Custom") },
        ]}
      />
      {value && <Swatches label={label} value={value} colors={COLORS} onChange={onChange} />}
    </div>
  );
}

/** Appearance -> your theme: its name, base, colors and CSS, plus export, copy and delete. */
export function ThemeMaker({ settings, update, theme }: { settings: Settings; update: Update; theme: CustomTheme }) {
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The CSS being typed; widgets only get it when Apply is clicked (or Ctrl+Enter).
  const [draft, setDraft] = useState(theme.css);
  const [applied, setApplied] = useState(false);
  useEffect(() => {
    setDraft(theme.css);
    setApplied(false);
  }, [theme.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = draft !== theme.css;
  const edit = (change: Partial<CustomTheme>) =>
    void update((s) => ({ ...s, customThemes: s.customThemes.map((x) => (x.id === theme.id ? { ...x, ...change } : x)) }));

  const exportIt = async () => {
    const said = await exportTheme(theme);
    if (said) setMessage(said);
  };
  const applyCss = () => {
    if (!dirty) return;
    edit({ css: draft });
    setApplied(true);
  };
  const remove = () => void deleteTheme(update, theme);

  return (
    <Section title={t("Your theme")}>
      <Row label={t("Name")}>
        <input className="text-input" value={theme.name} maxLength={40} onChange={(e) => edit({ name: e.target.value })} onBlur={(e) => !e.target.value.trim() && edit({ name: t("My theme") })} aria-label={t("Theme name")} />
      </Row>
      <Row label={t("Start from")} hint={t("The built-in theme underneath. Glass styles and the rest still apply")}>
        <Select label={t("Start from")} value={theme.base} minWidth={180} onChange={(v) => edit({ base: v as Theme })} options={THEMES.map((b) => ({ value: b, label: t(BUILT_IN_NAMES[b]) }))} />
      </Row>
      <Row label={t("Background")}>
        <ColorChoice label={t("Background")} value={theme.background} onChange={(v) => edit({ background: v })} />
      </Row>
      <Row label={t("Text")}>
        <ColorChoice label={t("Text")} value={theme.text} onChange={(v) => edit({ text: v })} />
      </Row>
      <Row label={t("Secondary text")} hint={t("Times, captions and other quieter text")}>
        <ColorChoice label={t("Secondary text")} value={theme.muted} onChange={(v) => edit({ muted: v })} />
      </Row>
      <Row label={t("Accent")} hint={t("Today marker, headings and highlights")}>
        <ColorChoice label={t("Accent")} value={theme.accent} onChange={(v) => edit({ accent: v })} />
      </Row>
      <Row label={t("Border")}>
        <ColorChoice label={t("Border")} value={theme.border} onChange={(v) => edit({ border: v })} />
      </Row>
      <div className="set-row code-row">
        <div className="set-text">
          <div className="set-label">
            {t("CSS")}
            {isAnimated(theme.css) && <span className="inline-tag">{t("Animated")}</span>}
          </div>
          <div className="set-hint">
            {t("For anything else. Use & for the widget itself, and class names like .caption for things inside it. It only changes widgets using this theme, and anything loaded from the internet is removed.")}{" "}
            {t("@keyframes and animation work too; they rest when StephsCal rests and stand still at the Light animation level.")}
          </div>
        </div>
        <textarea
          className="code-input"
          value={draft}
          maxLength={MAX_THEME_CSS}
          spellCheck={false}
          placeholder={"& {\n  background: linear-gradient(135deg, #ff6fa8, #8e6cf0);\n}\n.caption {\n  letter-spacing: .15em;\n}"}
          onChange={(e) => {
            setDraft(e.target.value);
            setApplied(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.ctrlKey) {
              e.preventDefault();
              applyCss();
            }
          }}
          aria-label={t("CSS")}
        />
        <div className="code-actions">
          <button className="btn primary" disabled={!dirty} onClick={applyCss} title="Ctrl+Enter">
            {t("Apply")}
          </button>
          {dirty && (
            <button className="btn" onClick={() => setDraft(theme.css)}>
              {t("Undo changes")}
            </button>
          )}
          {dirty ? <span className="subtle">{t("Not applied yet")}</span> : applied && <span className="subtle">{t("Applied.")}</span>}
        </div>
      </div>
      <div className="set-row">
        <div className="inline-controls">
          <button className="btn" onClick={() => void exportIt()}>
            {t("Export…")}
          </button>
          <button className="btn" onClick={() => void addTheme(settings, update, theme).then(setMessage)}>
            {t("Duplicate")}
          </button>
          {confirmDelete ? (
            <>
              <button className="btn danger" onClick={remove}>
                {t("Delete")}
              </button>
              <button className="btn" onClick={() => setConfirmDelete(false)}>
                {t("Cancel")}
              </button>
            </>
          ) : (
            <button className="btn subtle-danger" onClick={() => setConfirmDelete(true)}>
              {t("Delete theme")}
            </button>
          )}
        </div>
        {message && <span className="subtle">{message}</span>}
      </div>
    </Section>
  );
}
