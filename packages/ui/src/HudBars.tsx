import { isHexColour } from "@grimoire/engine";
import type { HudBar, VarMap } from "@grimoire/engine";

/** Fill of a bar as 0..1. A missing, non-number or NaN value draws an empty bar. */
export function barFill(value: unknown, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || !(max > 0)) return 0;
  return Math.min(1, Math.max(0, value / max));
}

/** The generic HUD: one labelled bar per `meta.hud` entry. Used only when the app passes no renderHud. */
export function HudBars({ bars, vars }: { bars: HudBar[]; vars: VarMap }) {
  return (
    <div className="gk-bars">
      {bars.map((b, i) => {
        const v = vars[b.var];
        const fill = barFill(v, b.max);
        const shown = typeof v === "number" ? Math.round(v * 100) / 100 : 0;
        return (
          <div key={`${b.var}:${i}`} className="gk-bar" role="meter" aria-label={b.label} aria-valuemin={0} aria-valuemax={b.max} aria-valuenow={Math.max(0, Math.min(shown, b.max))} aria-valuetext={`${shown} of ${b.max}`}>
            <span className="gk-bar__label">{b.label}</span>
            <span className="gk-bar__track" aria-hidden>
              <span className="gk-bar__fill" style={{ width: `${fill * 100}%`, ...(isHexColour(b.color) ? { background: b.color } : {}) }} />
            </span>
            <span className="gk-bar__num" aria-hidden>{shown}/{b.max}</span>
          </div>
        );
      })}
    </div>
  );
}
