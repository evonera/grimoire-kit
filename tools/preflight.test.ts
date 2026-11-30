import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { validate } from "../packages/engine/src/index.ts";
// @ts-expect-error plain .mjs tool, no type declarations
import * as pf from "./preflight.mjs";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function tmp(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "pf-"));
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
  }
  return dir;
}

describe("preflight checks", () => {
  it("license: MIT passes, unknown text and missing file fail", () => {
    expect(pf.checkLicense(tmp({ LICENSE: "MIT License\n\nCopyright" })).status).toBe("PASS");
    expect(pf.checkLicense(tmp({ LICENSE: "do what you like" })).status).toBe("FAIL");
    expect(pf.checkLicense(tmp({})).status).toBe("FAIL");
  });

  it("apps: needs 2 with package.json and story.json", () => {
    const one = tmp({ "apps/a/package.json": "{}", "apps/a/story.json": "{}" });
    expect(pf.checkApps(one).status).toBe("FAIL");
    const two = tmp({ "apps/a/package.json": "{}", "apps/a/story.json": "{}", "apps/b/package.json": "{}", "apps/b/story.json": "{}" });
    expect(pf.checkApps(two).status).toBe("PASS");
  });

  it("engine deps: any dependency fails", () => {
    expect(pf.checkEngineDeps(tmp({ "packages/engine/package.json": '{"dependencies":{"x":"1"}}' })).status).toBe("FAIL");
    expect(pf.checkEngineDeps(tmp({ "packages/engine/package.json": '{"devDependencies":{"x":"1"}}' })).status).toBe("PASS");
  });

  it("boundary: a genre word in engine source fails", () => {
    expect(pf.checkBoundary(tmp({ "packages/engine/src/a.ts": "// a torch bar" })).status).toBe("FAIL");
    expect(pf.checkBoundary(tmp({ "packages/engine/src/a.ts": "export const a = 1;" })).status).toBe("PASS");
  });

  it("secrets: scans for key-looking values, not names", () => {
    expect(pf.scanSecrets("FAL_KEY=abcd1234efgh")).toEqual(["FAL_KEY value"]);
    expect(pf.scanSecrets("sk_live_abcdefghijklmnop1234")).toEqual(["sk_ key"]);
    expect(pf.scanSecrets('"xi-api-key": "abcd1234efgh"')).toEqual(["xi-api-key value"]);
    expect(pf.scanSecrets("keys come from FAL_KEY in the env")).toEqual([]);
    expect(pf.scanSecrets("Authorization: Key $FAL_KEY")).toEqual([]);
  });

  it("assets: a declared file that is missing fails, all present passes and counts", () => {
    const story = JSON.stringify({ assets: { images: { a: "assets/img/a.svg", b: "assets/img/b.svg" } } });
    const base = { "apps/a/package.json": "{}", "apps/a/story.json": story, "apps/a/public/assets/img/a.svg": "x" };
    const half = pf.checkAssets(tmp(base));
    expect(half.status).toBe("FAIL");
    expect(half.detail).toContain("present 1 of 2");
    const full = pf.checkAssets(tmp({ ...base, "apps/a/public/assets/img/b.svg": "x" }));
    expect(full.status).toBe("PASS");
    expect(full.detail).toContain("present 2 of 2");
    expect(pf.checkAssets(tmp({ "apps/a/package.json": "{}", "apps/a/story.json": "{}" })).status).toBe("PASS");
  });

  it("writeup: markers are a WARN, none is PASS", () => {
    expect(pf.checkWriteup(tmp({ "docs/KIRO-WRITEUP.md": "**Owner to do:** x. Owner to do y" })).detail).toContain("2");
    expect(pf.checkWriteup(tmp({ "docs/KIRO-WRITEUP.md": "done" })).status).toBe("PASS");
    expect(pf.checkWriteup(tmp({})).status).toBe("FAIL");
  });

  it("stories: any diagnostic fails", () => {
    const bad = tmp({ "apps/a/package.json": "{}", "apps/a/story.json": '{"nodes":{}}' });
    expect(pf.checkStories(bad, validate).status).toBe("FAIL");
  });

  it("live URLs: non-200 fails, 200 passes (stubbed fetch)", async () => {
    expect((await pf.checkLiveUrls(["u"], async () => ({ status: 404 }))).status).toBe("FAIL");
    expect((await pf.checkLiveUrls(["u"], async () => ({ status: 200 }))).status).toBe("PASS");
  });

  it("old URL: needs 200 and a link to the new home (stubbed fetch)", async () => {
    const res = (status: number, body: string) => async () => ({ status, text: async () => body });
    expect((await pf.checkOldUrlRedirects("u", res(200, `<a href="${pf.NEW_HOME}">x</a>`))).status).toBe("PASS");
    expect((await pf.checkOldUrlRedirects("u", res(200, "no link"))).status).toBe("FAIL");
    expect((await pf.checkOldUrlRedirects("u", res(404, ""))).status).toBe("FAIL");
  });

  it("offline run on this repo exits 0 or prints only expected WARNs", () => {
    let out = "";
    try {
      out = execFileSync("node", ["tools/preflight.mjs", "--offline"], { cwd: repo, encoding: "utf-8" });
    } catch (e: any) {
      out = String(e.stdout);
    }
    expect(out).not.toMatch(/^FAIL/m);
    expect(out).toMatch(/skipped \(--offline\)/);
  });
});
