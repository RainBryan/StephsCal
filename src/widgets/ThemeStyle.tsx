import { useMemo } from "react";
import { activeCustomTheme, type CustomTheme, type Settings } from "../settings/schema";
import { scopedThemeCss } from "./themeCss";

/**
 * The CSS of the custom theme in use (or `theme`, while it's being edited),
 * cleaned and scoped to that theme's widgets (themeCss.ts).
 */
export function ThemeStyle({ settings, theme }: { settings: Pick<Settings, "appearance" | "customThemes">; theme?: CustomTheme }) {
  const t = theme ?? activeCustomTheme(settings, settings.appearance);
  const css = useMemo(() => (t ? scopedThemeCss(t.id, t.css) : ""), [t?.id, t?.css]); // eslint-disable-line react-hooks/exhaustive-deps
  return css ? <style data-theme-css={t?.id}>{css}</style> : null;
}
