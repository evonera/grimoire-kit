/**
 * The isolated preview page. It loads the player's own stylesheet and nothing
 * from Tailwind, so the preview looks exactly like a shipped app. The editor
 * talks to it with postMessage (same origin only).
 * ?view=map shows the story map instead of the player.
 */
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { GrimoirePlayer, StoryMap } from "@grimoire/ui";
import "@grimoire/ui/theme.css";
import { isToPreview } from "./lib/protocol.ts";
import type { FromPreview, ToPreview } from "./lib/protocol.ts";

const view = new URLSearchParams(location.search).get("view");

function post(msg: FromPreview): void {
  window.parent.postMessage(msg, location.origin);
}

function Preview() {
  const [state, setState] = useState<ToPreview | null>(null);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent || !isToPreview(e.data)) return;
      setState(e.data);
    };
    window.addEventListener("message", onMessage);
    post({ type: "studio:ready" });
    return () => window.removeEventListener("message", onMessage);
  }, []);

  if (!state) return null;
  if (view === "map") {
    return (
      <div className="gk-player" style={{ height: "auto", minHeight: "100vh", overflow: "auto", background: "var(--gk-bg)" }}>
        <StoryMap story={state.story} currentNodeId={state.selected} onWarp={(id) => post({ type: "studio:select", id })} />
      </div>
    );
  }
  return <GrimoirePlayer key={state.playKey} story={state.story} autoStart assetBase="" />;
}

const root = document.getElementById("root");
if (!root) throw new Error("No #root element found");
createRoot(root).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
