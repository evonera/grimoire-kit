import { useEffect, useRef } from "react";
import type { HudContext } from "@grimoire/ui";
import { hudModel } from "./hud.ts";

function Flame({ lit, justLost }: { lit: boolean; justLost: boolean }) {
  return (
    <svg
      viewBox="0 0 20 28"
      width="18"
      height="25"
      aria-hidden
      className={`dg-flame ${lit ? "dg-flame--lit" : "dg-flame--dark"}${justLost ? " dg-flame--lost" : ""}`}
    >
      <path d="M10 1 C12 8 18 11 18 19 A8 8 0 0 1 2 19 C2 14 5 12 6 8 C8 10 8 12 9 13 C9 9 9 5 10 1 Z" />
    </svg>
  );
}

/** Torch meter, score and keys. Passed to GrimoirePlayer as `renderHud`. */
export function Hud({ vars }: HudContext) {
  const m = hudModel(vars);
  // Flicker only on the render where the torch dropped (the ref is updated after paint).
  const prev = useRef(m.torch);
  const dropped = m.torch < prev.current;
  useEffect(() => {
    prev.current = m.torch;
  }, [m.torch]);

  return (
    <div className="dg-hud">
      <div className={`dg-torch${dropped ? " dg-torch--hit" : ""}`} role="img" aria-label={m.label}>
        {Array.from({ length: m.maxTorch }, (_, i) => (
          <Flame key={i} lit={i < m.torch} justLost={dropped && i === m.torch} />
        ))}
      </div>
      <div className="dg-stat">
        <span className="dg-stat__name">Score</span> <span className="dg-stat__val">{m.score}</span>
      </div>
      <div className="dg-stat">
        <span className="dg-stat__name">Keys</span> <span className="dg-stat__val">{m.keys}</span>
      </div>
    </div>
  );
}
