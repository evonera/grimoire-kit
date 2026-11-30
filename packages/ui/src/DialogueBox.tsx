/**
 * DialogueBox: renders the current line with speaker name and a
 * typewriter reveal. Clicking the box completes the text instantly.
 */
import { useEffect, useRef, useState } from "react";
import type { LineView } from "./useEngine.ts";

interface DialogueBoxProps {
  line: LineView | null;
  speakerColor?: string;
  charsPerSec: number;
  onRevealDone: () => void;
}

export function DialogueBox({ line, speakerColor, charsPerSec, onRevealDone }: DialogueBoxProps) {
  const [shown, setShown] = useState(0);
  const full = line?.text ?? "";
  const doneRef = useRef(false);

  // Reset the reveal whenever a new line arrives.
  useEffect(() => {
    setShown(full.length > 0 ? 1 : 0);
    doneRef.current = false;
  }, [full]);

  // Advance the reveal with an interval sized to the speed (chars/sec).
  useEffect(() => {
    if (!line || full.length === 0) return;
    const ms = Math.max(10, 1000 / Math.max(1, charsPerSec));
    const t = window.setInterval(() => {
      setShown((s) => {
        if (s >= full.length) {
          window.clearInterval(t);
          return s;
        }
        return s + 1;
      });
    }, ms);
    return () => window.clearInterval(t);
  }, [line, full, charsPerSec]);

  useEffect(() => {
    if (line && shown >= full.length && full.length > 0 && !doneRef.current) {
      doneRef.current = true;
      onRevealDone();
    }
  }, [shown, full, line, onRevealDone]);

  if (!line) return null;
  const revealed = full.slice(0, Math.max(1, shown));
  const complete = shown >= full.length;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Dialogue. Click to reveal full text."
      onClick={() => setShown(full.length)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") setShown(full.length);
      }}
      className="gk-dialogue mx-auto w-full max-w-3xl cursor-pointer rounded-lg border p-4 md:p-6"
      style={{
        background: "var(--gk-panel)",
        borderColor: "var(--gk-accent)",
        color: "var(--gk-text)",
      }}
    >
      {line.speaker && (
        <div
          className="mb-2 font-bold"
          style={{ color: speakerColor ?? "var(--gk-accent)" }}
        >
          {line.speaker}
        </div>
      )}
      <p className="text-base leading-relaxed md:text-lg" style={{ minHeight: "3em" }}>
        {revealed}
        {!complete && (
          <span
            aria-hidden
            className="ml-0.5 inline-block"
            style={{
              width: "0.5em",
              height: "1em",
              background: "var(--gk-accent)",
              animation: "gk-blink 0.7s step-end infinite",
            }}
          />
        )}
      </p>
    </div>
  );
}
