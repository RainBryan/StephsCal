import { Fragment, type ReactNode } from "react";
import { t } from "./index";

/**
 * Text with a little markup, so translators keep whole sentences:
 * `**bold**` becomes <strong> and `` `code` `` becomes <code>.
 */
export function rich(s: string): ReactNode {
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i}>{p.slice(2, -2)}</strong>
    ) : p.startsWith("`") && p.endsWith("`") && p.length > 1 ? (
      <code key={i}>{p.slice(1, -1)}</code>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    ),
  );
}

/** t() then rich(). */
export const tr = (text: string, vars?: Record<string, string | number>) => rich(t(text, vars));
