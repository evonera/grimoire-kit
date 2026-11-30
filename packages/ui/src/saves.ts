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
