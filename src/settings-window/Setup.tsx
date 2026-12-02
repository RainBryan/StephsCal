import { useState, type ReactNode } from "react";
import { LANGUAGES, msg, resolveLanguage, systemLanguage, t } from "../i18n";
import { tr } from "../i18n/rich";
import { calendarName } from "../calendar/holidays";
import { useCalendarData } from "../calendar/useCalendars";
import { timeAgo } from "../lib/format";
import { AUTO_PLACE, CALENDAR_COLORS, SIZE_PX, type Settings, type WidgetInstance, type WidgetSize } from "../settings/schema";
import { COMBO_PRESETS, serializeCombo } from "../widgets/combo/model";
import { ACCENTS, LivePreview, THEME_TILES } from "./AppearancePage";
import { AddCalendar } from "./CalendarsPage";
import { Swatches } from "./controls";
import { prettyHotkey } from "./hotkey";
import { HolidaySettings } from "./Holidays";
import { CheckIcon } from "./icons";
import { LINK_STEPS, OpenSettingsButton } from "./linkHelp";

interface Props {
  settings: Settings;
  update: (change: (s: Settings) => Settings) => Promise<void>;
  onFinish: () => void;
}

type Step = "language" | "welcome" | "calendar" | "holidays" | "look" | "widgets" | "done";
const STEPS: Step[] = ["language", "welcome", "calendar", "holidays", "look", "widgets", "done"];
/** Shown above the progress bar, through t(). */
const STEP_NAMES: Record<Step, string> = {
  language: msg("Language"),
  welcome: msg("Welcome"),
  calendar: msg("Your calendar"),
  holidays: msg("Holidays"),
  look: msg("Look"),
  widgets: msg("Widgets"),
  done: msg("All set"),
};

interface Starter {
  id: string;
  name: string;
  description: string;
  widgets: Array<{ type: string; size: WidgetSize; options?: WidgetInstance["options"] }>;
}

const dashboard = COMBO_PRESETS.find((p) => p.id === "dashboard")!.config;

/** Names and descriptions go through t() when shown. */
export const STARTERS: Starter[] = [
  { id: "simple", name: msg("Simple"), description: msg("This month with your next events beside it."), widgets: [{ type: "month-next", size: "m" }] },
  {
    id: "planner",
    name: msg("Planner"),
    description: msg("Month plus a list of what's coming up."),
    widgets: [
      { type: "month-next", size: "m" },
      { type: "agenda", size: "l" },
    ],
  },
  {
    id: "glance",
    name: msg("At a glance"),
    description: msg("The time, what's next and this week."),
    widgets: [
      { type: "clock-next", size: "m" },
      { type: "week-strip", size: "m" },
    ],
  },
  {
    id: "dashboard",
    name: msg("Dashboard"),
    description: msg("Month, up next, clock and free time as four cards."),
    widgets: [{ type: "combo", size: "l", options: serializeCombo(dashboard) }],
  },
];

/** First-run guide: language, welcome, add a calendar, holidays, pick a look, pick starter widgets. */
export function Setup({ settings, update, onFinish }: Props) {
  const [step, setStep] = useState<Step>("language");
  const [starter, setStarter] = useState(STARTERS[0].id);
  const i = STEPS.indexOf(step);
  const next = () => setStep(STEPS[Math.min(STEPS.length - 1, i + 1)]);
  const back = () => setStep(STEPS[Math.max(0, i - 1)]);

  const applyStarter = async () => {
    const chosen = STARTERS.find((s) => s.id === starter) ?? STARTERS[0];
    await update((s) => ({
      ...s,
      widgets: chosen.widgets.map((w, n) => ({
        id: `w-${w.type}-${Date.now().toString(36)}-${n}`,
        type: w.type,
        monitorId: null,
        x: AUTO_PLACE,
        y: AUTO_PLACE,
        size: w.size,
        locked: false,
        interactive: false,
        options: w.options ?? {},
      })),
    }));
    next();
  };

  const finish = async () => {
    await update((s) => ({ ...s, general: { ...s.general, setupDone: true } }));
    onFinish();
  };

  const backBtn = (
    <button className="btn" onClick={back}>
      {t("Back")}
    </button>
  );
  const nextBtn = (
    <button className="btn primary big" onClick={next}>
      {t("Next")}
    </button>
  );

  return (
    <div className="setup">
      <div className="setup-progress">
        <div className="setup-progress-text">
          <span>{t(STEP_NAMES[step])}</span>
          <span>{t("Step {n} of {total}", { n: i + 1, total: STEPS.length })}</span>
        </div>
        <div className="setup-bar" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1} aria-label={t("Setup progress")}>
          <span style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      {step === "language" && <LanguageStep settings={settings} update={update} onNext={next} />}

      {step === "welcome" && (
        <Panel>
          <img src="/app-icon.png" alt="" width={88} height={88} className="setup-icon" />
          <h1>{t("Welcome to StephsCal")}</h1>
          <p className="lead">{t("Your calendars, right on your desktop. Free, private, and no account needed.")}</p>
          <div className="dedication">
            <div className="ded-title">{t("Made by Bryan for Stephanie")} ❤️</div>
            <p>
              {t(
                "StephsCal is short for Steph's Calendar. I made this for my gorgeous wife Stephanie, who wanted to display her Google calendar on her desktop as a simple good looking widget, without paying any subscription. After some time we couldn't find any good apps so I made this for her ❤️",
              )}
            </p>
          </div>
          <Actions>
            {backBtn}
            <button className="btn link" onClick={() => void finish()}>
              {t("Skip setup")}
            </button>
            <button className="btn primary big" onClick={next}>
              {t("Get started")}
            </button>
          </Actions>
        </Panel>
      )}

      {step === "calendar" && <CalendarStep settings={settings} update={update} onBack={back} onNext={next} />}

      {step === "holidays" && (
        <Panel wide>
          <h1>{t("Holidays")}</h1>
          <p className="lead">
            {t(
              "Holidays for the country set in Windows are added for you. Pick another country, turn them off, or add religious holidays. You can change this any time on the Calendars page.",
            )}
          </p>
          <HolidaySettings settings={settings} update={update} />
          <Actions>
            {backBtn}
            {nextBtn}
          </Actions>
        </Panel>
      )}

      {step === "look" && (
        <Panel wide>
          <h1>{t("Pick a look")}</h1>
          <p className="lead">{t("You can fine-tune everything later on the Appearance page.")}</p>
          <LivePreview settings={settings} />
          <div className="theme-tiles setup-tiles" role="radiogroup" aria-label={t("Theme")}>
            {THEME_TILES.map((tile) => (
              <button
                key={tile.value}
                role="radio"
                aria-checked={settings.appearance.theme === tile.value}
                className={`theme-tile${settings.appearance.theme === tile.value ? " on" : ""}`}
                onClick={() => void update((s) => ({ ...s, appearance: { ...s.appearance, theme: tile.value } }))}
              >
                <span className="tile-wrap">
                  <span className="tile-swatch" style={{ background: tile.bg, color: tile.fg }}>
                    Aa
                  </span>
                </span>
                <span>{t(tile.label)}</span>
              </button>
            ))}
          </div>
          <div className="setup-row">
            <span>{t("Accent color")}</span>
            <Swatches
              label={t("Accent color")}
              value={settings.appearance.accent}
              colors={ACCENTS}
              onChange={(v) => void update((s) => ({ ...s, appearance: { ...s.appearance, accent: v } }))}
            />
          </div>
          <Actions>
            {backBtn}
            {nextBtn}
          </Actions>
        </Panel>
      )}

      {step === "widgets" && (
        <Panel wide>
          <h1>{t("Choose your starting widgets")}</h1>
          <p className="lead">{t("They'll appear at the top of your main screen. Add, move or remove widgets any time.")}</p>
          <div className="starters" role="radiogroup" aria-label={t("Starting widgets")}>
            {STARTERS.map((st) => (
              <button
                key={st.id}
                role="radio"
                aria-checked={starter === st.id}
                className={`starter${starter === st.id ? " on" : ""}`}
                onClick={() => setStarter(st.id)}
              >
                <StarterThumb starter={st} accent={settings.appearance.accent} />
                <span className="starter-name">{t(st.name)}</span>
                <span className="starter-desc">{t(st.description)}</span>
              </button>
            ))}
          </div>
          <Actions>
            {backBtn}
            <button className="btn primary big" onClick={() => void applyStarter()}>
              {t("Place widgets")}
            </button>
          </Actions>
        </Panel>
      )}

      {step === "done" && (
        <Panel>
          <img src="/app-icon.png" alt="" width={72} height={72} className="setup-icon" />
          <h1>{t("You're all set")}</h1>
          <p className="lead">{t("Your widgets are on your desktop. A few things worth knowing:")}</p>
          <ul className="tips">
            <li>
              {settings.general.editHotkeyEnabled ? (
                <>
                  <kbd className="hotkey">{prettyHotkey(settings.general.editHotkey)}</kbd>{" "}
                  {t("opens edit mode to move, add, resize or remove widgets. You can change or turn off this shortcut in Settings.")}
                </>
              ) : (
                t("Open edit mode from the tray icon to move, add, resize or remove widgets.")
              )}
            </li>
            <li>
              {t(
                "StephsCal lives in the system tray, next to the clock. Use it to open Settings or edit mode. If you don't see the heart icon, look under the ^ arrow.",
              )}
            </li>
            <li>{tr("Want to click events or change months? Select a widget in edit mode and turn on **Interactive**.")}</li>
          </ul>
          <Actions>
            {backBtn}
            <button className="btn primary big" onClick={() => void finish()}>
              {t("Finish")}
            </button>
          </Actions>
        </Panel>
      )}
    </div>
  );
}

function Panel({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <div className={`setup-panel${wide ? " wide" : ""}`}>{children}</div>;
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="setup-actions">{children}</div>;
}

/** The first step: the language, preselected to Windows' own. */
function LanguageStep({ settings, update, onNext }: { settings: Settings; update: Props["update"]; onNext: () => void }) {
  const windows = systemLanguage();
  const chosen = resolveLanguage(settings.general.language);
  // Picking Windows' language keeps following Windows ("system").
  const choose = (code: string) => void update((s) => ({ ...s, general: { ...s.general, language: code === windows ? "system" : code } }));
  return (
    <Panel wide>
      <h1>{t("Choose your language")}</h1>
      <p className="lead">{t("We picked the one Windows uses. You can change it any time in Settings.")}</p>
      <div className="card lang-grid" role="radiogroup" aria-label={t("Language")}>
        {LANGUAGES.map((l) => (
          <button
            key={l.code}
            className={`lang-item${chosen === l.code ? " on" : ""}`}
            role="radio"
            aria-checked={chosen === l.code}
            onClick={() => choose(l.code)}
          >
            <span className="lang-text">
              <span className="lang-name" lang={l.code}>
                {l.native}
              </span>
              <span className="lang-sub">{l.code === windows ? `${l.english} · Windows` : l.english}</span>
            </span>
            {chosen === l.code && <CheckIcon />}
          </button>
        ))}
      </div>
      <Actions>
        <button className="btn primary big" onClick={onNext}>
          {t("Next")}
        </button>
      </Actions>
    </Panel>
  );
}

function CalendarStep({ settings, update, onBack, onNext }: { settings: Settings; update: Props["update"]; onBack: () => void; onNext: () => void }) {
  const [source, setSource] = useState<"google" | "outlook">("google");
  const { statuses } = useCalendarData();
  const steps = [
    ...LINK_STEPS[source].map((s) => tr(s)),
    source === "google" ? t("Come back here and paste it below. Repeat for each calendar you want, like Family or Work.") : t("Come back here and paste it below."),
  ];

  return (
    <Panel wide>
      <h1>{t("Add your calendar")}</h1>
      <p className="lead">{t("StephsCal reads your calendar through a private link from Google or Outlook. It takes about a minute.")}</p>

      <div className="segmented source-tabs" role="tablist" aria-label={t("Calendar service")}>
        <button role="tab" aria-selected={source === "google"} className={source === "google" ? "on" : ""} onClick={() => setSource("google")}>
          Google Calendar
        </button>
        <button role="tab" aria-selected={source === "outlook"} className={source === "outlook" ? "on" : ""} onClick={() => setSource("outlook")}>
          Outlook
        </button>
      </div>

      <ol className="guide-steps">
        {steps.map((s, n) => (
          <li key={n}>
            <span className="num">{n + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <OpenSettingsButton source={source} />

      <AddCalendar
        first={false}
        placeholder={source === "google" ? "https://calendar.google.com/calendar/ical/…/basic.ics" : "https://outlook.live.com/owa/calendar/…/calendar.ics"}
        nextColor={CALENDAR_COLORS[settings.calendars.length % CALENDAR_COLORS.length]}
        onAdded={(c) => update((s) => ({ ...s, calendars: [...s.calendars, { ...c, refreshMinutes: null }] }))}
      />

      {settings.calendars.length > 0 && (
        <ul className="added">
          {settings.calendars.map((c) => (
            <li key={c.id}>
              <span className="swatch" style={{ background: c.color }} />
              <strong>{calendarName(c)}</strong>
              <span className="subtle">
                {statuses[c.id]?.lastSuccess ? t("added · synced {time}", { time: timeAgo(statuses[c.id]!.lastSuccess!) }) : t("added")}
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="privacy">
        {t("Treat this link like a password: anyone who has it can see that calendar. StephsCal keeps it in Windows Credential Manager on this PC and never shares it.")}
      </p>

      <Actions>
        <button className="btn" onClick={onBack}>
          {t("Back")}
        </button>
        <button className="btn primary big" onClick={onNext}>
          {settings.calendars.length ? t("Next") : t("Skip for now")}
        </button>
      </Actions>
    </Panel>
  );
}

/** Tiny desktop mock with the starter's widget footprints. */
function StarterThumb({ starter, accent }: { starter: Starter; accent: string }) {
  const k = 0.16;
  const gap = 6;
  const widths = starter.widgets.map((w) => SIZE_PX[w.size].width * k);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  let x = (160 - total) / 2;
  return (
    <span className="starter-thumb">
      {starter.widgets.map((w, n) => {
        const px = SIZE_PX[w.size];
        const left = x;
        x += px.width * k + gap;
        return (
          <span key={n} className="thumb-widget" style={{ left, width: px.width * k, height: px.height * k }}>
            <span className="thumb-line" style={{ background: accent }} />
            <span className="thumb-line short" />
          </span>
        );
      })}
    </span>
  );
}
