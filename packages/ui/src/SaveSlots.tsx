/**
 * SaveSlots: 3 save slots backed by the engine's localStorage adapter.
 * Loading hands the snapshot to `onLoad`, which restores the engine and
 * redisplays the saved line.
 */
import { useState } from "react";
import type { Engine, Snapshot } from "@grimoire/engine";
import { createLocalStorageAdapter } from "@grimoire/engine";

const adapter = createLocalStorageAdapter();
const SAVE_KEY_PREFIX = "grimoire-slot";
const SLOT_COUNT = 3;

interface SaveSlotsProps {
  engine: Engine;
  storyId: string;
  onLoad: (snap: Snapshot) => void;
}

export function SaveSlots({ engine, storyId, onLoad }: SaveSlotsProps) {
  const [, bump] = useState(0);
  const key = (slot: number) => `${storyId}:${SAVE_KEY_PREFIX}:${slot}`;

  function save(slot: number) {
    adapter.save(key(slot), engine.save());
    bump((n) => n + 1);
  }

  function load(slot: number) {
    const snap = adapter.load(key(slot));
    if (snap) onLoad(snap);
  }

  return (
    <div aria-label="Save slots" className="gk-panel gk-slots">
      {Array.from({ length: SLOT_COUNT }, (_, i) => i + 1).map((slot) => (
        <div key={slot} className="gk-slots__slot">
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
      ))}
    </div>
  );
}
