import { useEffect, useState, type FormEvent } from "react";
import { useCalendarData, useCalendars } from "../calendar/useCalendars";
import { timeAgo } from "../lib/format";
import { ipc, type CalendarStatus } from "../lib/ipc";
import { useNow } from "../lib/useNow";
import {
  CALENDAR_COLORS,
  REFRESH_CHOICES,
  type CalendarProvider,
  type CalendarRef,
  type Settings,
} from "../settings/schema";
import { AlertIcon, ChevronIcon, PlusIcon, RefreshIcon } from "./icons";
import { Select } from "../ui/Select";
import { ColorButton } from "../ui/ColorPicker";
import { addMenuItems } from "../ui/ContextMenu";
import { HolidaySettings } from "./Holidays";
import { calendarName } from "../calendar/holidays";
import { msg, t } from "../i18n";
import { tr } from "../i18n/rich";
import { LINK_STEPS, OpenSettingsButton } from "./linkHelp";

interface Props {
  settings: Settings;
  update: (change: (s: Settings) => Settings) => Promise<void>;
}

const PROVIDER_LABEL: Record<CalendarProvider, string> = {
  google: "Google Calendar",
  outlook: "Outlook",
  ics: msg("iCal link"),
};

function errorText(e: unknown): string {
  return typeof e === "string" ? t(e) : e instanceof Error ? e.message : t("Something went wrong. Try again.");
}

export function CalendarsPage({ settings, update }: Props) {
  const { statuses } = useCalendarData();
  const calendars = settings.calendars;
  // Calendars whose feed calls every event "Busy": the link only shares free/busy.
  const { events } = useCalendars(settings);
  const busyOnly = new Set(
    calendars
      .map((c) => c.id)
      .filter((id) => {
        const mine = events.filter((e) => e.calendarId === id);
        return mine.length > 0 && mine.every((e) => e.title === "Busy");
      }),
  );

  const patch = (id: string, change: Partial<CalendarRef>) =>
    update((s) => ({ ...s, calendars: s.calendars.map((c) => (c.id === id ? { ...c, ...change } : c)) }));

  const remove = async (id: string) => {
    await update((s) => ({ ...s, calendars: s.calendars.filter((c) => c.id !== id) }));
    await ipc.removeCalendar(id);
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>{t("Calendars")}</h1>
          <p className="subtle">{t("Add your Google or Outlook calendars using their private iCal link.")}</p>
        </div>
        {calendars.length > 0 && (
          <button className="btn" onClick={() => void ipc.refreshCalendars()}>
            <RefreshIcon /> {t("Refresh all")}
          </button>
        )}
      </header>

      {calendars.length > 0 && (
        <section className="card list" aria-label={t("Your calendars")}>
          {calendars.map((c) => (
            <CalendarRow
              key={c.id}
              calendar={c}
              status={statuses[c.id]}
              busyOnly={busyOnly.has(c.id)}
              defaultRefresh={settings.general.defaultRefresh}
              onChange={(change) => void patch(c.id, change)}
              onRemove={() => void remove(c.id)}
            />
          ))}
        </section>
      )}

      <AddCalendar
        first={calendars.length === 0}
        onAdded={(c) => update((s) => ({ ...s, calendars: [...s.calendars, { ...c, refreshMinutes: null }] }))}
        nextColor={CALENDAR_COLORS[calendars.length % CALENDAR_COLORS.length]}
      />

      <HolidaySettings settings={settings} update={update} />

      <section className="help">
        {(["google", "outlook"] as const).map((source) => (
          <Help key={source} title={source === "google" ? t("Where do I find my Google Calendar link?") : t("Where do I find my Outlook link?")}>
            <ol>
              {LINK_STEPS[source].map((step) => (
                <li key={step}>{tr(step)}</li>
              ))}
              <li>{source === "google" ? t("Paste it above. Repeat for each calendar you want to show.") : t("Paste it above.")}</li>
            </ol>
            <OpenSettingsButton source={source} />
          </Help>
        ))}
        <p className="privacy">
          {t(
            "Treat these links like passwords: anyone with one can see that calendar. StephsCal keeps them in Windows Credential Manager on this PC and never shares them. If a link gets out, reset it in Google Calendar or republish it in Outlook.",
          )}
        </p>
      </section>
    </div>
  );
}

const every = (m: number) => (m === 60 ? t("Every hour") : `Every ${m} min`);

function CalendarRow({
  calendar: c,
  status,
  busyOnly,
  defaultRefresh,
  onChange,
  onRemove,
}: {
  calendar: CalendarRef;
  status: CalendarStatus | undefined;
  /** Every event in this calendar is called "Busy". */
  busyOnly: boolean;
  /** The Performance refresh time, which "Default" follows. */
  defaultRefresh: number;
  onChange: (change: Partial<CalendarRef>) => void;
  onRemove: () => void;
}) {
  const shown = calendarName(c);
  const [name, setName] = useState(shown);
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => setName(shown), [shown]);

  const commitName = () => {
    const trimmed = name.trim();
    if (trimmed && trimmed !== shown) onChange({ name: trimmed });
    else setName(shown);
  };

  return (
    <div
      className={`row${c.enabled ? "" : " disabled"}`}
      onContextMenu={(e) =>
        addMenuItems(e, [
          { label: t("Show on widgets"), checked: c.enabled, onSelect: () => onChange({ enabled: !c.enabled }) },
          { label: t("Refresh now"), onSelect: () => void ipc.refreshCalendars([c.id]) },
          { label: t("Calendar options"), checked: expanded, onSelect: () => setExpanded(!expanded) },
          "separator",
          {
            label: t("Remove calendar"),
            danger: true,
            onSelect: () => {
              setExpanded(true);
              setConfirming(true);
            },
          },
        ])
      }
    >
      <div className="row-main">
        <span className="swatch" style={{ background: c.color }} aria-hidden="true" />
        <div className="row-text">
          <input
            className="inline-input"
            value={name}
            aria-label={t("Calendar name")}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
          <div className="row-meta">
            <span>{t(PROVIDER_LABEL[c.provider])}</span>
            <span aria-hidden="true">·</span>
            <SyncStatus status={status} />
          </div>
        </div>
        <label className="switch-label" title={c.enabled ? t("Shown on widgets") : t("Hidden from widgets")}>
          <input type="checkbox" checked={c.enabled} onChange={(e) => onChange({ enabled: e.target.checked })} />
          <span className="switch" aria-hidden="true" />
          <span className="sr-only">{t("Show on widgets")}</span>
        </label>
        <button className="icon-btn" aria-expanded={expanded} aria-label={t("Calendar options")} onClick={() => setExpanded(!expanded)}>
          <ChevronIcon open={expanded} />
        </button>
      </div>

      {busyOnly && (
        <p className="warn row-warn">
          {c.provider === "outlook"
            ? t("This calendar only shares when you're busy, not event names. In Outlook, publish it with \"Can view all details\" and use that link (Change link).")
            : c.provider === "google"
              ? t("This link only shares when you're busy, not event names. In Google Calendar, copy the Secret address in iCal format and use it here (Change link).")
              : t("This link only shares when you're busy, not event names. Ask for a link that includes event details.")}
        </p>
      )}

      {expanded && (
        <div className="row-details">
          <div className="field">
            <span className="field-label">{t("Color")}</span>
            <div className="swatches" role="radiogroup" aria-label={t("Color")}>
              {CALENDAR_COLORS.map((col) => (
                <button
                  key={col}
                  role="radio"
                  aria-checked={c.color === col}
                  aria-label={col}
                  className={`swatch-btn${c.color === col ? " selected" : ""}`}
                  style={{ background: col }}
                  onClick={() => onChange({ color: col })}
                />
              ))}
              <ColorButton className="swatch-btn custom" value={c.color} label={t("Custom color")} onChange={(color) => onChange({ color })} />
            </div>
          </div>
          <div className="field">
            <span className="field-label">{t("Refresh")}</span>
            <Select
              label={t("Refresh")}
              value={c.refreshMinutes ?? "default"}
              minWidth={170}
              onChange={(v) => onChange({ refreshMinutes: v === "default" ? null : v })}
              options={[
                { value: "default" as number | "default", label: `Default (${defaultRefresh === 60 ? "1 hr" : `${defaultRefresh} min`})` },
                ...REFRESH_CHOICES.map((m) => ({ value: m as number | "default", label: every(m) })),
                ...(c.holiday ? [{ value: 1440 as number | "default", label: t("Every day") }] : []),
              ]}
            />
            <button className="btn" onClick={() => void ipc.refreshCalendars([c.id])}>
              <RefreshIcon /> {t("Refresh now")}
            </button>
          </div>
          {/* Holiday calendars are chosen in the Holidays section, not by link. */}
          {!c.holiday && <UpdateLink id={c.id} />}
          <div className="field">
            <span className="field-label" />
            {confirming ? (
              <div className="confirm">
                <span>{t("Remove {name}? Its link is deleted from this PC.", { name: calendarName(c) })}</span>
                <button className="btn danger" onClick={onRemove}>
                  {t("Remove")}
                </button>
                <button className="btn" onClick={() => setConfirming(false)}>
                  {t("Cancel")}
                </button>
              </div>
            ) : (
              <button className="btn subtle-danger" onClick={() => setConfirming(true)}>
                {t("Remove calendar")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SyncStatus({ status }: { status: CalendarStatus | undefined }) {
  useNow(30_000); // keep "x min ago" fresh
  if (!status) return <span>{t("Waiting to sync")}</span>;
  if (status.syncing) return <span>{t("Syncing…")}</span>;
  if (status.error)
    return (
      <span className="error-text" title={t(status.error)}>
        <AlertIcon /> {t(status.error)}
      </span>
    );
  return <span>{status.lastSuccess ? t("Synced {time}", { time: timeAgo(status.lastSuccess) }) : t("Not synced yet")}</span>;
}

function UpdateLink({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return setError(t("Paste the new iCal link first."));
    setBusy(true);
    setError(null);
    try {
      await ipc.updateCalendarLink(id, url);
      setUrl("");
      setOpen(false);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="field">
      <span className="field-label">{t("Link")}</span>
      {open ? (
        <form className="link-form" onSubmit={submit}>
          <input
            className="text-input"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder={t("Paste the new iCal link")}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setError(null);
            }}
          />
          <button className="btn" type="submit" disabled={busy}>
            {busy ? t("Checking…") : t("Save")}
          </button>
          <button className="btn" type="button" onClick={() => setOpen(false)}>
            {t("Cancel")}
          </button>
          {error && <p className="form-error">{error}</p>}
        </form>
      ) : (
        <button className="btn" onClick={() => setOpen(true)}>
          {t("Change link")}
        </button>
      )}
    </div>
  );
}

export function AddCalendar({
  first,
  onAdded,
  nextColor,
  placeholder = "https://calendar.google.com/calendar/ical/…/basic.ics",
}: {
  first: boolean;
  onAdded: (c: CalendarRef) => Promise<void>;
  nextColor: string;
  placeholder?: string;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return setError(t("Paste your calendar's iCal link first."));
    setBusy(true);
    setError(null);
    try {
      const added = await ipc.addCalendar(url);
      await onAdded({
        id: added.id,
        name: added.name ?? (added.provider === "outlook" ? t("Outlook calendar") : added.provider === "google" ? t("Google calendar") : t("Calendar")),
        color: nextColor,
        enabled: true,
        refreshMinutes: null,
        provider: added.provider,
        holiday: null,
      });
      setUrl("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`card add${first ? " first" : ""}`}>
      {first && (
        <div className="empty">
          <h2>{t("Add your first calendar")}</h2>
          <p className="subtle">{t("Paste the iCal link from Google Calendar or Outlook. The steps are below.")}</p>
        </div>
      )}
      <form className="add-form" onSubmit={submit}>
        <input
          className="text-input"
          type="password"
          autoComplete="off"
          spellCheck={false}
          aria-label={t("Calendar iCal link")}
          autoFocus={first}
          placeholder={placeholder}
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setError(null);
          }}
        />
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? (
            t("Checking link…")
          ) : (
            <>
              <PlusIcon /> {t("Add calendar")}
            </>
          )}
        </button>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}

function Help({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card help-item">
      <button className="help-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronIcon open={open} />
        <span>{title}</span>
      </button>
      {open && <div className="help-body">{children}</div>}
    </div>
  );
}
