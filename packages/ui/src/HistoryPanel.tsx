/**
 * HistoryPanel: scrollable list of the lines on the current path.
 * `colors` maps a speaker name to its colour (optional).
 */
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { HistoryEntry } from "./useEngine.ts";

interface HistoryPanelProps {
  history: HistoryEntry[];
  colors?: Record<string, string>;
}

export function HistoryPanel({ history, colors }: HistoryPanelProps) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [history.length]);

  return (
    <div aria-label="Line history" className="gk-history">
      {history.length === 0 && <p className="gk-muted">No lines yet.</p>}
      {history.map((h) => (
        <div key={h.key} className="gk-history__line">
          {h.speaker && (
            <span
              className="gk-history__speaker"
              style={h.speaker && colors?.[h.speaker] ? ({ "--gk-speaker": colors[h.speaker] } as CSSProperties) : undefined}
            >
              {h.speaker}
            </span>
          )}
          <span className="gk-history__text">{h.text}</span>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}
