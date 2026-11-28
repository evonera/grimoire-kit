/**
 * Save adapters. The engine core itself is pure: `engine.save()` returns a
 * serialisable Snapshot. Persisting it is the app's choice, through one of
 * these adapters (localStorage by default in the browser).
 */
import type { Snapshot, SaveAdapter } from "./types.ts";

const PREFIX = "grimoire-engine:save";

/**
 * localStorage-backed adapter (browser). Storage errors (quota, privacy
 * mode) are swallowed: writes fail silently, reads return null.
 */
export function createLocalStorageAdapter(): SaveAdapter {
  return {
    save(key: string, snapshot: Snapshot): void {
      try {
        const store = getStore();
        if (!store) return;
        store.setItem(`${PREFIX}:${key}`, JSON.stringify(snapshot));
      } catch {
        // Quota exceeded, disabled storage, etc. — ignore.
      }
    },
    load(key: string): Snapshot | null {
      try {
        const store = getStore();
        if (!store) return null;
        const raw = store.getItem(`${PREFIX}:${key}`);
        if (!raw) return null;
        return JSON.parse(raw) as Snapshot;
      } catch {
        return null;
      }
    },
  };
}

/** In-memory adapter (tests, Node, SSR). */
export function createMemoryAdapter(): SaveAdapter {
  const map = new Map<string, Snapshot>();
  return {
    save(key, snapshot) {
      map.set(`${PREFIX}:${key}`, JSON.parse(JSON.stringify(snapshot)));
    },
    load(key) {
      const v = map.get(`${PREFIX}:${key}`);
      return v ? (JSON.parse(JSON.stringify(v)) as Snapshot) : null;
    },
  };
}

function getStore(): Storage | null {
  try {
    const g = globalThis as { localStorage?: Storage };
    return g.localStorage ?? null;
  } catch {
    return null;
  }
}
