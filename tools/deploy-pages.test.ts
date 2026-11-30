import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error plain .mjs tool, no type declarations
import { appBase, parseArgs, dirtyPaths, formatSize, landingHtml, notFoundHtml, listFiles, APPS } from "./deploy-pages.mjs";

describe("deploy-pages", () => {
  it("builds app base paths", () => {
    expect(appBase("/grimoire-kit", "the-hollow")).toBe("/grimoire-kit/the-hollow/");
    expect(appBase("grimoire-kit/", "exam-dungeon")).toBe("/grimoire-kit/exam-dungeon/");
    expect(appBase("", "the-hollow")).toBe("/the-hollow/");
    expect(appBase("/", "the-hollow")).toBe("/the-hollow/");
  });

  it("parses flags and rejects unknown ones", () => {
    expect(parseArgs([])).toEqual({ dryRun: false, allowDirty: false, keep: false, repoBase: "/grimoire-kit", to: "https://grimoire-kit.pages.dev" });
    expect(parseArgs(["--to", "https://grimoire.example"]).to).toBe("https://grimoire.example");
    expect(() => parseArgs(["--to", "http://x"])).toThrow();
    expect(parseArgs(["--dry-run", "--allow-dirty", "--repo-base", "/x"])).toMatchObject({ dryRun: true, allowDirty: true, repoBase: "/x" });
    expect(() => parseArgs(["--force"])).toThrow();
    expect(() => parseArgs(["--repo-base"])).toThrow();
  });

  it("flags only dirty files under apps/ and packages/", () => {
    const out = " M apps/the-hollow/src/main.tsx\n?? docs/x.md\n M packages/ui/a.ts\n M README.md\n";
    expect(dirtyPaths(out)).toEqual(["apps/the-hollow/src/main.tsx", "packages/ui/a.ts"]);
    expect(dirtyPaths("")).toEqual([]);
  });

  it("formats sizes", () => {
    expect(formatSize(12)).toBe("12 B");
    expect(formatSize(2048)).toBe("2.0 kB");
    expect(formatSize(3 * 1024 * 1024)).toBe("3.00 MB");
  });

  it("landing page links the Studio and both apps, with alt text and no external requests", () => {
    const html = landingHtml();
    for (const a of APPS) {
      expect(html).toContain(`href="${a.dir}/"`);
      expect(html).toContain(`src="img/${a.shot}"`);
    }
    expect(html).toContain('alt="Title screen of The Hollow"');
    expect(html).toContain('alt="Grimoire Studio home screen with story templates"');
    expect(html).toContain("Grimoire Studio</span>");
    expect(html.indexOf('href="studio/"')).toBeLessThan(html.indexOf('href="the-hollow/"'));
    expect(appBase("/grimoire-kit", "studio")).toBe("/grimoire-kit/studio/");
    expect(html).not.toMatch(/(src|href)="https?:\/\/(?!github\.com)/);
    expect(html).not.toMatch(/<link[^>]+stylesheet/);
    expect(html).toContain("<title>Grimoire Kit: three apps, one engine</title>");
    expect(html).toContain("Kiroween 2026, Skeleton Crew: one engine, three apps");
  });

  it("404 page redirects to the start page", () => {
    expect(notFoundHtml("/grimoire-kit")).toContain("url=/grimoire-kit/");
    expect(notFoundHtml("")).toContain("url=/");
  });

  it("lists files sorted, skipping .git", () => {
    const d = mkdtempSync(join(tmpdir(), "dp-"));
    mkdirSync(join(d, "b"));
    mkdirSync(join(d, ".git"));
    writeFileSync(join(d, ".git", "x"), "x");
    writeFileSync(join(d, "b", "c.txt"), "abc");
    writeFileSync(join(d, "a.txt"), "z");
    expect(listFiles(d)).toEqual([{ path: "a.txt", size: 1 }, { path: "b/c.txt", size: 3 }]);
  });
});
