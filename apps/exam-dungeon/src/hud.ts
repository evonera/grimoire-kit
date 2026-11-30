/** Pure display numbers for the dungeon HUD. No React, so it is easy to test. */
export const MAX_TORCH = 5;

export interface HudModel {
  torch: number;
  maxTorch: number;
  score: number;
  keys: number;
  /** Screen-reader text for the torch meter. */
  label: string;
}

/** A missing, non-numeric or non-finite value counts as 0; fractions round down. */
const whole = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : 0);

export function hudModel(vars: Readonly<Record<string, unknown>> | null | undefined): HudModel {
  const v = vars ?? {};
  const torch = Math.min(MAX_TORCH, Math.max(0, whole(v.torch)));
  return {
    torch,
    maxTorch: MAX_TORCH,
    score: Math.max(0, whole(v.score)),
    keys: Math.max(0, whole(v.keys)),
    label: `Torch ${torch} of ${MAX_TORCH}`,
  };
}
