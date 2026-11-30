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
