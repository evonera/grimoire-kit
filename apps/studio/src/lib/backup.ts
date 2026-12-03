/** Back up and restore every Studio project as one file. Pure parts are tested; the browser parts are at the bottom. */
import { deleteProject, listProjects, newProjectId, putProject } from "./db.ts";
import type { Project } from "./db.ts";
import type { AssetMeta } from "./addAsset.ts";
import { checkStored } from "./io.ts";

export const BACKUP_FORMAT = "grimoire-studio-backup";
export const BACKUP_VERSION = 1;
/** Warn when the file passes this size. */
export const BACKUP_WARN = 50 * 1024 * 1024;
/** Refuse a restore file past this size: the file is read into memory whole. */
export const BACKUP_MAX = 400 * 1024 * 1024;

/** Copy only the known fields, so nothing else (a key, a stray field) can ever reach the file. */
const pick = (p: Project): Project => ({
  id: p.id,
  story: p.story,
  updatedAt: p.updatedAt,
  ...(p.assetMeta ? { assetMeta: p.assetMeta } : {}),
  ...(p.aiDrafted ? { aiDrafted: p.aiDrafted } : {}),
});

/**
 * The backup as Blob parts: a header, then one JSON string per project.
 * No single string holds everything. shortcut: restore still reads the whole file as one string; upgrade to a streaming parser if backups pass ~400 MB.
 */
export function backupBlob(projects: Project[], now: number = Date.now()): Blob {
  const head = `{"format":"${BACKUP_FORMAT}","version":${BACKUP_VERSION},"createdAt":${now},"projects":[`;
  const parts: string[] = [head];
  projects.forEach((p, i) => parts.push((i ? ",\n" : "\n") + JSON.stringify(pick(p))));
  parts.push("\n]}\n");
  return new Blob(parts, { type: "application/json" });
}

export type RestorePlan =
  | { ok: true; projects: Project[]; renamed: number; skipped: number }
  | { ok: false; message: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Check a backup file and decide what to store. Every project goes through
 * checkStored (the same rules as an import, including asset URLs). One bad
 * project refuses the whole file, so a half-restored set never happens.
 * A project whose id is already used (here or in the file) is kept under a new id,
 * or, with `skipExisting`, a project whose id is already stored here is left out.
 */
export function planRestore(text: string, existingIds: Iterable<string>, newId: () => string, origin?: string, skipExisting = false): RestorePlan {
  if (text.length > BACKUP_MAX) return { ok: false, message: `This file is ${(text.length / 1024 / 1024).toFixed(0)} MB. The Studio restores backups up to ${BACKUP_MAX / 1024 / 1024} MB.` };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, message: "This file is not valid JSON. Pick a backup made by the Studio." };
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) return { ok: false, message: "This is not a Studio backup file." };
  if (raw.version !== BACKUP_VERSION) return { ok: false, message: `This backup is version ${String(raw.version)}. This Studio reads version ${BACKUP_VERSION}.` };
  if (!Array.isArray(raw.projects)) return { ok: false, message: "This backup has no list of projects." };

  const here = new Set(existingIds);
  const taken = new Set(here);
  const out: Project[] = [];
  let renamed = 0;
  let skipped = 0;
  for (const [i, item] of raw.projects.entries()) {
    const label = `Project ${i + 1}`;
    if (!isObj(item) || typeof item.id !== "string" || item.id === "" || item.id.length > 100 || typeof item.updatedAt !== "number" || !Number.isFinite(item.updatedAt)) {
      return { ok: false, message: `${label} in this backup is malformed. Nothing was restored.` };
    }
    if (item.assetMeta !== undefined && (!isObj(item.assetMeta) || !Object.values(item.assetMeta).every(isObj))) return { ok: false, message: `${label} has bad asset notes. Nothing was restored.` };
    if (item.aiDrafted !== undefined && typeof item.aiDrafted !== "string") return { ok: false, message: `${label} is malformed. Nothing was restored.` };
    const c = checkStored(item.story, origin);
    if (!c.ok) return { ok: false, message: `${label} was refused: ${c.message} Nothing was restored.` };
    let id = item.id;
    if (skipExisting && here.has(id)) {
      skipped++;
      continue;
    }
    if (taken.has(id)) {
      id = newId();
      renamed++;
    }
    taken.add(id);
    out.push({
      id,
      story: item.story as Project["story"],
      updatedAt: item.updatedAt,
      ...(item.assetMeta ? { assetMeta: item.assetMeta as Record<string, AssetMeta> } : {}),
      ...(item.aiDrafted ? { aiDrafted: item.aiDrafted } : {}),
    });
  }
  return { ok: true, projects: out, renamed, skipped };
}

// ── Browser parts ──

/** Ask the browser to keep this site's storage. Chrome decides silently, Firefox may prompt, Safari may not support it. */
export async function requestPersist(): Promise<"granted" | "denied" | "unsupported"> {
  try {
    if (!navigator.storage?.persist) return "unsupported";
    return (await navigator.storage.persist()) ? "granted" : "denied";
  } catch {
    return "unsupported";
  }
}

/** Read every project (listProjects applies the unload stashes first), then offer one file. Returns the size in bytes. */
export async function downloadBackup(): Promise<{ count: number; bytes: number }> {
  const list = await listProjects();
  const blob = backupBlob(list);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `grimoire-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); // Safari ignores a click on a detached anchor
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { count: list.length, bytes: blob.size };
}

/**
 * Write every project, or none. Ids are new or unused, so on a failure the ones already written are deleted again.
 * shortcut: rollback is a second pass, not one IndexedDB transaction; upgrade if deletes can fail too (the message then says how many stayed).
 */
export async function writeAll(
  projects: Project[],
  put: (p: Project) => Promise<unknown>,
  del: (id: string) => Promise<unknown>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const done: string[] = [];
  try {
    for (const p of projects) {
      await put(p);
      done.push(p.id);
    }
    return { ok: true };
  } catch {
    let left = 0;
    for (const id of done) {
      try {
        await del(id);
      } catch {
        left++;
      }
    }
    return { ok: false, message: left ? `Could not restore (the browser may be out of space). ${left} of ${projects.length} projects were saved before it stopped.` : "Could not restore (the browser may be out of space). Nothing was restored." };
  }
}

/** Restore a backup file. Never overwrites: every project is added, with a new id on a clash (or left out when `skipExisting`). */
export async function restoreBackup(file: File, skipExisting = false): Promise<{ ok: true; added: number; renamed: number; skipped: number } | { ok: false; message: string }> {
  if (file.size > BACKUP_MAX) return { ok: false, message: `This file is ${(file.size / 1024 / 1024).toFixed(0)} MB. The Studio restores backups up to ${BACKUP_MAX / 1024 / 1024} MB.` };
  const text = await file.text();
  const existing = await listProjects();
  const plan = planRestore(text, existing.map((p) => p.id), newProjectId, globalThis.location?.origin, skipExisting);
  if (!plan.ok) return plan;
  const stored = await writeAll(plan.projects, putProject, deleteProject);
  if (!stored.ok) return stored;
  return { ok: true, added: plan.projects.length, renamed: plan.renamed, skipped: plan.skipped };
}

export const sizeLabel = (bytes: number): string => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
