/** Local-first storage: one IndexedDB object store of whole projects. */
import type { Story } from "@grimoire/engine";
import type { AssetMeta } from "./addAsset.ts";

export interface Project {
  id: string;
  story: Story;
  updatedAt: number;
  /** Where each asset came from, keyed `group:key`. Not part of story.json. */
  assetMeta?: Record<string, AssetMeta>;
  /** Set when the story was drafted with AI, e.g. "Drafted with AI (gemini-3.8-flash)". */
  aiDrafted?: string;
}

const DB_NAME = "grimoire-studio";
const STORE = "projects";

// One connection kept open for the page's life. With it already open, a write
// started in `pagehide` begins its transaction synchronously, so it can commit
// before the tab goes away (an open() at that moment would never finish).
let conn: IDBDatabase | null = null;
let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (conn) return Promise.resolve(conn);
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => {
      conn = req.result;
      conn.onclose = () => (conn = null);
      resolve(conn);
    };
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
  });
  return opening;
}

function inTx<T>(db: IDBDatabase, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = f(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  // Start the transaction now when the connection is ready; only wait when it is not.
  return conn ? inTx(conn, mode, f) : open().then((db) => inTx(db, mode, f));
}

export const listProjects = async (): Promise<Project[]> => {
  await applyStashes();
  return (await run<Project[]>("readonly", (s) => s.getAll())).sort((a, b) => b.updatedAt - a.updatedAt);
};
export const getProject = (id: string): Promise<Project | undefined> => run<Project | undefined>("readonly", (s) => s.get(id));
export const putProject = (p: Project): Promise<IDBValidKey> => run("readwrite", (s) => s.put(p));
/** `stored` is the newer copy, or undefined when another tab deleted the project. */
export type SaveResult = { ok: true } | { ok: false; stored: Project | undefined };

/** Is the stored copy newer than the one this tab last read or wrote? Then another tab changed it. */
export const changedElsewhere = (stored: Project | undefined, baseAt: number): stored is Project => !!stored && stored.updatedAt > baseAt;

/**
 * Save only when no other tab has saved since `baseAt`. The check and the write share one
 * transaction, so two tabs cannot both pass it. Otherwise nothing is written and the newer copy is returned
 * (or undefined when the project was deleted in another tab).
 */
export function putProjectIfUnchanged(p: Project, baseAt: number): Promise<SaveResult> {
  const go = (db: IDBDatabase) =>
    new Promise<SaveResult>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      let result: SaveResult = { ok: true };
      store.get(p.id).onsuccess = (e) => {
        const cur = (e.target as IDBRequest<Project | undefined>).result;
        // baseAt Infinity means "keep mine": write whatever is there, or bring a deleted project back.
        if (baseAt !== Infinity && (!cur || changedElsewhere(cur, baseAt))) result = { ok: false, stored: cur };
        else store.put(p);
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  // Like `run`: start the transaction now when the connection is ready (a write in `pagehide` needs that).
  return conn ? go(conn) : open().then(go);
}
export const deleteProject = (id: string): Promise<undefined> => run<undefined>("readwrite", (s) => s.delete(id));

export const newProjectId = (): string => crypto.randomUUID();

// ── Unload stash ──
// Chrome may abort an IndexedDB write started while the page unloads (seen on
// reload). localStorage writes are synchronous, so the last edit is also put
// there on pagehide and moved into IndexedDB on the next load.
// shortcut: localStorage holds about 5 MB, so a very large project may not fit; the IndexedDB write is still tried.
const STASH = "grimoire-studio:unsaved:";

export function stashProject(p: Project, baseAt: number): void {
  try {
    localStorage.setItem(STASH + p.id, JSON.stringify({ ...p, baseAt }));
  } catch {
    /* full or blocked: the IndexedDB write is the fallback */
  }
}

async function applyStashes(): Promise<void> {
  let keys: string[];
  try {
    keys = Object.keys(localStorage).filter((k) => k.startsWith(STASH));
  } catch {
    return;
  }
  for (const k of keys) {
    try {
      const p = JSON.parse(localStorage.getItem(k) ?? "null") as (Project & { baseAt?: number }) | null;
      if (p && typeof p.id === "string" && typeof p.updatedAt === "number") {
        const stored = await getProject(p.id);
        // Only replace a project that still exists, and only with something newer that no other tab has saved over since.
        // shortcut: a stash from a stale tab is dropped, so its last half second of typing is lost; upgrade to a merge if that matters.
        if (stored && stored.updatedAt < p.updatedAt && !changedElsewhere(stored, p.baseAt ?? stored.updatedAt)) {
          const { baseAt: _b, ...clean } = p;
          await putProject(clean);
        }
      }
    } catch {
      /* unreadable stash: drop it */
    }
    localStorage.removeItem(k);
  }
}
