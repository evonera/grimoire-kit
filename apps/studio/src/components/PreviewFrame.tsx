import { useEffect, useRef } from "react";
import type { Story } from "@grimoire/engine";
import { isFromPreview } from "../lib/protocol";
import type { ToPreview } from "../lib/protocol";

/**
 * Hosts preview.html in an iframe (own document, no Tailwind) and keeps it in
 * sync by postMessage, debounced to 120 ms.
 */
export function PreviewFrame({
  view,
  story,
  playKey,
  selected,
  onSelect,
  title,
}: {
  view: "player" | "map";
  story: Story;
  playKey: number;
  selected?: string;
  onSelect?: (id: string) => void;
  title: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const latest = useRef<ToPreview>({ type: "studio:state", story, playKey, selected });
  latest.current = { type: "studio:state", story, playKey, selected };

  const send = () => {
    if (ready.current) frame.current?.contentWindow?.postMessage(latest.current, location.origin);
  };

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || !isFromPreview(e.data)) return;
      if (e.data.type === "studio:ready") {
        ready.current = true;
        send();
      } else onSelect?.(e.data.id);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSelect]);

  useEffect(() => {
    const t = setTimeout(send, 120);
    return () => clearTimeout(t);
  }, [story, playKey, selected]);

  const src = `${import.meta.env.BASE_URL}preview.html${view === "map" ? "?view=map" : ""}`;
  return <iframe ref={frame} src={src} title={title} className="h-full w-full border-0 bg-black" />;
}
