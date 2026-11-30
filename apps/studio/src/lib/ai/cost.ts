import { FAL, GEMINI, SIZES } from "./models.ts";
import type { ImageKind, Provider } from "./types.ts";

/** Rough USD estimate for one image. */
export function imageCost(provider: Provider, kind: ImageKind, removeBackground = false): number {
  if (provider === "gemini") return GEMINI.imagePrice;
  const s = SIZES.fal[kind];
  const mp = (s.width * s.height) / 1_000_000;
  return mp * FAL.pricePerMegapixel + (removeBackground ? FAL.bgPrice : 0);
}

/** Token budget we assume for one story request (prompt plus schema in, story out). */
export const STORY_TOKENS = { draft: { in: 4_000, out: 8_000 }, improve: { in: 3_000, out: 1_500 } } as const;

/** Rough USD estimate for one Gemini text request. */
export function textCost(purpose: keyof typeof STORY_TOKENS): number {
  const t = STORY_TOKENS[purpose];
  return (t.in * GEMINI.textInPrice + t.out * GEMINI.textOutPrice) / 1_000_000;
}

/** "$0.034" for small sums, "$1.20" for larger ones. */
export function formatUsd(n: number): string {
  if (n === 0) return "$0";
  if (n < 0.01) return `under $0.01`;
  return n < 1 ? `$${n.toFixed(3)}` : `$${n.toFixed(2)}`;
}
