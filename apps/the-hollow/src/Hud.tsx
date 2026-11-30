import type { HudContext } from "@grimoire/ui";
import { hudModel } from "./hud.ts";

/** Candle flame that shrinks and dims with sanity; crackle lines appear under 4. */
export function Hud({ vars }: HudContext) {
  const m = hudModel(vars);
  return (
    <div className="hl-hud" data-low={m.low ? "true" : undefined}>
      <div className="hl-sanity" role="img" aria-label={m.label} style={{ ["--glow" as string]: m.glow }}>
        <svg viewBox="0 0 24 34" width="22" height="31" aria-hidden className="hl-candle">
          <rect x="9" y="19" width="6" height="13" rx="1" className="hl-wax" />
          <path className="hl-flame" d="M12 2 C14 8 18 11 18 16 A6 6 0 0 1 6 16 C6 12 9 10 12 2 Z" />
          {m.cracked && (
            <g className="hl-cracks" aria-hidden>
              <path d="M2 8 L7 12 L5 16 L10 20" />
              <path d="M22 6 L17 11 L19 15 L15 19" />
              <path d="M3 28 L8 25 L7 30" />
            </g>
          )}
        </svg>
      </div>
      {m.hasKey && (
        <svg viewBox="0 0 24 24" width="18" height="18" role="img" aria-label="Brass key" className="hl-item">
          <circle cx="7" cy="8" r="4" />
          <path d="M10 11 L20 21 M16 17 L19 14 M13 14 L16 11" />
        </svg>
      )}
      {m.hasLocket && (
        <svg viewBox="0 0 24 24" width="18" height="18" role="img" aria-label="Locket" className="hl-item">
          <path d="M12 2 L12 6" />
          <path d="M12 7 C16 7 19 10 19 14 C19 18 16 21 12 21 C8 21 5 18 5 14 C5 10 8 7 12 7 Z" />
          <path d="M12 11 L12 17 M9 14 L15 14" />
        </svg>
      )}
    </div>
  );
}
