/**
 * SaveSlots: 3 save slots backed by the engine's localStorage adapter.
 * Saving or loading shows a short confirmation under the slot (announced
 * through an aria-live region). Loading hands the snapshot to `onLoad`.
 */
import { useEffect, useState } from "react";
import type { Engine, Snapshot } from "@grimoire/engine";
import { createLocalStorageAdapter } from "@grimoire/engine";
import { SLOT_COUNT, lastKey, slotKey, slotLabel } from "./saves.ts";
import type { SlotFlash } from "./saves.ts";

const adapter = createLocalStorageAdapter();
const FLASH_MS = 2000;

interface SaveSlotsProps {
  engine: Engine;
  storyId: string;
  onLoad: (snap: Snapshot) => void;
}

export function SaveSlots({ engine, storyId, onLoad }: SaveSlotsProps) {
  const [flash, setFlash] = useState<(SlotFlash & { slot: number }) | null>(null);
  const key = (slot: number) => slotKey(storyId, slot);

  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), FLASH_MS);
    return () => window.clearTimeout(t);
  }, [flash]);

  function save(slot: number) {
    const snap = engine.save();
    adapter.save(key(slot), snap);
    adapter.save(lastKey(storyId), snap);
    setFlash({ slot, kind: "saved", at: new Date() });
  }

  function load(slot: number) {
    const snap = adapter.load(key(slot));
    if (!snap) return;
    setFlash({ slot, kind: "loaded", at: new Date() });
    onLoad(snap);
  }

  return (
    <div aria-label="Save slots" className="gk-panel gk-slots">
      {Array.from({ length: SLOT_COUNT }, (_, i) => i + 1).map((slot) => (
        <div key={slot} className="gk-slots__slot">
          <div className="gk-slots__buttons">
            <button type="button" className="gk-btn" onClick={() => save(slot)} aria-label={`Save to slot ${slot}`}>
              Save {slot}
            </button>
            <button
              type="button"
              className="gk-btn"
              disabled={adapter.load(key(slot)) === null}
              onClick={() => load(slot)}
              aria-label={`Load from slot ${slot}`}
            >
              Load {slot}
            </button>
          </div>
          <span className="gk-slots__status" aria-live="polite" data-flash={flash?.slot === slot ? flash.kind : undefined}>
            {slotLabel(adapter.load(key(slot)) !== null, flash?.slot === slot ? flash : null)}
          </span>
        </div>
      ))}
    </div>
  );
}
