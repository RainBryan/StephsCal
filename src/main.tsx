import React from "react";
import { installFonts } from "./fonts";
import ReactDOM from "react-dom/client";
import { Boundary } from "./canvas/Boundary";
import { Canvas } from "./canvas/Canvas";
import { windowLabel } from "./lib/ipc";
import { SettingsApp } from "./settings-window/SettingsApp";
import { isTextField } from "./ui/ContextMenu";
import "./styles.css";
import "./widgets/widgets.css";
import "./canvas/edit.css";
import "./widgets/combo/combo.css";

// Every window loads this bundle; the label decides what it shows.
const label = windowLabel();
const view =
  label.startsWith("canvas-") || label.startsWith("front-") ? (
    <Boundary retryAfter={3000}>
      <Canvas />
    </Boundary>
  ) : label === "settings" ? (
    <SettingsApp />
  ) : null;

// Never the browser's right-click menu (Back, Refresh, Print...). StephsCal's own
// (src/ui/ContextMenu.tsx) shows in the Settings window and in edit mode; text
// boxes keep Windows' (cut, copy, paste).
document.addEventListener("contextmenu", (e) => {
  if (!isTextField(e.target)) e.preventDefault();
});

installFonts();
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<React.StrictMode>{view}</React.StrictMode>);
