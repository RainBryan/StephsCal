import { t } from "../i18n";
import { useEffect, useState } from "react";
import { ipc, on } from "../lib/ipc";

/** Shown at the top of Settings when an update is waiting to be installed. */
export function UpdateBanner({ onDetails }: { onDetails: () => void }) {
  const [version, setVersion] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let off: (() => void) | undefined;
    ipc.pendingUpdate().then(setVersion).catch(() => undefined);
    on<string>("update-available", (v) => setVersion(v)).then((u) => (off = u));
    return () => off?.();
  }, []);

  if (!version || hidden) return null;

  const install = async () => {
    setBusy(true);
    setError(null);
    try {
      await ipc.installUpdate(); // StephsCal restarts on success
    } catch (e) {
      setError(typeof e === "string" ? t(e) : t("The update couldn't be installed."));
      setBusy(false);
    }
  };

  return (
    <div className="update-banner" role="status">
      <div className="update-banner-text">
        <strong>{t("StephsCal {v} is ready", { v: version })}</strong>
        <span>{error ?? t("Install it now, or whenever suits you. Your widgets and calendars are kept.")}</span>
      </div>
      <div className="update-banner-actions">
        <button className="btn" onClick={onDetails} disabled={busy}>
          {t("Details")}
        </button>
        <button className="btn" onClick={() => setHidden(true)} disabled={busy}>
          {t("Later")}
        </button>
        <button className="btn primary" onClick={() => void install()} disabled={busy}>
          {busy ? t("Installing…") : t("Update and restart")}
        </button>
      </div>
    </div>
  );
}
