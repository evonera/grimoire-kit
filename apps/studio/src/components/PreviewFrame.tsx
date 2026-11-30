import { useEffect, useRef } from "react";
import type { Story } from "@grimoire/engine";
import { isEscapeFrom, isFromPreview } from "../lib/protocol";
import type { ToPreview } from "../lib/protocol";

/**
 * Hosts preview.html in a sandboxed iframe (scripts allowed, no same-origin:
 * the page gets an opaque origin, so it cannot reach the editor's DOM, storage
 * or any key typed there). Kept in sync by postMessage, debounced to 120 ms.
 * The frame only ever receives the story, so "*" as target origin is safe.
 */
export function PreviewFrame({ story, playKey, title, onEscape }: { story: Story; playKey: number; title: string; onEscape?: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const escape = useRef(onEscape);
  escape.current = onEscape;
  const latest = useRef<ToPreview>({ type: "studio:state", story, playKey });
  latest.current = { type: "studio:state", story, playKey };

  const send = () => {
    if (ready.current) frame.current?.contentWindow?.postMessage(latest.current, "*");
  };

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // A sandboxed frame without allow-same-origin reports its origin as the string "null".
      if (e.source !== frame.current?.contentWindow || e.origin !== "null" || !isFromPreview(e.data)) return;
      if (isEscapeFrom(e, frame.current.contentWindow)) return void escape.current?.();
      if (e.data.type !== "studio:ready") return;
      ready.current = true;
      send();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    const t = setTimeout(send, 120);
    return () => clearTimeout(t);
  }, [story, playKey]);

  return <iframe ref={frame} src={`${import.meta.env.BASE_URL}preview.html`} sandbox="allow-scripts" title={title} className="h-full w-full border-0 bg-black" />;
}
