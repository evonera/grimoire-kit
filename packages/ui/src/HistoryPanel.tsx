/**
 * HistoryPanel: scrollable list of past lines (for skip-back review).
 */
import { useEffect, useRef } from "react";
import type { HistoryEntry } from "./useEngine.ts";

interface HistoryPanelProps {
  history: HistoryEntry[];
}

export function HistoryPanel({ history }: HistoryPanelProps) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history.length]);

  return (
    <div
      aria-label="Line history"
      className="gk-history flex max-h-64 flex-col gap-2 overflow-y-auto rounded-lg border p-3"
      style={{
        background: "var(--gk-panel)",
        borderColor: "var(--gk-accent)",
        color: "var(--gk-text)",
      }}
    >
      {history.length === 0 && (
        <p className="text-sm opacity-60">No lines yet.</p>
      )}
      {history.map((h) => (
        <div key={h.key} className="text-sm leading-snug">
          {h.speaker && (
            <span className="mr-1 font-bold" style={{ color: "var(--gk-accent)" }}>
              {h.speaker}:
            </span>
          )}
          {h.text}
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}
