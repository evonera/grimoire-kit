import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error plain .mjs tool, no type declarations
import { checkStaging, GAME_CSP, headersFile, metaCsp, parseArgs, scrub, writeHeaders, OLD_HOST } from "./deploy-cloudflare.mjs";
// @ts-expect-error plain .mjs tool, no type declarations
import { APPS, redirectFiles, redirectHtml } from "./deploy-pages.mjs";
// @ts-expect-error plain .mjs tool, no type declarations
import { PROJECT_NAME, SITE_URL } from "./site-url.mjs";

const studioHtml = readFileSync(new URL("../apps/studio/index.html", import.meta.url), "utf8");
const previewHtml = readFileSync(new URL("../apps/studio/preview.html", import.meta.url), "utf8");

/** A staging folder shaped like the real one, with the Studio's real HTML. */
function fakeStaging(extra: Record<string, string> = {}) {
  const d = mkdtempSync(join(tmpdir(), "cf-"));
  const files: Record<string, string> = { "index.html": "<a href=\"https://github.com/evonera/grimoire-kit\">Source</a>", "studio/index.html": studioHtml, "studio/preview.html": previewHtml, "the-hollow/index.html": "<p>hollow</p>", ...extra };
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(join(d, rel, ".."), { recursive: true });
    writeFileSync(join(d, rel), text);
  }
  return d;
}

describe("deploy-cloudflare", () => {
  it("defaults to the grimoire-kit project and validates names", () => {
    expect(PROJECT_NAME).toBe("grimoire-kit");
    expect(parseArgs([])).toEqual({ dryRun: false, allowDirty: false, keep: false, project: "grimoire-kit" });
    expect(parseArgs(["--dry-run", "--project", "grimoire-kit-studio"])).toMatchObject({ dryRun: true, project: "grimoire-kit-studio" });
    expect(() => parseArgs(["--project", "Bad Name"])).toThrow();
    expect(() => parseArgs(["--force"])).toThrow();
  });

  it("the Studio HTML no longer names the old GitHub Pages host", () => {
    expect(studioHtml).not.toContain(OLD_HOST);
    expect(previewHtml).not.toContain(OLD_HOST);
    expect(metaCsp(studioHtml)).toMatch(/^default-src 'self'; script-src 'self';/);
    expect(metaCsp(studioHtml)).toContain("worker-src 'self'");
    expect(metaCsp(previewHtml)).toContain("connect-src 'none'");
  });

  it("_headers carries the Studio CSP as a real header, with frame-ancestors and the security headers", () => {
    const d = fakeStaging();
    const h = writeHeaders(d);
    expect(readFileSync(join(d, "_headers"), "utf8")).toBe(h);
    expect(h).toMatch(/^\/\*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=\(\), microphone=\(\), geolocation=\(\)\n  ! Access-Control-Allow-Origin\n/);
    const studio = /\/studio\/\*\n  Content-Security-Policy: ([^\n]+)/.exec(h)?.[1];
    expect(studio).toBe(`${metaCsp(studioHtml)}; frame-ancestors 'none'`);
    // The preview replaces, not adds to, the Studio CSP: it may be framed by the Studio only.
    // Pages serves preview.html at /studio/preview, so both paths carry the preview policy.
    for (const path of ["/studio/preview", "/studio/preview.html"]) {
      const re = new RegExp(`${path.replace(/[./]/g, "\\$&")}\n  ! Content-Security-Policy\n  ! X-Frame-Options\n  Content-Security-Policy: ([^\n]+)`);
      expect(re.exec(h)?.[1], path).toBe(`${metaCsp(previewHtml)}; frame-ancestors 'self'`);
    }
    // CORS for the sandboxed preview: Pages' default "*" is dropped site-wide and set again only on the Studio's assets.
    expect(h).toContain("/studio/assets/*\n  Access-Control-Allow-Origin: *");
    expect(h.match(/^  Access-Control-Allow-Origin: /gm)).toHaveLength(1);
    // The stub pages here carry no site metadata; site-meta.test.ts checks a complete staging folder.
    expect(checkStaging(d).filter((p: string) => p.startsWith("_headers"))).toEqual([]);
  });

  it("the landing page and both games get a CSP that forbids framing and network access", () => {
    const h = headersFile({ studioCsp: "default-src 'self'", previewCsp: "default-src 'self'" });
    for (const path of ["/", "/the-hollow/*", "/exam-dungeon/*"]) {
      const block = h.split("\n\n").find((b) => b.startsWith(`${path}\n`));
      expect(block, path).toContain(`Content-Security-Policy: ${GAME_CSP}`);
      expect(block, path).toContain("X-Frame-Options: DENY");
    }
    expect(GAME_CSP).toContain("frame-ancestors 'none'");
    expect(GAME_CSP).toContain("connect-src 'self'");
    expect(GAME_CSP).not.toMatch(/script-src[^;]*unsafe/);
  });

  it("refuses a staging folder that still names the old host or lacks headers", () => {
    const d = fakeStaging({ "studio/assets/x.js": `fetch("https://${OLD_HOST}/grimoire-kit/the-hollow/a.svg")` });
    expect(checkStaging(d)).toEqual(expect.arrayContaining(["_headers is missing", `studio/assets/x.js still names ${OLD_HOST}`]));
  });

  it("accepts the favicon link Vite writes for an app base (/the-hollow/favicon.svg)", () => {
    const page = (href: string) => `<link rel="icon" type="image/svg+xml" href="${href}" />`;
    const bad = (d: string) => checkStaging(d).filter((p: string) => p.startsWith("the-hollow/") && p.includes("favicon link"));
    expect(bad(fakeStaging({ "the-hollow/index.html": page("/the-hollow/favicon.svg") }))).toEqual([]);
    expect(bad(fakeStaging({ "the-hollow/index.html": page("/favicon.svg") }))).toEqual([]);
    expect(bad(fakeStaging({ "the-hollow/index.html": page("/other.svg") }))).toEqual(["the-hollow/index.html has no favicon link"]);
  });

  it("scrubs token-like strings from wrangler output", () => {
    expect(scrub("token abcdefghijklmnopqrstuvwxyz0123456789ABCD done")).toBe("token [hidden] done");
    expect(scrub("https://abc123.grimoire-kit.pages.dev")).toBe("https://abc123.grimoire-kit.pages.dev");
  });

  it("a header rule set never puts frame-ancestors twice", () => {
    const h = headersFile({ studioCsp: "default-src 'self'; frame-ancestors 'self'", previewCsp: "default-src 'self';" });
    expect(h.match(/frame-ancestors/g)).toHaveLength(6); // landing + two games + Studio + two preview paths
    expect(h).toContain("default-src 'self'; frame-ancestors 'none'");
    expect(h).toContain("default-src 'self'; frame-ancestors 'self'");
  });
});

describe("GitHub Pages redirect pages", () => {
  it("one page per old path, all pointing at the site URL constant", () => {
    expect(SITE_URL).toBe(`https://${PROJECT_NAME}.pages.dev`);
    const files = redirectFiles();
    expect(Object.keys(files).sort()).toEqual([".nojekyll", "404.html", "index.html", ...APPS.map((a: { dir: string }) => `${a.dir}/index.html`)].sort());
    expect(files["index.html"]).toContain(`url=${SITE_URL}/"`);
    expect(files["the-hollow/index.html"]).toContain(`url=${SITE_URL}/the-hollow/"`);
    expect(files["studio/index.html"]).toContain(`href="${SITE_URL}/studio/"`);
    for (const [k, v] of Object.entries(files)) if (k.endsWith(".html")) expect(v as string).not.toContain(OLD_HOST);
  });

  it("follows a custom URL and escapes it", () => {
    expect(redirectFiles("https://grimoire.example/")["exam-dungeon/index.html"]).toContain('url=https://grimoire.example/exam-dungeon/"');
    expect(redirectHtml('https://x.example/?a="b"')).toContain("&quot;b&quot;");
  });
});
