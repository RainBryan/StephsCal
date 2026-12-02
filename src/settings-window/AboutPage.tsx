import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useState } from "react";
import { t } from "../i18n";
import { ChevronIcon, HeartIcon } from "./icons";

/**
 * The project's GitHub page. Empty while StephsCal is private; the source
 * code and report-a-problem buttons show once it's set.
 */
export const REPO_URL = "";

export function AboutPage() {
  const [version, setVersion] = useState("");
  const [details, setDetails] = useState(false);
  useEffect(() => {
    getVersion().then(setVersion).catch(() => setVersion(""));
  }, []);
  const open = (url: string) => void openUrl(url).catch(() => undefined);

  return (
    <div className="page about-page">
      <header className="about-hero">
        <img src="/app-icon.png" alt="" width={72} height={72} />
        <div>
          <h1>StephsCal</h1>
          <p className="subtle">
            {version ? t("Version {v}", { v: version }) + " · " : ""}
            {t("Calendar widgets for your desktop")}
          </p>
        </div>
      </header>

      <section className="card prose about-card">
        <h2>
          <HeartIcon /> {t("Made by Bryan for Stephanie")}
        </h2>
        <p>
          {t(
            "StephsCal is short for Steph's Calendar. I made this for my gorgeous wife Stephanie, who wanted to display her Google calendar on her desktop as a simple good looking widget, without paying any subscription. After some time we couldn't find any good apps so I made this for her ❤️",
          )}
        </p>
      </section>

      <section className="card prose about-card">
        <h2>{t("Privacy")}</h2>
        <p>
          {t(
            "No accounts, ads, analytics or tracking. Nothing about you or your events is ever sent to anyone else. Calendar links are kept in Windows Credential Manager, and downloaded events are stored encrypted on this PC so widgets work offline.",
          )}
        </p>
        <button className="btn link about-more" aria-expanded={details} onClick={() => setDetails(!details)}>
          <ChevronIcon open={details} /> {t("What StephsCal connects to")}
        </button>
        {details && (
          <ul className="about-list">
            <li>{t("Your calendar providers, like Google or Outlook, to download your calendars from the links you added.")}</li>
            <li>{t("Google's public holiday calendars you chose, once a day. The request has nothing about you in it.")}</li>
            <li>{t("GitHub, to check for StephsCal updates every 6 hours (published versions only).")}</li>
            <li>{t("Nothing else. Photo frame pictures, your own stickers and backgrounds never leave this PC.")}</li>
          </ul>
        )}
      </section>

      <section className="card prose about-card">
        <h2>{t("License")}</h2>
        <p>{t("Free and open source under the MIT License. StephsCal is provided as is, without warranty of any kind.")}</p>
        {REPO_URL && (
          <div className="about-actions">
            <button className="btn" onClick={() => open(REPO_URL)}>
              {t("Source code")}
            </button>
            <button className="btn" onClick={() => open(`${REPO_URL}/issues/new/choose`)}>
              {t("Report a problem")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
