/** Pure display values for the Hollow's sanity HUD. No React, so it is easy to test. */
export const MAX_SANITY = 10;

export interface HudModel {
  sanity: number;
  maxSanity: number;
  /** 0 (out) to 1 (steady): drives flame size and brightness. */
  glow: number;
  /** Thin crackle lines appear under 4. */
  cracked: boolean;
  /** Dialogue jitter and chromatic edge start at 3 or less. */
  low: boolean;
  hasKey: boolean;
  hasLocket: boolean;
  /** Screen-reader text for the flame. */
  label: string;
}

/** A missing, non-numeric or non-finite value counts as 0; fractions round down. */
const whole = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : 0);

export function hudModel(vars: Readonly<Record<string, unknown>> | null | undefined): HudModel {
  const v = vars ?? {};
  const sanity = Math.min(MAX_SANITY, Math.max(0, whole(v.sanity)));
  return {
    sanity,
    maxSanity: MAX_SANITY,
    glow: sanity / MAX_SANITY,
    cracked: sanity < 4,
    low: sanity <= 3,
    hasKey: v.has_key === true,
    hasLocket: v.has_locket === true,
    label: `Sanity ${sanity} of ${MAX_SANITY}`,
  };
}
