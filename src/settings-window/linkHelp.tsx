import { openUrl } from "@tauri-apps/plugin-opener";
import { msg, t } from "../i18n";

/** Where to find a calendar's private link, shared by the setup guide and the Calendars page. */
export type LinkSource = "google" | "outlook";

/** The steps up to copying the link; each page adds where to paste it. Text goes through tr(). */
export const LINK_STEPS: Record<LinkSource, string[]> = {
  google: [
    msg("Open **Google Calendar** in a web browser on a computer (the phone app doesn't show this link)."),
    msg("On the left, under **My calendars**, point at your calendar, select the three dots **⋮**, then **Settings and sharing**."),
    msg("Scroll down to **Integrate calendar**."),
    msg("Find **Secret address in iCal format**, select the eye or copy button, and copy the link that ends in `basic.ics`."),
  ],
  outlook: [
    msg("Open **Outlook on the web** (outlook.com, or outlook.office.com for work and school) and select **Settings** (the gear)."),
    msg("Go to **Calendar**, then **Shared calendars**."),
    msg("Under **Publish a calendar**, pick your calendar, choose **Can view all details**, and select **Publish**."),
    msg("Copy the **ICS** link (not the HTML one)."),
  ],
};

const SETTINGS_URL: Record<LinkSource, string> = {
  google: "https://calendar.google.com/calendar/r/settings",
  outlook: "https://outlook.live.com/calendar/0/options/calendar/SharedCalendars",
};

/** Opens the service's calendar settings in the browser. */
export function OpenSettingsButton({ source }: { source: LinkSource }) {
  return (
    <button className="btn" onClick={() => void openUrl(SETTINGS_URL[source]).catch(() => undefined)}>
      {source === "google" ? t("Open Google Calendar settings") : t("Open Outlook calendar settings")}
    </button>
  );
}
