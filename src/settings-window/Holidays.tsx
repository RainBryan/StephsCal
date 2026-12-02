import { locale, t } from "../i18n";
import { useEffect, useState } from "react";
import {
  countryForHolidayId,
  countryForRegion,
  countryHolidayId,
  countryName,
  HOLIDAY_COUNTRIES,
  holidayCalendarName,
  HOLIDAY_REFRESH_MINUTES,
  holidayUrl,
  isReligiousHolidayId,
  RELIGIOUS_HOLIDAYS,
} from "../calendar/holidays";
import { ipc } from "../lib/ipc";
import { CALENDAR_COLORS, type CalendarRef, type Settings } from "../settings/schema";
import { Select } from "../ui/Select";
import { Row, Section, Toggle } from "./controls";

type Update = (change: (s: Settings) => Settings) => Promise<void>;

/** The built-in country holidays calendar, if there is one. */
export const countryHolidays = (s: Settings): CalendarRef | undefined =>
  s.calendars.find((c) => c.holiday && !isReligiousHolidayId(c.holiday));

async function addHoliday(update: Update, settings: Settings, id: string, fallbackName: string) {
  const added = await ipc.addCalendar(holidayUrl(id));
  await update((s) => ({
    ...s,
    calendars: [
      ...s.calendars.filter((c) => c.id !== added.id),
      {
        id: added.id,
        name: added.name ?? fallbackName,
        color: CALENDAR_COLORS[settings.calendars.length % CALENDAR_COLORS.length],
        enabled: true,
        refreshMinutes: HOLIDAY_REFRESH_MINUTES,
        provider: added.provider,
        holiday: id,
      },
    ],
  }));
}

async function removeCalendar(update: Update, id: string) {
  await update((s) => ({ ...s, calendars: s.calendars.filter((c) => c.id !== id) }));
  await ipc.removeCalendar(id);
}

let preparing = false;

/**
 * Runs when the Holidays controls first show: marks calendars that already
 * are Google holiday calendars (added by hand), and the first time ever adds
 * the holidays for the country set in Windows. Offline, it tries again next time.
 */
export async function prepareHolidays(settings: Settings, update: Update) {
  if (preparing) return;
  preparing = true;
  try {
    const feeds = await ipc.holidayFeeds();
    const untagged = feeds.filter((f) => settings.calendars.some((c) => c.id === f.id && !c.holiday));
    if (untagged.length) {
      await update((s) => ({
        ...s,
        calendars: s.calendars.map((c) => {
          const f = untagged.find((x) => x.id === c.id);
          return f ? { ...c, holiday: f.holiday } : c;
        }),
      }));
    }
    if (settings.general.holidaysSetUp) return;
    const hasCountry = Boolean(countryHolidays(settings)) || feeds.some((f) => !isReligiousHolidayId(f.holiday));
    if (!hasCountry) {
      const country = countryForRegion(await ipc.windowsRegion().catch(() => null));
      await addHoliday(update, settings, countryHolidayId(country, true), holidayCalendarName(country.id) ?? country.name);
    }
    await update((s) => ({ ...s, general: { ...s.general, holidaysSetUp: true } }));
  } catch {
    // Offline or Google unreachable: the next visit tries again.
  } finally {
    preparing = false;
  }
}

/** Countries by name in the app's language. */
const countryOptions = () => [
  { value: "", label: t("No holidays") },
  ...HOLIDAY_COUNTRIES.map((c) => ({ value: c.code, label: countryName(c) })).sort((a, b) => a.label.localeCompare(b.label, locale())),
];

/** Country, observances and religious holiday calendars, applied right away. */
export function HolidaySettings({ settings, update }: { settings: Settings; update: Update }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void prepareHolidays(settings, update);
    // Once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const countryCal = countryHolidays(settings);
  const country = countryCal?.holiday ? countryForHolidayId(countryCal.holiday) : undefined;
  const observances = countryCal?.holiday ? !countryCal.holiday.endsWith(".official") : true;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      // Choosing (or turning off) holidays counts as set up: never re-added.
      await update((s) => ({ ...s, general: { ...s.general, holidaysSetUp: true } }));
    } catch (e) {
      setError(typeof e === "string" ? t(e) : t("Couldn't reach Google Calendar. Check your internet connection and try again."));
    } finally {
      setBusy(false);
    }
  };

  const setCountry = (code: string) =>
    run(async () => {
      if (!code) {
        if (countryCal) await removeCalendar(update, countryCal.id);
        return;
      }
      const next = HOLIDAY_COUNTRIES.find((c) => c.code === code);
      if (!next) return;
      const id = countryHolidayId(next, observances);
      if (countryCal) {
        await ipc.updateCalendarLink(countryCal.id, holidayUrl(id));
        await update((s) => ({
          ...s,
          calendars: s.calendars.map((c) => (c.id === countryCal.id ? { ...c, holiday: id, name: holidayCalendarName(id) ?? c.name } : c)),
        }));
      } else {
        await addHoliday(update, settings, id, holidayCalendarName(id) ?? next.name);
      }
    });

  const setObservances = (on: boolean) =>
    run(async () => {
      if (!countryCal || !country) return;
      const id = countryHolidayId(country, on);
      await ipc.updateCalendarLink(countryCal.id, holidayUrl(id));
      await update((s) => ({ ...s, calendars: s.calendars.map((c) => (c.id === countryCal.id ? { ...c, holiday: id } : c)) }));
    });

  // Hidden from widgets with the switch in the calendar list: show it again.
  const show = (id: string) => update((s) => ({ ...s, calendars: s.calendars.map((c) => (c.id === id ? { ...c, enabled: true } : c)) }));

  const toggleReligion = (id: string) =>
    run(async () => {
      const existing = settings.calendars.find((c) => c.holiday === id);
      if (existing && !existing.enabled) await show(existing.id);
      else if (existing) await removeCalendar(update, existing.id);
      else await addHoliday(update, settings, id, holidayCalendarName(id) ?? id);
    });

  return (
    <Section title={t("Holidays")}>
      <Row label={t("Public holidays")} hint={t("From Google's public holiday calendars. Starts with the country set in Windows")}>
        <Select label={t("Holidays for")} value={country?.code ?? ""} minWidth={220} onChange={(v) => void setCountry(v)} options={countryOptions()} disabled={busy} />
      </Row>
      {countryCal && !countryCal.enabled && (
        <Row label={t("Hidden from your widgets")} hint={t("Its switch in the calendar list above is off")}>
          <button className="btn" onClick={() => void show(countryCal.id)}>
            {t("Show on widgets")}
          </button>
        </Row>
      )}
      {country && (
        <Row label={t("Include observances")} hint={t("Days like Mother's Day and Halloween, not just public holidays")}>
          <Toggle label={t("Include observances")} checked={observances} onChange={(v) => void setObservances(v)} />
        </Row>
      )}
      <Row label={t("Religious holidays")} hint={t("Select to add or remove. Add as many as you like")}>
        <div className="chip-toggles" role="group" aria-label={t("Religious holidays")}>
          {RELIGIOUS_HOLIDAYS.map((r) => {
            const cal = settings.calendars.find((c) => c.holiday === r.id);
            const hidden = Boolean(cal && !cal.enabled);
            return (
              <button
                key={r.id}
                className={`chip-toggle${cal && !hidden ? " on" : ""}${hidden ? " hidden" : ""}`}
                aria-pressed={Boolean(cal) && !hidden}
                title={hidden ? t("Hidden from your widgets. Select to show it again") : undefined}
                disabled={busy}
                onClick={() => void toggleReligion(r.id)}
              >
                {hidden ? t("{name} (hidden)", { name: t(r.name) }) : t(r.name)}
              </button>
            );
          })}
        </div>
      </Row>
      {(busy || error) && (
        <div className="set-row">
          <p className={error ? "form-error" : "subtle"}>{error ?? t("Updating holidays…")}</p>
        </div>
      )}
    </Section>
  );
}
