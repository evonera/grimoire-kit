/** Local-first storage: one IndexedDB object store of whole projects. */
import type { Story } from "@grimoire/engine";
import type { AssetMeta } from "./addAsset.ts";

export interface Project {
  id: string;
  story: Story;
  updatedAt: number;
  /** Where each asset came from, keyed `group:key`. Not part of story.json. */
  assetMeta?: Record<string, AssetMeta>;
}

const DB_NAME = "grimoire-studio";
const STORE = "projects";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = f(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export const listProjects = async (): Promise<Project[]> =>
  (await run<Project[]>("readonly", (s) => s.getAll())).sort((a, b) => b.updatedAt - a.updatedAt);
export const getProject = (id: string): Promise<Project | undefined> => run<Project | undefined>("readonly", (s) => s.get(id));
export const putProject = (p: Project): Promise<IDBValidKey> => run("readwrite", (s) => s.put(p));
export const deleteProject = (id: string): Promise<undefined> => run<undefined>("readwrite", (s) => s.delete(id));

export const newProjectId = (): string => crypto.randomUUID();
