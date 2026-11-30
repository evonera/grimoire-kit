import type { Story } from "@grimoire/engine";

/**
 * Messages between the editor and its preview iframe. The iframe is sandboxed
 * (opaque origin), so it only ever receives the story and can only say "ready".
 */
export interface ToPreview {
  type: "studio:state";
  story: Story;
  /** Bump to restart the player. */
  playKey: number;
}

export type FromPreview = { type: "studio:ready" };

export const isFromPreview = (d: unknown): d is FromPreview =>
  typeof d === "object" && d !== null && (d as { type?: unknown }).type === "studio:ready";

export const isToPreview = (d: unknown): d is ToPreview => {
  if (typeof d !== "object" || d === null) return false;
  const m = d as { type?: unknown; story?: unknown; playKey?: unknown };
  return m.type === "studio:state" && typeof m.story === "object" && m.story !== null && typeof m.playKey === "number";
};
