import React from "react";
import { installFonts } from "./fonts";
import ReactDOM from "react-dom/client";
import { Boundary } from "./canvas/Boundary";
import { Canvas } from "./canvas/Canvas";
import { windowLabel } from "./lib/ipc";
import { SettingsApp } from "./settings-window/SettingsApp";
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

installFonts();
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<React.StrictMode>{view}</React.StrictMode>);
