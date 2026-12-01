import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error plain .mjs tool, no type declarations
import { appBase, parseArgs, dirtyPaths, formatSize, landingHtml, notFoundHtml, redirectHtml, listFiles, copyFonts, APPS, LANDING_FONTS } from "./deploy-pages.mjs";
import { existsSync } from "node:fs";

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

  it("landing page uses one self-hosted display font and the gold accent, not violet", () => {
    const html = landingHtml();
    expect(html).toContain("@font-face");
    expect(html).toContain('font-family: "IM Fell English"');
    expect(html).toContain("url(fonts/im-fell-english-latin-400-normal.woff2)");
    expect(html).not.toMatch(/Atkinson|Inter/);
    expect(html.match(/@font-face/g)).toHaveLength(1);
    expect(html).toMatch(/font: 1rem\/1\.55 system-ui/);
    expect(html).not.toContain("#c9a6ff");
    expect(html).toContain("prefers-reduced-motion");
  });

  it("404 and redirect pages load no fonts and drop the violet", () => {
    for (const page of [notFoundHtml("/grimoire-kit"), redirectHtml("https://grimoire-kit.pages.dev/")]) {
      expect(page).not.toContain("@font-face");
      expect(page).not.toContain("#c9a6ff");
    }
  });

  it("copies the exact font file and fails loudly when it is missing", () => {
    expect(LANDING_FONTS.map((f: { to: string }) => f.to)).toEqual(["fonts/im-fell-english-latin-400-normal.woff2"]);
    const root = join(import.meta.dirname, "..");
    const out = mkdtempSync(join(tmpdir(), "fonts-"));
    copyFonts(root, out);
    expect(existsSync(join(out, "fonts/im-fell-english-latin-400-normal.woff2"))).toBe(true);
    expect(() => copyFonts(mkdtempSync(join(tmpdir(), "nofonts-")), out)).toThrow(/pnpm install/);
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
