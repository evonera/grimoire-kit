import { FAL, GEMINI, SIZES, audioModel } from "./models.ts";
import type { ImageKind, Provider } from "./types.ts";

/** Rough USD estimate for one image. */
export function imageCost(provider: Provider, kind: ImageKind, removeBackground = false): number {
  if (provider === "gemini") return GEMINI.imagePrice;
  const s = SIZES.fal[kind];
  const mp = (s.width * s.height) / 1_000_000;
  return mp * FAL.pricePerMegapixel + (removeBackground ? FAL.bgPrice : 0);
}

/** Rough USD estimate for one clip of `seconds`, on the unit fal bills that model by. Unknown model: 0. */
export function audioCost(modelId: string, seconds: number): number {
  const m = audioModel(modelId);
  if (!m) return 0;
  return m.per === "second" ? m.usd * seconds : m.per === "minute" ? m.usd * Math.max(1, Math.ceil(seconds / 60)) : m.usd;
}

/** Token budget we assume for one story request (prompt plus schema in, story out). */
export const STORY_TOKENS = { draft: { in: 4_000, out: 8_000 }, improve: { in: 3_000, out: 1_500 } } as const;

/** Rough USD estimate for one Gemini text request. */
export function textCost(purpose: keyof typeof STORY_TOKENS): number {
  const t = STORY_TOKENS[purpose];
  return (t.in * GEMINI.textInPrice + t.out * GEMINI.textOutPrice) / 1_000_000;
}

/** "$0.034" for small sums, "$1.20" for larger ones, "under $0.01" for tiny ones. */
export function formatUsd(n: number): string {
  if (n === 0) return "$0";
  if (n < 0.01) return `under $0.01`;
  return n < 1 ? "$" + n.toFixed(3) : "$" + n.toFixed(2);
}

/** An estimate as a phrase: "about $0.034", "under $0.01", or "$0 (fake)" when the fake provider is on. */
export function estimate(n: number, fake = false): string {
  if (fake) return "$0 (fake)";
  const s = formatUsd(n);
  return s.startsWith("under") || s === "$0" ? s : `about ${s}`;
}
