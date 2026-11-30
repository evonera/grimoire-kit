import React from "react";
import { createRoot } from "react-dom/client";
import { GrimoirePlayer } from "@grimoire/ui";
import "@grimoire/ui/theme.css";
import "./dungeon.css";
import story from "../story.json";
import type { Story } from "@grimoire/engine";

/** Dungeon theme: stone grey, torch orange, parchment text, monospace feel. */
const dungeonTheme = {
  "--gk-bg": "#2b2b2e",
  "--gk-text": "#eadcb8",
  "--gk-accent": "#e07b39",
  "--gk-panel": "rgba(30, 28, 26, 0.92)",
  "--gk-choice-bg": "rgba(224, 123, 57, 0.12)",
  "--gk-choice-text": "#eadcb8",
  "--gk-font": "ui-monospace, 'Courier New', monospace",
};

const root = document.getElementById("root");
if (!root) throw new Error("No #root element found");

createRoot(root).render(
  <React.StrictMode>
    <GrimoirePlayer story={story as Story} theme={dungeonTheme} autoStart assetBase="/" />
  </React.StrictMode>,
);
