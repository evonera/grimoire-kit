/**
 * DialogueBox: the current line with speaker name and a typewriter reveal.
 * `apiRef.advance()` finishes the reveal first, then calls `onNext`.
 * With `instant` (reduced motion, skip) the full text shows at once.
 * The text region is `aria-live="polite"` so screen readers hear new lines.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, MutableRefObject, ReactNode } from "react";
import type { LineView } from "./useEngine.ts";
import { Icon } from "./icons.tsx";

export interface DialogueApi {
  advance: () => void;
}

interface DialogueBoxProps {
  line: LineView | null;
  speakerColor?: string;
  charsPerSec: number;
  instant: boolean;
  onNext: () => void;
  /** Called with the line once it is fully shown. */
  onRevealed: (line: LineView) => void;
  apiRef: MutableRefObject<DialogueApi | null>;
  /** Changes when the story enters a new node: the text area fades in again. */
  nodeKey?: string;
  /** Show the click-to-continue mark once the line is done (default true). */
  continuePrompt?: boolean;
  /** Slot along the bottom edge of the box (the quick menu). */
  footer?: ReactNode;
}

export function DialogueBox({ line, speakerColor, charsPerSec, instant, onNext, onRevealed, apiRef, nodeKey, continuePrompt = true, footer }: DialogueBoxProps) {
  const full = line?.text ?? "";
  const [shown, setShown] = useState(0);
  const complete = instant || shown >= full.length;
  const completeRef = useRef(complete);
  completeRef.current = complete;

  // Restart the reveal whenever a new line arrives (reset during render, no stale frame).
  const [prevLine, setPrevLine] = useState(line);
  if (prevLine !== line) {
    setPrevLine(line);
    setShown(0);
  }

  useEffect(() => {
    if (instant || !line || full.length === 0) return;
    const ms = Math.max(10, 1000 / Math.max(1, charsPerSec));
    const t = window.setInterval(() => {
      setShown((s) => {
        if (s >= full.length) { window.clearInterval(t); return s; }
        return s + 1;
      });
    }, ms);
    return () => window.clearInterval(t);
  }, [line, full, charsPerSec, instant]);

  apiRef.current = {
    advance: () => (completeRef.current ? onNext() : setShown(full.length)),
  };
  // Tell the player which line is fully shown (layout effect: no frame with early choices).
  useLayoutEffect(() => {
    if (line && complete) onRevealed(line);
  }, [line, complete, onRevealed]);
  useEffect(() => () => { apiRef.current = null; }, [apiRef]);

  // No line: only the footer bar (ending screens, the moment before the first line).
  if (!line) return footer ? <div className="gk-dialogue gk-dialogue--bar">{footer}</div> : null;
  return (
    <div className="gk-dialogue" onClick={() => apiRef.current?.advance()}>
      {line.speaker && (
        <div
          className="gk-nameplate gk-dialogue__speaker"
          style={speakerColor ? ({ "--gk-speaker": speakerColor } as CSSProperties) : undefined}
        >
          {line.speaker}
        </div>
      )}
      <div className="gk-dialogue__body" key={nodeKey}>
        <p className="gk-dialogue__text" aria-live="polite">
          {complete ? full : full.slice(0, Math.max(1, shown))}
          {!complete && <span aria-hidden className="gk-caret" />}
          {complete && continuePrompt && (
            <span className="gk-continue" aria-hidden>
              <Icon name="chevron" size={16} />
            </span>
          )}
        </p>
      </div>
      {footer}
    </div>
  );
}
