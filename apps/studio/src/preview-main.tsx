/**
 * The isolated preview page. It loads the player's own stylesheet and nothing
 * from Tailwind, so the preview looks exactly like a shipped app. It runs in a
 * sandboxed iframe (opaque origin) and talks to the editor by postMessage.
 */
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { GrimoirePlayer } from "@grimoire/ui";
import "@grimoire/ui/theme.css";
import { isToPreview } from "./lib/protocol.ts";
import type { ToPreview } from "./lib/protocol.ts";

function Preview() {
  const [state, setState] = useState<ToPreview | null>(null);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // Only the embedding editor may send; its origin is not known to a sandboxed page.
      if (e.source !== window.parent || !isToPreview(e.data)) return;
      setState(e.data);
    };
    // Keys pressed inside the frame never reach the editor page, so pass Escape up (the full-window dialog closes on it).
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.parent.postMessage({ type: "studio:escape" }, "*");
    };
    window.addEventListener("message", onMessage);
    window.addEventListener("keydown", onKey);
    window.parent.postMessage({ type: "studio:ready" }, "*");
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (!state) return null;
  return <GrimoirePlayer key={state.playKey} story={state.story} autoStart assetBase="" />;
}

const root = document.getElementById("root");
if (!root) throw new Error("No #root element found");
createRoot(root).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
