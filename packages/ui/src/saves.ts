/**
 * Save-slot helpers shared by SaveSlots and the title screen.
 * Pure parts (pickContinue, shouldShowContinue) are unit-tested.
 */
import type { Snapshot } from "@grimoire/engine";

export const SAVE_KEY_PREFIX = "grimoire-slot";
export const SLOT_COUNT = 3;

export const storyIdOf = (title: string): string => title.toLowerCase().replace(/\s+/g, "-");
export const slotKey = (storyId: string, slot: number): string => `${storyId}:${SAVE_KEY_PREFIX}:${slot}`;
/** Copy of whichever slot was written last. */
export const lastKey = (storyId: string): string => `${storyId}:${SAVE_KEY_PREFIX}:last`;

/**
 * Which save Continue should load: the last-written one if present, else the
 * slot with the longest history (snapshots carry no timestamp).
 */
export function pickContinue(last: Snapshot | null, slots: ReadonlyArray<Snapshot | null>): Snapshot | null {
  if (last) return last;
  let best: Snapshot | null = null;
  for (const s of slots) {
    if (s && (best === null || s.history.length > best.history.length)) best = s;
  }
  return best;
}

export const shouldShowContinue = (last: Snapshot | null, slots: ReadonlyArray<Snapshot | null>): boolean =>
  pickContinue(last, slots) !== null;

export interface SlotFlash {
  kind: "saved" | "loaded";
  at: Date;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const clock = (d: Date): string => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

/** Text under a save slot: a fresh confirmation, else whether the slot holds a save. */
export function slotLabel(hasSave: boolean, flash: SlotFlash | null): string {
  if (flash) return `${flash.kind === "saved" ? "Saved" : "Loaded"} ${clock(flash.at)}`;
  return hasSave ? "Used" : "Empty";
}

/** Choices show once the line is fully revealed (no line: nothing to wait for). */
export const choicesReady = <L,>(line: L | null, revealed: L | null, instant: boolean): boolean =>
  line === null || instant || revealed === line;

/** "porch_night" -> "Porch night": a readable name from a scene image key or node id. */
export function humanize(key: string): string {
  const t = key.replace(/^bg_/, "").replace(/[_-]+/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
}

/** Slot title: the scene's name, else the node's, else a plain fallback. */
export const slotTitle = (sceneKey: string | undefined, nodeId: string | undefined): string =>
  humanize(sceneKey ?? "") || humanize(nodeId ?? "") || "Saved game";

/** When a slot was saved, in words ("Just now", "5 min ago", "2 h ago", else the date). */
export function savedAgo(savedAt: number | undefined, now: number): string {
  if (savedAt === undefined || !Number.isFinite(savedAt)) return "Time unknown";
  const min = Math.floor((now - savedAt) / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  const d = new Date(savedAt);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Storage key for a slot's save time (the snapshot itself carries no timestamp). */
export const slotTimeKey = (storyId: string, slot: number): string => `${slotKey(storyId, slot)}:at`;
