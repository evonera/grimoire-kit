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

/** "studio:escape": Escape was pressed inside the frame, which the parent page cannot see. */
export type FromPreview = { type: "studio:ready" } | { type: "studio:escape" };

export const isFromPreview = (d: unknown): d is FromPreview => {
  const t = typeof d === "object" && d !== null ? (d as { type?: unknown }).type : undefined;
  return t === "studio:ready" || t === "studio:escape";
};

/** True when `e` is a genuine "Escape" from `frame`: right window, opaque origin, right shape. */
export const isEscapeFrom = (e: { source: unknown; origin: string; data: unknown }, frame: unknown): boolean =>
  e.source === frame && e.origin === "null" && isFromPreview(e.data) && e.data.type === "studio:escape";

export const isToPreview = (d: unknown): d is ToPreview => {
  if (typeof d !== "object" || d === null) return false;
  const m = d as { type?: unknown; story?: unknown; playKey?: unknown };
  return m.type === "studio:state" && typeof m.story === "object" && m.story !== null && typeof m.playKey === "number";
};
