import { describe, expect, it } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error plain .mjs tool, no type declarations
import { checkStaging, pageUrls, sitemapXml, writeHeaders, writeSiteFiles } from "./deploy-cloudflare.mjs";
// @ts-expect-error plain .mjs tool, no type declarations
import { APPS, injectMeta, landingHtml, SITE_ASSETS } from "./deploy-pages.mjs";
// @ts-expect-error plain .mjs tool, no type declarations
import { checkSiteMeta } from "./preflight.mjs";

const root = new URL("..", import.meta.url).pathname;
const read = (p: string) => readFileSync(join(root, p), "utf8");
const SITE = "https://example.test";

/** oklch(L C h) to #rrggbb (Oklab to linear sRGB to gamma), clipped to the sRGB gamut. */
function oklchToHex(css: string): string {
  const m = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(css);
  if (!m) throw new Error(`not an oklch colour: ${css}`);
  const L = +m[1], C = +m[2], h = (+m[3] * Math.PI) / 180;
  const a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s];
  return "#" + lin.map((c) => {
    c = Math.min(1, Math.max(0, c));
    c = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    return Math.round(c * 255).toString(16).padStart(2, "0");
  }).join("");
}

const themeColor = (html: string) => /<meta name="theme-color" content="(#[0-9a-f]{6})"/.exec(html)?.[1];

describe("theme-color matches the rendered background token", () => {
  it("the Studio (always dark: main.tsx adds .dark) and the landing page use the dark background", () => {
    const css = read("apps/studio/src/index.css");
    const darkToken = /\.dark \{\s*--background:\s*(oklch\([^)]*\))/.exec(css)![1];
    const dark = oklchToHex(darkToken);
    expect(read("apps/studio/src/main.tsx")).toContain('classList.add("dark")');
    expect(oklchToHex(/--gk-bg:\s*(oklch\([^)]*\))/.exec(read("packages/ui/src/theme.css"))![1])).toBe(dark);
    expect(/--bg: (oklch\([^)]*\))/.exec(landingHtml())![1]).toBe(darkToken);
    expect(themeColor(read("apps/studio/index.html"))).toBe(dark);
    expect(themeColor(landingHtml())).toBe(dark);
  });
  it("each game uses the --gk-bg its main.tsx passes to the player", () => {
    for (const app of ["the-hollow", "exam-dungeon"]) {
      expect(themeColor(read(`apps/${app}/index.html`)), app).toBe(/"--gk-bg": "(#[0-9a-f]{6})"/.exec(read(`apps/${app}/src/main.tsx`))![1]);
    }
  });
});

describe("site metadata in the staging folder", () => {
  /** A staging folder shaped like the real one, without running vite: real source HTML, injected the way buildSite does. */
  function staged() {
    const d = mkdtempSync(join(process.env.KIROCREW_SCRATCH || tmpdir(), "meta-"));
    const pages: Record<string, string> = { "": landingHtml(), studio: read("apps/studio/index.html"), "the-hollow": read("apps/the-hollow/index.html"), "exam-dungeon": read("apps/exam-dungeon/index.html") };
    for (const [path, html] of Object.entries(pages)) {
      mkdirSync(join(d, path), { recursive: true });
      writeFileSync(join(d, path, "index.html"), injectMeta(html, SITE, path));
    }
    writeFileSync(join(d, "studio/preview.html"), read("apps/studio/preview.html"));
    for (const a of SITE_ASSETS) cpSync(join(root, a.from), join(d, a.to));
    writeHeaders(d);
    writeSiteFiles(d, SITE);
    return d;
  }

  it("a complete folder passes, with absolute https og:url and og:image on every page", () => {
    const d = staged();
    expect(checkStaging(d, SITE)).toEqual([]);
    for (const dir of ["", ...APPS.map((a: { dir: string }) => a.dir)]) {
      const html = readFileSync(join(d, dir, "index.html"), "utf8");
      expect(html).toMatch(/<meta property="og:image" content="https:\/\/[^"]+\/og-image\.png"/);
      expect(html).toMatch(/<meta property="og:url" content="https:\/\/[^"]+\/"/);
    }
    expect(readFileSync(join(d, "robots.txt"), "utf8")).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });

  it("the sitemap lists the four pages and not the preview", () => {
    expect(pageUrls(SITE)).toEqual([`${SITE}/`, `${SITE}/studio/`, `${SITE}/the-hollow/`, `${SITE}/exam-dungeon/`]);
    expect(sitemapXml(SITE)).not.toContain("preview");
  });

  it("reports what is missing", () => {
    const d = staged();
    writeFileSync(join(d, "sitemap.xml"), sitemapXml(SITE).replace("studio/", "studio/preview"));
    writeFileSync(join(d, "robots.txt"), "User-agent: *\nDisallow: /\n");
    writeFileSync(join(d, "_redirects"), "");
    const problems = checkStaging(d, SITE).join("\n");
    expect(problems).toContain("sitemap.xml lists");
    expect(problems).toContain("robots.txt needs");
    expect(problems).toContain("_redirects");
    expect(checkStaging(d, "https://other.test").join("\n")).toContain("lacks og:url");
  });

  it("preflight accepts the repo's own metadata", () => {
    expect(checkSiteMeta(root).status).toBe("PASS");
  });
});
