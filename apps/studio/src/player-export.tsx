/**
 * Entry of the exported single-file game (built by vite.player.config.ts, never loaded by the Studio itself).
 * It reads the story from <script type="application/json" id="grimoire-story"> and plays it.
 * theme.css is injected as a <style> tag so the build stays one JS file.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { loadStoryFromObject } from "@grimoire/engine";
import { GrimoirePlayer } from "@grimoire/ui";
import css from "@grimoire/ui/theme.css?inline";

const style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

const root = document.getElementById("root");
const data = document.getElementById("grimoire-story");
if (!root || !data) throw new Error("Missing #root or #grimoire-story");
const loaded = loadStoryFromObject(JSON.parse(data.textContent ?? "null"));
if (!loaded.story) {
  root.textContent = "This game file is damaged: the story could not be read.";
} else {
  const story = loaded.story;
  const tagline = story.meta.description?.split("\n\n")[0];
  createRoot(root).render(
    <StrictMode>
      {/* The intro click is what lets the browser start audio. */}
      <GrimoirePlayer story={story} autoStart intro={{ title: story.meta.title, ...(tagline ? { tagline } : {}), credit: "Made with Grimoire Studio" }} />
    </StrictMode>,
  );
}
