import type { Story } from "@grimoire/engine";

/** Messages between the editor and its preview iframe (same origin only). */
export interface ToPreview {
  type: "studio:state";
  story: Story;
  /** Bump to restart the player. */
  playKey: number;
  selected?: string;
}

export type FromPreview = { type: "studio:ready" } | { type: "studio:select"; id: string };

export const isFromPreview = (d: unknown): d is FromPreview => {
  if (typeof d !== "object" || d === null) return false;
  const t = (d as { type?: unknown }).type;
  return t === "studio:ready" || (t === "studio:select" && typeof (d as { id?: unknown }).id === "string");
};

export const isToPreview = (d: unknown): d is ToPreview =>
  typeof d === "object" && d !== null && (d as { type?: unknown }).type === "studio:state" && typeof (d as { story?: unknown }).story === "object";
