/**
 * SaveSlots: 3 save slots backed by the engine's localStorage adapter.
 * Calls engine.save() / engine.load() directly; adapter persists the data.
 */
import type { Engine } from "@grimoire/engine";
import { createLocalStorageAdapter } from "@grimoire/engine";

const adapter = createLocalStorageAdapter();
const SAVE_KEY_PREFIX = "grimoire-slot";
const SLOT_COUNT = 3;

interface SaveSlotsProps {
  engine: Engine;
  storyId: string;
  onLoad: () => void;
}

export function SaveSlots({ engine, storyId, onLoad }: SaveSlotsProps) {
  function key(slot: number) {
    return `${storyId}:${SAVE_KEY_PREFIX}:${slot}`;
  }

  function save(slot: number) {
    adapter.save(key(slot), engine.save());
  }

  function load(slot: number) {
    const snap = adapter.load(key(slot));
    if (!snap) return;
    engine.load(snap);
    onLoad();
  }

  function hasSave(slot: number) {
    return adapter.load(key(slot)) !== null;
  }

  return (
    <div
      aria-label="Save slots"
      className="flex flex-wrap gap-2"
    >
      {Array.from({ length: SLOT_COUNT }, (_, i) => i + 1).map((slot) => (
        <div key={slot} className="flex gap-1">
          <button
            type="button"
            onClick={() => save(slot)}
            className="rounded-md border px-2 py-1 text-xs"
            style={{
              background: "var(--gk-choice-bg)",
              color: "var(--gk-choice-text)",
              borderColor: "var(--gk-accent)",
            }}
            aria-label={`Save to slot ${slot}`}
          >
            Save {slot}
          </button>
          <button
            type="button"
            disabled={!hasSave(slot)}
            onClick={() => load(slot)}
            className="rounded-md border px-2 py-1 text-xs disabled:opacity-40"
            style={{
              background: "var(--gk-choice-bg)",
              color: "var(--gk-choice-text)",
              borderColor: "var(--gk-accent)",
            }}
            aria-label={`Load from slot ${slot}`}
          >
            Load {slot}
          </button>
        </div>
      ))}
    </div>
  );
}
