import { describe, expect, it } from "vitest";
import { starterStory } from "../../../tools/create-app.mjs";
import type { Story } from "@grimoire/engine";
import type { Project } from "../src/lib/db.ts";
import { BACKUP_FORMAT, backupBlob, backupOversize, planRestore, writeAll } from "../src/lib/backup.ts";

const ORIGIN = "http://localhost:4173";
const PNG = "data:image/png;base64,iVBORw0KGgo=";
const story = (title: string): Story => {
  const s = JSON.parse(starterStory(title)) as Story;
  s.assets = { images: { bg: PNG } };
  return s;
};
const proj = (id: string, title: string, extra: Partial<Project> = {}): Project => ({ id, story: story(title), updatedAt: 1000, assetMeta: { "images:bg": { source: "upload" } }, aiDrafted: "Drafted with AI (x)", ...extra });
let n = 0;
const newId = () => `new-${++n}`;
const text = (ps: Project[]) => backupBlob(ps, 5).text();

describe("backup and restore", () => {
  it("round trip: 2 projects come back identical", async () => {
    const ps = [proj("a", "One"), proj("b", "Two", { aiDrafted: undefined })];
    const r = planRestore(await text(ps), [], newId, ORIGIN);
    expect(r).toEqual({ ok: true, projects: ps, renamed: 0, skipped: 0 });
  });

  it("restoring the same file twice makes copies, never overwrites", async () => {
    const t = await text([proj("a", "One"), proj("b", "Two")]);
    const first = planRestore(t, [], newId, ORIGIN);
    if (!first.ok) throw new Error("first");
    const second = planRestore(t, first.projects.map((p) => p.id), newId, ORIGIN);
    expect(second.ok && second.renamed).toBe(2);
    if (!second.ok) throw new Error("second");
    const ids = [...first.projects, ...second.projects].map((p) => p.id);
    expect(new Set(ids).size).toBe(4);
    expect(second.projects.map((p) => p.story.meta.title)).toEqual(["One", "Two"]);
  });

  it("an id used twice inside one file keeps both", async () => {
    const r = planRestore(await text([proj("a", "One"), proj("a", "Two")]), [], newId, ORIGIN);
    expect(r.ok && new Set(r.projects.map((p) => p.id)).size).toBe(2);
  });

  it("never writes API keys or stray fields", async () => {
    const dirty = { ...proj("a", "One"), apiKey: "AIzaSECRETKEY", key: "sk-secret" } as Project;
    const t = await text([dirty]);
    expect(t).not.toContain("SECRETKEY");
    expect(t).not.toContain("sk-secret");
    expect(t).not.toContain("apiKey");
  });

  it("empty backup restores nothing", async () => {
    const r = planRestore(await text([]), [], newId, ORIGIN);
    expect(r).toEqual({ ok: true, projects: [], renamed: 0, skipped: 0 });
  });

  it("one project works", async () => {
    const r = planRestore(await text([proj("a", "One")]), ["zzz"], newId, ORIGIN);
    expect(r.ok && r.projects.length).toBe(1);
  });

  it("refuses a bad asset URL and restores nothing", async () => {
    const bad = proj("b", "Bad");
    bad.story.assets = { images: { bg: "https://evil.example/x.png" } };
    const r = planRestore(await text([proj("a", "Good"), bad]), [], newId, ORIGIN);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/Project 2 was refused.*asset URL.*Nothing was restored/);
  });

  it("refuses wrong shapes", async () => {
    const good = JSON.parse(await text([proj("a", "One")]));
    const cases: unknown[] = [
      "not json{",
      [],
      null,
      { ...good, format: "other" },
      { ...good, projects: "x" },
      { ...good, projects: [{ id: "a", updatedAt: 1, story: { nope: 1 } }] },
      { ...good, projects: [{ id: 5, updatedAt: 1, story: good.projects[0].story }] },
      { ...good, projects: [{ id: "a", updatedAt: "1", story: good.projects[0].story }] },
      { ...good, projects: [{ ...good.projects[0], assetMeta: { "images:bg": "x" } }] },
    ];
    for (const c of cases) {
      const r = planRestore(typeof c === "string" ? c : JSON.stringify(c), [], newId, ORIGIN);
      expect(r.ok, JSON.stringify(c)?.slice(0, 60)).toBe(false);
    }
  });

  it("refuses a wrong version with a plain message", async () => {
    const good = JSON.parse(await text([proj("a", "One")]));
    const r = planRestore(JSON.stringify({ ...good, version: 2 }), [], newId, ORIGIN);
    expect(r).toEqual({ ok: false, message: "This backup is version 2. This Studio reads version 1." });
  });

  it("refuses an oversize file before parsing", () => {
    const r = planRestore("x".repeat(400 * 1024 * 1024 + 1), [], newId, ORIGIN);
    expect(r.ok).toBe(false);
  });

  it("says the size and the limit in plain words, before any read", () => {
    expect(backupOversize(40 * 1024 * 1024)).toBeNull();
    expect(backupOversize(450 * 1024 * 1024)).toBe("This file is 450.0 MB. The Studio restores backups up to 400 MB.");
  });

  it("header names the format", async () => {
    expect(JSON.parse(await text([])).format).toBe(BACKUP_FORMAT);
  });
});

describe("writeAll", () => {
  const ps = ["a", "b", "c"].map((id) => proj(id, id));
  it("rolls back what was written when a later write fails", async () => {
    const store = new Set<string>();
    const put = async (p: Project) => {
      if (p.id === "c") throw new Error("quota");
      store.add(p.id);
    };
    const r = await writeAll(ps, put, async (id) => void store.delete(id));
    expect(r.ok).toBe(false);
    expect(store.size).toBe(0);
  });
  it("says how many stayed when the rollback also fails", async () => {
    const put = async (p: Project) => {
      if (p.id === "c") throw new Error("quota");
    };
    const r = await writeAll(ps, put, async () => {
      throw new Error("no");
    });
    expect(r).toEqual({ ok: false, message: expect.stringContaining("2 of 3 projects were saved") });
  });
  it("writes all on success", async () => {
    expect((await writeAll(ps, async () => 1, async () => 1)).ok).toBe(true);
  });
});
