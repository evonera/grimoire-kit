/// <reference types="vite/client" />
import React from "react";
import { createRoot } from "react-dom/client";
import { GrimoirePlayer } from "@grimoire/ui";
import "@grimoire/ui/theme.css";
import "./hollow.css";
import { Hud } from "./Hud.tsx";
import story from "../story.json";
import type { Story } from "@grimoire/engine";

/** Navy, amber and bone. System font stacks only (no web fonts). */
const hollowTheme = {
  "--gk-bg": "#0b1020",
  "--gk-text": "#e6dfcc",
  "--gk-accent": "#e0a030",
  "--gk-panel": "rgba(6, 9, 20, 0.9)",
  "--gk-choice-bg": "rgba(224, 160, 48, 0.1)",
  "--gk-choice-text": "#e6dfcc",
  "--gk-muted": "rgba(230, 223, 204, 0.78)",
  "--gk-font": "Charter, 'Bitstream Charter', 'Sitka Text', Cambria, Georgia, serif",
  "--gk-font-display": "Baskerville, 'Baskerville Old Face', 'Hoefler Text', Garamond, 'Times New Roman', serif",
};

const root = document.getElementById("root");
if (!root) throw new Error("No #root element found");

createRoot(root).render(
  <React.StrictMode>
    <GrimoirePlayer
      story={story as Story}
      theme={hollowTheme}
      autoStart
      assetBase={import.meta.env.BASE_URL}
      renderHud={Hud}
      intro={{ title: "The Hollow", tagline: "Your grandmother's house remembers you. It wants you to stay.", credit: "Built on Grimoire Kit" }}
    />
  </React.StrictMode>,
);
