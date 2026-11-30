/**
 * HistoryPanel: scrollable list of the lines on the current path.
 */
import { useEffect, useRef } from "react";
import type { HistoryEntry } from "./useEngine.ts";

interface HistoryPanelProps {
  history: HistoryEntry[];
}

export function HistoryPanel({ history }: HistoryPanelProps) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [history.length]);

  return (
    <div aria-label="Line history" className="gk-panel gk-history">
      {history.length === 0 && <p className="gk-muted">No lines yet.</p>}
      {history.map((h) => (
        <div key={h.key} className="gk-history__line">
          {h.speaker && <span className="gk-history__speaker">{h.speaker}: </span>}
          {h.text}
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}
