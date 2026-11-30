import React from "react";
import { createRoot } from "react-dom/client";
import { GrimoirePlayer } from "@grimoire/ui";
import "@grimoire/ui/theme.css";
import story from "../story.json";
import type { Story } from "@grimoire/engine";

/** Dark "hollow" theme: deep navy background, amber accent. */
const hollowTheme = {
  "--gk-bg": "#0d0f1a",
  "--gk-text": "#ddd8c4",
  "--gk-accent": "#c9a227",
  "--gk-panel": "rgba(5, 7, 15, 0.88)",
  "--gk-choice-bg": "rgba(201, 162, 39, 0.1)",
  "--gk-choice-text": "#ddd8c4",
  "--gk-font": "'Georgia', serif",
};

const root = document.getElementById("root");
if (!root) throw new Error("No #root element found");

createRoot(root).render(
  <React.StrictMode>
    <GrimoirePlayer
      story={story as Story}
      theme={hollowTheme}
      autoStart
      assetBase="/"
    />
  </React.StrictMode>,
);
