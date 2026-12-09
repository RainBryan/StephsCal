import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { LANGUAGES, msg, systemLanguage, t } from "../i18n";
import { ipc, on, type PlacementStatus, type UpdateInfo } from "../lib/ipc";
import {
  AWAY_CHOICES,
  choosePerformance,
  DISPLAY_CHECK_CHOICES,
  PET_ANIMATIONS,
  performanceLevel,
  PETS_AT_ONCE_CHOICES,
  POINTER_CHECK_CHOICES,
  REFRESH_CHOICES,
  type AppTheme,
  type PetAnimation,
  type PowerMode,
  type Settings,
} from "../settings/schema";
import { Row, Section, Segmented, Toggle } from "./controls";
import { hotkeyFromEvent, prettyHotkey } from "./hotkey";
import { BatteryIcon, BoltIcon, CheckIcon, ChevronIcon, ScaleIcon, SlidersIcon } from "./icons";

interface Props {
  settings: Settings;
  update: (change: (s: Settings) => Settings) => Promise<void>;
}

export type SettingsSection = "theme" | "language" | "performance" | "rest" | "pets" | "startup" | "placement" | "edit" | "updates";

/** The side list, in order. Labels go through t() when shown. */
export const SECTIONS: Array<{ id: SettingsSection; label: string }> = [
  { id: "theme", label: msg("App theme") },
  { id: "language", label: msg("Language") },
  { id: "performance", label: msg("Performance") },
  { id: "rest", label: msg("When to rest") },
  { id: "pets", label: msg("Pets") },
  { id: "startup", label: msg("Startup") },
  { id: "placement", label: msg("Placement") },
  { id: "edit", label: msg("Edit mode") },
  { id: "updates", label: msg("Updates") },
];

const refreshLabel = (m: number) => (m === 60 ? t("1 hr") : t("{n} min", { n: m }));
const POINTER_LABELS: Record<(typeof POINTER_CHECK_CHOICES)[number], string> = { 40: msg("Fast"), 60: msg("Normal"), 120: msg("Relaxed") };
const ANIMATION_LABELS: Record<PetAnimation, string> = { light: msg("Light"), normal: msg("Normal"), smooth: msg("Smooth") };
const AT_ONCE_LABELS: Record<(typeof PETS_AT_ONCE_CHOICES)[number], string> = { 1: msg("One"), 2: msg("Two"), 0: msg("All") };

type Setter = <K extends keyof Settings["general"]>(key: K, value: Settings["general"][K]) => Promise<void>;

function AppThemeSection({ g, setGeneral }: { g: Settings["general"]; setGeneral: Setter }) {
  return (
    <>
      <Section title={t("App theme")}>
        <Row label={t("Theme")} hint={t("How this window and the widget editor look")}>
          <Segmented<AppTheme>
            label={t("App theme")}
            value={g.appTheme}
            onChange={(v) => void setGeneral("appTheme", v)}
            options={[
              { value: "dark", label: t("Dark") },
              { value: "light", label: t("Light") },
              { value: "system", label: t("Match Windows") },
            ]}
          />
        </Row>
      </Section>
      <p className="note section-note">{t("Your widgets keep their own theme, set on the Appearance page.")}</p>
    </>
  );
}

function LanguageSection({ g, setGeneral }: { g: Settings["general"]; setGeneral: Setter }) {
  const windows = systemLanguage();
  const item = (code: string, name: ReactNode, sub: string) => (
    <button key={code} className={`lang-item${g.language === code ? " on" : ""}`} role="radio" aria-checked={g.language === code} onClick={() => void setGeneral("language", code)}>
      <span className="lang-text">
        <span className="lang-name">{name}</span>
        <span className="lang-sub">{sub}</span>
      </span>
      {g.language === code && <CheckIcon />}
    </button>
  );
  const windowsName = LANGUAGES.find((l) => l.code === windows)?.native ?? "English";
  return (
    <>
      <Section title={t("Language")}>
        <div className="lang-list" role="radiogroup" aria-label={t("Language")}>
          {item("system", t("Match Windows"), windowsName)}
          {LANGUAGES.map((l) => item(l.code, l.native, l.code === windows ? `${l.english} · Windows` : l.english))}
        </div>
      </Section>
      <p className="note section-note">{t("Dates and times on your widgets follow it too.")}</p>
    </>
  );
}

function PerformanceSection({ settings, update, setGeneral }: Props & { setGeneral: Setter }) {
  const g = settings.general;
  const level = performanceLevel(g);
  const [open, setOpen] = useState(level === "custom");
  const chosen: PowerMode | "custom" = open || level === "custom" ? "custom" : level;

  const cards: Array<{ id: PowerMode | "custom"; name: string; hint: string; icon: ReactNode }> = [
    { id: "low", name: t("Low"), hint: t("Saves the most battery"), icon: <BatteryIcon /> },
    { id: "medium", name: t("Medium"), hint: t("Balanced for most PCs"), icon: <ScaleIcon /> },
    { id: "high", name: t("High"), hint: t("Fastest, smoothest pets"), icon: <BoltIcon /> },
    { id: "custom", name: t("Custom"), hint: t("Choose each one yourself"), icon: <SlidersIcon /> },
  ];
  const summary = t("Calendars every {refresh} · display checks every {display} s · {animation} animation", {
    refresh: refreshLabel(g.defaultRefresh),
    display: g.displayCheckSeconds,
    animation: t(ANIMATION_LABELS[g.petAnimation]).toLowerCase(),
  });

  return (
    <section className="section">
      <h2 className="section-title">{t("Performance")}</h2>
      <div className="preset-grid" role="radiogroup" aria-label={t("Performance")}>
        {cards.map((c) => (
          <button
            key={c.id}
            role="radio"
            aria-checked={chosen === c.id}
            className={`preset-card${chosen === c.id ? " on" : ""}`}
            onClick={() => {
              if (c.id === "custom") return setOpen(true);
              setOpen(false);
              void update((s) => choosePerformance(s, c.id as PowerMode));
            }}
          >
            <span className="preset-name">
              {c.icon}
              {c.name}
            </span>
            <span className="preset-hint">{c.hint}</span>
          </button>
        ))}
      </div>
      <div className="preset-summary">
        <span>{chosen === "custom" ? t("Your own mix. Changing any of these keeps it custom.") : summary}</span>
        {chosen !== "custom" && (
          <button className="btn link" onClick={() => setOpen(true)}>
            {t("Customize")} <ChevronIcon open={false} />
          </button>
        )}
      </div>
      <div className={`fold${chosen === "custom" ? " open" : ""}`} aria-hidden={chosen !== "custom"}>
        <div className="card list">
          <Row label={t("Refresh calendars every")} hint={t("How often your calendars are downloaded. Calendars given their own time on the Calendars page keep it")}>
            <Segmented
              label={t("Refresh calendars every")}
              value={g.defaultRefresh}
              onChange={(v) => void setGeneral("defaultRefresh", v)}
              options={REFRESH_CHOICES.map((m) => ({ value: m as number, label: refreshLabel(m) }))}
            />
          </Row>
          <Row label={t("Check for display changes every")} hint={t("How quickly widgets come back after you plug in a monitor or restart Explorer, notice a new wallpaper, and start or stop resting")}>
            <Segmented
              label={t("Check for display changes every")}
              value={g.displayCheckSeconds}
              onChange={(v) => void setGeneral("displayCheckSeconds", v)}
              options={DISPLAY_CHECK_CHOICES.map((sec) => ({ value: sec as number, label: t("{n} s", { n: sec }) }))}
            />
          </Row>
          <Row label={t("Clickable widgets respond")} hint={t("How quickly clickable widgets notice your pointer. With Relaxed, a very quick click right after moving onto a widget can go to the desktop instead")}>
            <Segmented
              label={t("Clickable widgets respond")}
              value={g.pointerCheckMs}
              onChange={(v) => void setGeneral("pointerCheckMs", v)}
              options={POINTER_CHECK_CHOICES.map((ms) => ({ value: ms as number, label: t(POINTER_LABELS[ms]) }))}
            />
          </Row>
          <Row label={t("Animation")} hint={t("Light plays fewer pet frames a second and keeps animated themes still, using the least power. Smooth glides pets between steps and moves animated themes at your monitor's full frame rate")}>
            <Segmented
              label={t("Animation")}
              value={g.petAnimation}
              onChange={(v) => void setGeneral("petAnimation", v)}
              options={PET_ANIMATIONS.map((a) => ({ value: a, label: t(ANIMATION_LABELS[a]) }))}
            />
          </Row>
        </div>
      </div>
      <div className="card list">
        <Row
          label={t("Efficiency mode")}
          hint={t("Asks Windows to run StephsCal on its power-saving schedule at a lower priority, like Task Manager's efficiency mode. Turn it off if pets ever stutter while you're busy in other apps")}
        >
          <Toggle label={t("Efficiency mode")} checked={g.efficiencyMode} onChange={(v) => void setGeneral("efficiencyMode", v)} />
        </Row>
      </div>
      <p className="note section-note">
        {t("That's everything that runs in the background. Clocks update once a minute, pets animate a few frames a second (slower while they nap), animated themes move slowly on the graphics card, and StephsCal checks for app updates every 6 hours whatever you choose here.")}
      </p>
    </section>
  );
}

function RestSection({ g, setGeneral }: { g: Settings["general"]; setGeneral: Setter }) {
  const away = (m: number) => (m === 0 ? t("Never") : t("{n} min", { n: m }));
  return (
    <Section title={t("When to rest")}>
      <Row label={t("An app is full screen")} hint={t("Games, videos and presentations: widgets on that monitor rest until you leave full screen")}>
        <Toggle label={t("An app is full screen")} checked={g.pauseFullscreen} onChange={(v) => void setGeneral("pauseFullscreen", v)} />
      </Row>
      <Row label={t("Windows cover the desktop")} hint={t("When maximized windows hide a whole monitor, its widgets rest until you can see them again")}>
        <Toggle label={t("Windows cover the desktop")} checked={g.pauseCovered} onChange={(v) => void setGeneral("pauseCovered", v)} />
      </Row>
      <Row label={t("You're away")} hint={t("No mouse or keyboard for this long, or the PC is locked. Pets go to sleep and wake up when you're back")}>
        <Segmented label={t("You're away")} value={g.pauseAwayMinutes} onChange={(v) => void setGeneral("pauseAwayMinutes", v)} options={AWAY_CHOICES.map((m) => ({ value: m as number, label: away(m) }))} />
      </Row>
      <Row label={t("Battery saver is on")} hint={t("Pets nap and animate at the lightest level while Windows battery saver is on")}>
        <Toggle label={t("Battery saver is on")} checked={g.pauseBatterySaver} onChange={(v) => void setGeneral("pauseBatterySaver", v)} />
      </Row>
    </Section>
  );
}

function UpdatesSection({ settings, setGeneral }: { settings: Settings; setGeneral: Setter }) {
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [busy, setBusy] = useState<"checking" | "installing" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ipc.checkForUpdate().then(setInfo).catch(() => undefined);
  }, []);

  const check = async () => {
    setBusy("checking");
    setError(null);
    try {
      setInfo(await ipc.checkForUpdate());
    } catch (e) {
      setError(typeof e === "string" ? t(e) : t("Couldn't check for updates."));
    } finally {
      setBusy(null);
    }
  };

  const install = async () => {
    setBusy("installing");
    setError(null);
    try {
      await ipc.installUpdate(); // restarts StephsCal on success
    } catch (e) {
      setError(typeof e === "string" ? t(e) : t("The update couldn't be installed."));
      setBusy(null);
    }
  };

  const version = info?.current ? t("Version {v}", { v: info.current }) : "";
  return (
    <Section title={t("Updates")}>
      {!info?.configured ? (
        <Row label={version || t("Updates")} hint={t("Automatic updates turn on in published versions of StephsCal. To update this copy, run the newer installer; your widgets and calendars are kept.")}>
          <span />
        </Row>
      ) : (
        <>
          <Row label={info.available ? t("Version {v} is available", { v: info.version ?? "" }) : t("StephsCal is up to date")} hint={info.available ? (info.notes ?? undefined) : version}>
            {info.available ? (
              <button className="btn primary" disabled={busy !== null} onClick={() => void install()}>
                {busy === "installing" ? t("Installing…") : t("Update and restart")}
              </button>
            ) : (
              <button className="btn" disabled={busy !== null} onClick={() => void check()}>
                {busy === "checking" ? t("Checking…") : t("Check for updates")}
              </button>
            )}
          </Row>
          <Row
            label={t("Install updates automatically")}
            hint={
              settings.general.installUpdatesAutomatically
                ? t("Updates install in the background while you're not editing widgets or using this window, then StephsCal restarts by itself")
                : t("StephsCal checks every few hours, lets you know when an update is ready and waits for you to install it")
            }
          >
            <Toggle label={t("Install updates automatically")} checked={settings.general.installUpdatesAutomatically} onChange={(v) => void setGeneral("installUpdatesAutomatically", v)} />
          </Row>
        </>
      )}
      {error && (
        <div className="set-row">
          <p className="form-error">{error}</p>
        </div>
      )}
    </Section>
  );
}

/** Settings: the app itself (theme, language, performance, resting, pets, startup, placement, edit mode, updates). */
export function SettingsPage({ settings, update, section, onSection }: Props & { section: SettingsSection; onSection: (s: SettingsSection) => void }) {
  const g = settings.general;
  const [status, setStatus] = useState<PlacementStatus | null>(null);
  const [autostart, setAutostart] = useState<boolean | null>(null);
  const [recording, setRecording] = useState(false);
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  // Sections slide in when you pick one, not when the page opens (the page slides in then).
  const [switched, setSwitched] = useState(false);

  useEffect(() => {
    let off: (() => void) | undefined;
    ipc.placementStatus().then(setStatus).catch(() => undefined);
    ipc.autostartEnabled().then(setAutostart).catch(() => setAutostart(null));
    on<PlacementStatus>("placement-changed", setStatus).then((u) => (off = u));
    return () => off?.();
  }, []);

  const setGeneral: Setter = (key, value) => update((s) => ({ ...s, general: { ...s.general, [key]: value } }));

  const onHotkeyKey = async (e: KeyboardEvent) => {
    e.preventDefault();
    if (e.key === "Escape") return setRecording(false);
    const combo = hotkeyFromEvent(e);
    if (!combo) return;
    setRecording(false);
    try {
      await ipc.setEditHotkey(combo);
      await setGeneral("editHotkey", combo);
      setHotkeyError(null);
    } catch (err) {
      setHotkeyError(typeof err === "string" ? t(err) : t("That shortcut couldn't be used. Try another."));
    }
  };

  let body: ReactNode;
  switch (section) {
    case "theme":
      body = <AppThemeSection g={g} setGeneral={setGeneral} />;
      break;
    case "language":
      body = <LanguageSection g={g} setGeneral={setGeneral} />;
      break;
    case "performance":
      body = <PerformanceSection settings={settings} update={update} setGeneral={setGeneral} />;
      break;
    case "rest":
      body = <RestSection g={g} setGeneral={setGeneral} />;
      break;
    case "pets":
      body = (
        <Section title={t("Pets")}>
          <Row label={t("Pets that follow you at once")} hint={t("The others carry on with their own thing until it's their turn")}>
            <Segmented label={t("Pets that follow you at once")} value={g.petsAtOnce} onChange={(v) => void setGeneral("petsAtOnce", v)} options={PETS_AT_ONCE_CHOICES.map((n) => ({ value: n as number, label: t(AT_ONCE_LABELS[n]) }))} />
          </Row>
        </Section>
      );
      break;
    case "startup":
      body = (
        <Section title={t("Startup")}>
          <Row label={t("Start with Windows")} hint={autostart === false && g.startWithWindows ? t("Turns on in the installed app") : t("Your widgets are there when you sign in")}>
            <Toggle
              label={t("Start with Windows")}
              checked={g.startWithWindows}
              onChange={(v) =>
                // The sign-in task is updated in the background; check once it's done.
                void setGeneral("startWithWindows", v).then(() => setTimeout(() => void ipc.autostartEnabled().then(setAutostart), 2000))
              }
            />
          </Row>
          <Row label={t("Setup guide")} hint={t("Walk through adding a calendar, picking a look and placing widgets again")}>
            <button className="btn" onClick={() => void setGeneral("setupDone", false)}>
              {t("Open setup guide")}
            </button>
          </Row>
        </Section>
      );
      break;
    case "placement":
      body = (
        <Section title={t("Placement")}>
          <Row
            label={t("Where widgets sit")}
            hint={
              (status?.reason ? t(status.reason) : null) ??
              (settings.placement.mode === "embedded"
                ? t("Behind your desktop icons, like part of the wallpaper. Clickable widgets still float just above the icons.")
                : t("Just above the wallpaper and icons, below your windows. Every widget can be clicked."))
            }
          >
            <Segmented
              label={t("Where widgets sit")}
              value={settings.placement.mode}
              onChange={(v) => void update((s) => ({ ...s, placement: { ...s.placement, mode: v } }))}
              options={[
                { value: "embedded", label: t("Behind icons") },
                { value: "floating", label: t("Above icons") },
              ]}
            />
          </Row>
          {status && status.requested !== status.effective && (
            <div className="set-row">
              <p className="warn">{t("Windows didn't allow placing widgets behind the icons on this PC, so they're floating instead.")}</p>
            </div>
          )}
        </Section>
      );
      break;
    case "edit":
      body = (
        <Section title={t("Edit mode")}>
          <Row label={t("Use a keyboard shortcut")} hint={g.editHotkeyEnabled ? t("Press it anywhere to move, add or remove widgets") : t("Edit mode is still in the tray menu and on the Widgets page")}>
            <Toggle
              label={t("Use a keyboard shortcut")}
              checked={g.editHotkeyEnabled}
              onChange={(v) =>
                void ipc
                  .setEditHotkeyEnabled(v)
                  .then(() => setGeneral("editHotkeyEnabled", v))
                  .then(() => setHotkeyError(null))
                  .catch((err) => setHotkeyError(typeof err === "string" ? t(err) : t("That shortcut couldn't be turned on.")))
              }
            />
          </Row>
          {g.editHotkeyEnabled && (
            <Row label={t("Shortcut")}>
              <div className="inline-controls">
                {recording ? (
                  <input className="text-input hotkey-input" autoFocus readOnly value={t("Press a key combination…")} onKeyDown={(e) => void onHotkeyKey(e)} onBlur={() => setRecording(false)} aria-label={t("Press the new shortcut")} />
                ) : (
                  <kbd className="hotkey">{prettyHotkey(g.editHotkey)}</kbd>
                )}
                <button className="btn" onClick={() => setRecording(!recording)}>
                  {recording ? t("Cancel") : t("Change")}
                </button>
              </div>
            </Row>
          )}
          {hotkeyError && (
            <div className="set-row">
              <p className="form-error">{hotkeyError}</p>
            </div>
          )}
        </Section>
      );
      break;
    case "updates":
      body = <UpdatesSection settings={settings} setGeneral={setGeneral} />;
      break;
  }

  return (
    <div className="page settings-page">
      <header className="page-header">
        <div>
          <h1>{t("Settings")}</h1>
          <p className="subtle">{t("Theme, language, performance, resting, pets, startup and more.")}</p>
        </div>
      </header>
      <div className="settings-split">
        <nav className="subnav" aria-label={t("Settings")}>
          {SECTIONS.map((s) => (
            <button key={s.id} className={`subnav-item${section === s.id ? " active" : ""}`} aria-current={section === s.id ? "true" : undefined} onClick={() => { setSwitched(true); onSection(s.id); }}>
              {t(s.label)}
            </button>
          ))}
        </nav>
        <div className={`settings-body${switched ? " switching" : ""}`} key={section}>
          {body}
        </div>
      </div>
    </div>
  );
}
