import { t } from "../i18n";
import { useState, type FormEvent } from "react";
import { timeAgo } from "../lib/format";
import { ipc } from "../lib/ipc";
import { exportDocument, importDocument, MAX_PROFILES, type Profile, type Settings } from "../settings/schema";
import { Section } from "./controls";
import { addMenuItems } from "../ui/ContextMenu";

interface Props {
  settings: Settings;
  update: (change: (s: Settings) => Settings) => Promise<void>;
}

const errorText = (e: unknown) => (typeof e === "string" ? t(e) : e instanceof Error ? e.message : t("Something went wrong. Try again."));

/** Saved layouts (widgets + look), plus backup to and restore from a file. */
export function ProfilesPage({ settings, update }: Props) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const profiles = settings.profiles;

  const snapshot = (s: Settings, id: string, profileName: string): Profile => ({
    id,
    name: profileName,
    savedAt: Date.now(),
    widgets: structuredClone(s.widgets),
    appearance: structuredClone(s.appearance),
  });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setError(t("Give the profile a name first."));
    if (profiles.length >= MAX_PROFILES) return setError(t("You can keep up to {n} profiles. Delete one first.", { n: MAX_PROFILES }));
    if (profiles.some((p) => p.name.toLowerCase() === n.toLowerCase())) return setError(t("There's already a profile with that name."));
    await update((s) => ({ ...s, profiles: [...s.profiles, snapshot(s, `p-${Date.now().toString(36)}`, n)] }));
    setName("");
    setError(null);
    setMessage(t("Saved \"{name}\".", { name: n }));
  };

  const apply = (p: Profile) =>
    update((s) => ({ ...s, widgets: structuredClone(p.widgets), appearance: structuredClone(p.appearance) })).then(() =>
      setMessage(t("Switched to \"{name}\".", { name: p.name })),
    );

  const overwrite = (p: Profile) =>
    update((s) => ({ ...s, profiles: s.profiles.map((x) => (x.id === p.id ? snapshot(s, p.id, p.name) : x)) })).then(() =>
      setMessage(t("Updated \"{name}\" with your current layout.", { name: p.name })),
    );

  const rename = (p: Profile, next: string) => {
    const n = next.trim();
    setRenaming(null);
    if (!n || n === p.name) return;
    void update((s) => ({ ...s, profiles: s.profiles.map((x) => (x.id === p.id ? { ...x, name: n.slice(0, 60) } : x)) }));
  };

  const exportFile = async () => {
    setError(null);
    try {
      if (await ipc.exportSettings(exportDocument(settings))) setMessage(t("Settings exported. Calendar links aren't included."));
    } catch (e) {
      setError(errorText(e));
    }
  };

  const importFile = async () => {
    setError(null);
    try {
      const text = await ipc.importSettings();
      if (text == null) return;
      const next = importDocument(settings, text);
      await update(() => next);
      setMessage(t("Settings imported. Your calendars were kept as they are."));
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>{t("Profiles")}</h1>
          <p className="subtle">{t("Save your widget layout and look, then switch between them in one click.")}</p>
        </div>
      </header>

      <section className="card add">
        <form className="add-form" onSubmit={save}>
          <input
            className="text-input"
            placeholder={t("Profile name, like Work or Weekend")}
            aria-label={t("Profile name")}
            maxLength={60}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
          <button className="btn primary" type="submit">
            {t("Save current layout")}
          </button>
        </form>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {message && !error && <p className="form-ok">{message}</p>}
      </section>

      {profiles.length > 0 && (
        <Section title={t("Saved profiles")}>
          {profiles.map((p) => (
            <div
              key={p.id}
              className="set-row"
              onContextMenu={(e) =>
                addMenuItems(e, [
                  { label: t("Apply"), onSelect: () => void apply(p) },
                  { label: t("Replace this profile with your current layout"), onSelect: () => void overwrite(p) },
                  { label: t("Rename"), onSelect: () => setRenaming(p.id) },
                  "separator",
                  { label: t("Delete"), danger: true, onSelect: () => setConfirm(p.id) },
                ])
              }
            >
              <div className="set-text">
                {renaming === p.id ? (
                  <input
                    className="inline-input"
                    autoFocus
                    defaultValue={p.name}
                    aria-label={t("Profile name")}
                    maxLength={60}
                    onBlur={(e) => rename(p, e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                  />
                ) : (
                  <div className="set-label">{p.name}</div>
                )}
                <div className="set-hint">
                  {p.widgets.length} {p.widgets.length === 1 ? "widget" : "widgets"} · saved {timeAgo(p.savedAt)}
                </div>
              </div>
              <div className="set-control">
                <button className="btn primary" onClick={() => void apply(p)}>
                  {t("Apply")}
                </button>
                <button className="btn" onClick={() => void overwrite(p)} title={t("Replace this profile with your current layout")}>
                  {t("Update")}
                </button>
                <button className="btn" onClick={() => setRenaming(p.id)}>
                  {t("Rename")}
                </button>
                {confirm === p.id ? (
                  <>
                    <button className="btn danger" onClick={() => void update((s) => ({ ...s, profiles: s.profiles.filter((x) => x.id !== p.id) }))}>
                      {t("Delete")}
                    </button>
                    <button className="btn" onClick={() => setConfirm(null)}>
                      {t("Cancel")}
                    </button>
                  </>
                ) : (
                  <button className="btn subtle-danger" onClick={() => setConfirm(p.id)}>
                    {t("Delete")}
                  </button>
                )}
              </div>
            </div>
          ))}
        </Section>
      )}

      <Section title={t("Backup")}>
        <div className="set-row">
          <div className="set-text">
            <div className="set-label">{t("Export settings")}</div>
            <div className="set-hint">{t("Widgets, look, profiles and preferences, saved to a file. Calendar links are never included.")}</div>
          </div>
          <div className="set-control">
            <button className="btn" onClick={() => void exportFile()}>
              {t("Export…")}
            </button>
          </div>
        </div>
        <div className="set-row">
          <div className="set-text">
            <div className="set-label">{t("Import settings")}</div>
            <div className="set-hint">{t("Replaces your widgets, look and profiles with the file's. Your calendars stay as they are.")}</div>
          </div>
          <div className="set-control">
            <button className="btn" onClick={() => void importFile()}>
              {t("Import…")}
            </button>
          </div>
        </div>
      </Section>
    </div>
  );
}
