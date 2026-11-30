/**
 * Pure helpers for the player's settings and Auto mode. Persistence itself
 * is `usePersisted` (keys live under the `gk:` prefix); these are the maths.
 */

export const DEFAULT_AUTO_SPEED = 5;
export const AUTO_SPEED_MIN = 1;
export const AUTO_SPEED_MAX = 10;

/** Text-size steps: a multiplier on the base font size. */
export const TEXT_SCALES = [1, 1.15, 1.3] as const;
export const TEXT_SIZE_LABELS = ["Small", "Medium", "Large"] as const;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * How long Auto waits after a line is fully shown: a base pause plus time
 * to read the characters, scaled by the speed setting (1 slow ... 10 fast).
 */
export function autoAdvanceDelay(textLength: number, speed: number): number {
  const s = clamp(Math.round(speed), AUTO_SPEED_MIN, AUTO_SPEED_MAX);
  const reading = 900 + Math.max(0, textLength) * 45;
  const factor = 1.5 - s * 0.1; // speed 5 -> 1.0, speed 10 -> 0.5, speed 1 -> 1.4
  return Math.max(600, Math.round(reading * factor));
}

/** Multiplier for a stored text-size step; anything out of range falls back to 1. */
export const textScale = (step: number): number => TEXT_SCALES[clamp(Math.round(step), 0, TEXT_SCALES.length - 1)] ?? 1;

/** Slider value 0..100 to a volume 0..1; out-of-range or non-numbers become 0..1 bounds. */
export const volumeOf = (percent: number): number => (Number.isFinite(percent) ? clamp(percent, 0, 100) / 100 : 1);
