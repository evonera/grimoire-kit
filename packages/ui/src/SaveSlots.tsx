/**
 * SaveSlots: 3 slot cards backed by the engine's localStorage adapter. Each
 * card shows the scene name, when it was saved and a small thumbnail of the
 * scene backdrop (the same image the scene layer uses, as a CSS background).
 * Saving or loading shows a short confirmation (announced through an
 * aria-live region). Loading hands the snapshot to `onLoad`.
 * `story` and `assetBase` are optional; without them cards have no
 * scene name or thumbnail.
 */
import { cssUrl } from "./cssUrl.ts";
import { useEffect, useState } from "react";
import type { Engine, Snapshot, Story } from "@grimoire/engine";
import { createLocalStorageAdapter } from "@grimoire/engine";
import { deriveView } from "./deriveView.ts";
import { Icon } from "./icons.tsx";
import { SLOT_COUNT, lastKey, savedAgo, slotKey, slotLabel, slotTimeKey, slotTitle } from "./saves.ts";
import type { SlotFlash } from "./saves.ts";

const adapter = createLocalStorageAdapter();
const FLASH_MS = 2000;

interface SaveSlotsProps {
  engine: Engine;
  storyId: string;
  onLoad: (snap: Snapshot) => void;
  story?: Story;
  assetBase?: string;
}

function readTime(storyId: string, slot: number): number | undefined {
  try {
    const raw = window.localStorage.getItem(slotTimeKey(storyId, slot));
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n : undefined;
  } catch {
    return undefined;
  }
}

export function SaveSlots({ engine, storyId, onLoad, story, assetBase = "" }: SaveSlotsProps) {
  const [flash, setFlash] = useState<(SlotFlash & { slot: number }) | null>(null);
  const [, bump] = useState(0);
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
    try {
      window.localStorage.setItem(slotTimeKey(storyId, slot), String(Date.now()));
    } catch {
      /* the card then shows "Time unknown" */
    }
    setFlash({ slot, kind: "saved", at: new Date() });
    bump((n) => n + 1);
  }

  function load(slot: number) {
    const snap = adapter.load(key(slot));
    if (!snap) return;
    setFlash({ slot, kind: "loaded", at: new Date() });
    onLoad(snap);
  }

  const now = Date.now();
  return (
    <div aria-label="Save slots" className="gk-slots">
      {Array.from({ length: SLOT_COUNT }, (_, i) => i + 1).map((slot) => {
        const snap = adapter.load(key(slot));
        const view = snap && story ? deriveView(story, snap) : null;
        const sceneKey = view?.scene?.image;
        const img = sceneKey ? story?.assets?.images?.[sceneKey] : undefined;
        const f = flash?.slot === slot ? flash : null;
        return (
          <div key={slot} className="gk-slot" data-empty={snap ? undefined : "true"}>
            <div
              className="gk-slot__thumb"
              aria-hidden
              style={img ? { backgroundImage: cssUrl(`${assetBase}${img}`) } : undefined}
            >
              {!snap && <span className="gk-slot__num">{slot}</span>}
            </div>
            <div className="gk-slot__info">
              <div className="gk-slot__title">{snap ? slotTitle(sceneKey, snap.nodeId) : `Slot ${slot}`}</div>
              <div className="gk-slot__meta">{snap ? savedAgo(readTime(storyId, slot), now) : "Empty"}</div>
              <span className="gk-slots__status" aria-live="polite" data-flash={f?.kind}>
                {f ? slotLabel(true, f) : ""}
              </span>
            </div>
            <div className="gk-slot__actions">
              <button type="button" className="gk-btn" onClick={() => save(slot)} aria-label={`Save to slot ${slot}`}>
                <Icon name="save" size={16} />
                <span>Save</span>
              </button>
              <button
                type="button"
                className="gk-btn"
                disabled={snap === null}
                onClick={() => load(slot)}
                aria-label={`Load from slot ${slot}`}
              >
                <Icon name="load" size={16} />
                <span>Load</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
