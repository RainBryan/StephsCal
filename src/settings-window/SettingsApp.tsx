import { useState, type ReactNode } from "react";
import { msg, setLanguage, t } from "../i18n";
import { useSettings } from "../settings/useSettings";
import { AboutPage } from "./AboutPage";
import { AppearancePage } from "./AppearancePage";
import { SettingsPage, type SettingsSection } from "./SettingsPage";
import { Setup } from "./Setup";
import { TitleBar } from "./TitleBar";
import { UpdateBanner } from "./UpdateBanner";
import { ProfilesPage } from "./ProfilesPage";
import { WidgetsPage } from "./WidgetsPage";
import { CalendarsPage } from "./CalendarsPage";
import { useAppTheme } from "./theme";
import { useAnimationLevel } from "../lib/pause";
import { BrushIcon, CalendarIcon, GearIcon, GridIcon, InfoIcon, LayersIcon } from "./icons";
import { ContextMenuProvider } from "../ui/ContextMenu";
import "./settings.css";

export type PageId = "calendars" | "widgets" | "appearance" | "profiles" | "settings" | "about";

const PAGES: Array<{ id: PageId; label: string; icon: ReactNode }> = [
  { id: "calendars", label: msg("Calendars"), icon: <CalendarIcon /> },
  { id: "widgets", label: msg("Widgets"), icon: <GridIcon /> },
  { id: "appearance", label: msg("Appearance"), icon: <BrushIcon /> },
  { id: "profiles", label: msg("Profiles"), icon: <LayersIcon /> },
  { id: "settings", label: msg("Settings"), icon: <GearIcon /> },
];

/** The Settings window: a sidebar of pages, About at the bottom. */
export function SettingsApp({ initialPage = "calendars", initialSection = "theme" }: { initialPage?: PageId; initialSection?: SettingsSection }) {
  const [settings, update] = useSettings();
  const [page, setPage] = useState<PageId>(initialPage);
  const [section, setSection] = useState<SettingsSection>(initialSection);
  // Before anything renders, so every t() below speaks the chosen language.
  setLanguage(settings?.general.language);
  useAppTheme(settings?.general.appTheme);
  // The Appearance preview moves like the widgets do.
  useAnimationLevel(settings?.general.petAnimation);

  // First run: the setup guide takes over the whole window.
  if (settings && !settings.general.setupDone) {
    return (
      <div className="settings">
        <TitleBar />
        <main className="content setup-content">
          <Setup settings={settings} update={update} onFinish={() => setPage("calendars")} />
        </main>
      </div>
    );
  }

  const navItem = (id: PageId, label: string, icon: ReactNode) => (
    <button key={id} className={`nav-item${page === id ? " active" : ""}`} aria-current={page === id ? "page" : undefined} onClick={() => setPage(id)}>
      {icon}
      <span>{t(label)}</span>
    </button>
  );

  // Right-click menus only where there's something to do (theme tiles, widget,
  // calendar and profile rows); elsewhere nothing opens.
  return (
    <ContextMenuProvider tone="settings">
    <div className="settings">
      <TitleBar />
      <nav className="nav" aria-label={t("Pages")}>
        <div className="nav-brand" data-tauri-drag-region>
          <img src="/app-icon.png" alt="" width={40} height={40} data-tauri-drag-region />
          <span data-tauri-drag-region>StephsCal</span>
        </div>
        {PAGES.map((p) => navItem(p.id, p.label, p.icon))}
        <div className="nav-spacer" data-tauri-drag-region />
        {navItem("about", msg("About"), <InfoIcon />)}
      </nav>
      <main className="content">
        {!(page === "settings" && section === "updates") && (
          <UpdateBanner
            onDetails={() => {
              setSection("updates");
              setPage("settings");
            }}
          />
        )}
        {!settings ? null : page === "calendars" ? (
          <CalendarsPage settings={settings} update={update} />
        ) : page === "appearance" ? (
          <AppearancePage settings={settings} update={update} />
        ) : page === "widgets" ? (
          <WidgetsPage settings={settings} update={update} />
        ) : page === "profiles" ? (
          <ProfilesPage settings={settings} update={update} />
        ) : page === "settings" ? (
          <SettingsPage settings={settings} update={update} section={section} onSection={setSection} />
        ) : (
          <AboutPage />
        )}
      </main>
    </div>
    </ContextMenuProvider>
  );
}
