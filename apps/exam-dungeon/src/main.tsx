/// <reference types="vite/client" />
import React from "react";
import { createRoot } from "react-dom/client";
import { GrimoirePlayer } from "@grimoire/ui";
import "@grimoire/ui/theme.css";
import "@fontsource/im-fell-english/400.css";
import "./dungeon.css";
import { Hud } from "./Hud.tsx";
import story from "../story.json";
import type { Story } from "@grimoire/engine";

/**
 * Dungeon theme: stone grey, torch orange, parchment text, system monospace for text.
 * The title uses the kit's one web font, IM Fell English (self-hosted, roman 400 only).
 */
const dungeonTheme = {
  "--gk-bg": "#1b1a1c",
  "--gk-text": "#eadcb8",
  "--gk-accent": "#e07b39",
  "--gk-panel": "rgba(20, 18, 17, 0.94)",
  "--gk-choice-bg": "rgba(224, 123, 57, 0.12)",
  "--gk-choice-text": "#eadcb8",
  "--gk-muted": "rgba(234, 220, 184, 0.78)",
  "--gk-font": "ui-monospace, 'SF Mono', Menlo, Consolas, 'Courier New', monospace",
  "--gk-font-display": "'IM Fell English', 'Palatino Linotype', Palatino, serif",
  // IM Fell has one weight: bold labels stay at 400 instead of a smeared fake bold.
  fontSynthesisWeight: "none",
};

const root = document.getElementById("root");
if (!root) throw new Error("No #root element found");

createRoot(root).render(
  <React.StrictMode>
    <GrimoirePlayer story={story as Story} theme={dungeonTheme} autoStart assetBase={import.meta.env.BASE_URL} renderHud={Hud}
      showMap={false}
      intro={{ title: "Exam Dungeon", tagline: "Answer to climb. Wrong answers cost you torchlight.", credit: "Built on Grimoire Kit" }}
    />
  </React.StrictMode>,
);
