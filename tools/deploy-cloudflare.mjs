#!/usr/bin/env node
// Build all apps and the landing page at the site root and deploy them to
// Cloudflare Pages with real security headers (a `_headers` file).
//   node tools/deploy-cloudflare.mjs [--dry-run] [--allow-dirty] [--keep] [--project grimoire-kit]
// --dry-run assembles the staging folder and prints it; it never calls wrangler.
// Uses the wrangler login already on this machine. Never prints tokens.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { APPS, buildSite, dirtyPaths, formatSize, listFiles, OG_IMAGE_SIZE, PAGES } from "./deploy-pages.mjs";
import { PROJECT_NAME, SITE_URL } from "./site-url.mjs";

export function parseArgs(argv) {
  const opts = { dryRun: false, allowDirty: false, keep: false, project: PROJECT_NAME };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--allow-dirty") opts.allowDirty = true;
    else if (a === "--keep") opts.keep = true;
    else if (a === "--project") {
      const v = argv[++i];
      if (!v || !/^[a-z0-9][a-z0-9-]{0,57}$/.test(v)) throw new Error("--project needs a Cloudflare Pages project name (lowercase letters, digits, dashes)");
      opts.project = v;
    } else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

/** The CSP from an HTML file's meta tag, or null. The meta stays as a fallback; the header is the real policy. */
export function metaCsp(html) {
  const m = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i.exec(html);
  return m ? m[1].replace(/&#39;|&apos;/g, "'").trim() : null;
}

const withFrameAncestors = (csp, value) => `${csp.replace(/;?\s*frame-ancestors[^;]*/i, "").replace(/;\s*$/, "")}; frame-ancestors ${value}`;

export const COMMON_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

/**
 * CSP for the landing page and the two games: they make no network request and run only their own
 * bundle. 'unsafe-inline' is for styles only (the landing page's <style> and React style attributes).
 */
export const GAME_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/**
 * The `_headers` file. Cloudflare applies every matching rule, in order, so the
 * preview rule first detaches (`! Name`) the Studio-wide CSP before setting its
 * own: the editor may not be framed at all, the preview only by the Studio.
 */
export function headersFile({ studioCsp, previewCsp }) {
  const block = (path, lines) => `${path}\n${lines.map((l) => `  ${l}`).join("\n")}\n`;
  const preview = ["! Content-Security-Policy", "! X-Frame-Options", `Content-Security-Policy: ${withFrameAncestors(previewCsp, "'self'")}`];
  return [
    // Pages adds "Access-Control-Allow-Origin: *" to every asset by default; drop it site-wide.
    block("/*", [...Object.entries(COMMON_HEADERS).map(([k, v]) => `${k}: ${v}`), "! Access-Control-Allow-Origin"]),
    // The landing page and the two games: no framing, a strict CSP. ("/" matches only the start page.)
    ...["/", "/the-hollow/*", "/exam-dungeon/*"].map((path) => block(path, [`Content-Security-Policy: ${GAME_CSP}`, "X-Frame-Options: DENY"])),
    block("/studio/*", [`Content-Security-Policy: ${withFrameAncestors(studioCsp, "'none'")}`, "X-Frame-Options: DENY"]),
    // Pages serves preview.html at /studio/preview (it 308-redirects the .html form), so match both.
    block("/studio/preview", preview),
    block("/studio/preview.html", preview),
    // The preview runs sandboxed with an opaque origin, so its crossorigin module
    // script and CSS are CORS requests from "null". Only the Studio's built assets.
    block("/studio/assets/*", ["Access-Control-Allow-Origin: *"]),
  ].join("\n");
}

/** Write `_headers` into a built staging folder, taking the CSPs from the Studio's own HTML. */
export function writeHeaders(staging) {
  const studioCsp = metaCsp(readFileSync(join(staging, "studio", "index.html"), "utf8"));
  const previewCsp = metaCsp(readFileSync(join(staging, "studio", "preview.html"), "utf8"));
  if (!studioCsp || !previewCsp) throw new Error("The Studio HTML has no CSP meta tag to copy into _headers.");
  const text = headersFile({ studioCsp, previewCsp });
  writeFileSync(join(staging, "_headers"), text);
  return text;
}

const siteBase = (siteUrl) => String(siteUrl).replace(/\/+$/, "");

/** The four public pages, absolute. The Studio preview frame is left out on purpose. */
export const pageUrls = (siteUrl = SITE_URL) => PAGES.map(({ path }) => `${siteBase(siteUrl)}/${path ? `${path}/` : ""}`);

export function sitemapXml(siteUrl = SITE_URL) {
  const urls = pageUrls(siteUrl).map((u) => `  <url><loc>${u}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const robotsTxt = (siteUrl = SITE_URL) => `User-agent: *\nAllow: /\n\nSitemap: ${siteBase(siteUrl)}/sitemap.xml\n`;

/** Browsers ask for /favicon.ico on their own; send them to the shared SVG. */
export const REDIRECTS = "/favicon.ico /favicon.svg 302\n";

/** sitemap.xml, robots.txt and _redirects. Cloudflare site only: the GitHub Pages redirect site gets none. */
export function writeSiteFiles(staging, siteUrl = SITE_URL) {
  writeFileSync(join(staging, "sitemap.xml"), sitemapXml(siteUrl));
  writeFileSync(join(staging, "robots.txt"), robotsTxt(siteUrl));
  writeFileSync(join(staging, "_redirects"), REDIRECTS);
}

/** Strip anything that looks like a token from wrangler output before printing it. */
export const scrub = (s) => String(s).replace(/([A-Za-z0-9_-]{32,})/g, "[hidden]");

export const OLD_HOST = "evonera.github.io";

/**
 * Problems in a staged site: `_headers` missing or without the Studio CSP, or
 * a reference to the old GitHub Pages host anywhere except a plain link to the
 * GitHub repo (github.com links are fine; the old Pages host is not).
 */
export function checkStaging(staging, siteUrl = SITE_URL) {
  const problems = [];
  const base = siteBase(siteUrl);
  const read = (f) => (existsSync(join(staging, f)) ? readFileSync(join(staging, f), "utf8") : null);
  const favicon = read("favicon.svg");
  if (!favicon || !favicon.includes("<svg")) problems.push("favicon.svg is missing");
  if (!/^\/favicon\.ico\s+\/favicon\.svg\s+30[12]\s*$/m.test(read("_redirects") ?? "")) problems.push("_redirects does not send /favicon.ico to /favicon.svg");
  const sitemap = read("sitemap.xml");
  if (sitemap === null) problems.push("sitemap.xml is missing");
  else {
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (JSON.stringify(locs) !== JSON.stringify(pageUrls(siteUrl))) problems.push(`sitemap.xml lists ${locs.join(", ") || "nothing"}, expected ${pageUrls(siteUrl).join(", ")}`);
  }
  const robots = read("robots.txt");
  if (robots === null) problems.push("robots.txt is missing");
  else if (!robots.includes(`Sitemap: ${base}/sitemap.xml`) || /^Disallow:\s*\S/m.test(robots)) problems.push("robots.txt needs the Sitemap line and no Disallow");
  const png = existsSync(join(staging, "og-image.png")) ? readFileSync(join(staging, "og-image.png")) : null;
  if (!png || png.readUInt32BE(16) !== OG_IMAGE_SIZE.width || png.readUInt32BE(20) !== OG_IMAGE_SIZE.height) problems.push(`og-image.png is missing or not ${OG_IMAGE_SIZE.width}x${OG_IMAGE_SIZE.height}`);
  for (const { path } of PAGES) {
    const file = `${path ? `${path}/` : ""}index.html`;
    const html = read(file);
    if (html === null) continue;
    const want = { "og:url": `${base}/${path ? `${path}/` : ""}`, "og:image": `${base}/og-image.png` };
    for (const [prop, value] of Object.entries(want)) if (!html.includes(`<meta property="${prop}" content="${value}"`)) problems.push(`${file} lacks ${prop} ${value}`);
    // Vite prefixes public files with the app's base, so the built link is /the-hollow/favicon.svg.
    if (!/<link rel="icon"[^>]*href="(?:\/[a-z-]+)?\/favicon\.svg"/.test(html)) problems.push(`${file} has no favicon link`);
    if (!/<meta property="og:title"/.test(html)) problems.push(`${file} has no og:title`);
    if (!html.includes('name="twitter:card" content="summary_large_image"')) problems.push(`${file} lacks twitter:card summary_large_image`);
  }
  const headersPath = join(staging, "_headers");
  if (!existsSync(headersPath)) problems.push("_headers is missing");
  else {
    const h = readFileSync(headersPath, "utf8");
    if (!/\/studio\/\*\n\s+Content-Security-Policy: default-src 'self'/.test(h)) problems.push("_headers has no Studio CSP");
    if (!/frame-ancestors 'none'/.test(h)) problems.push("_headers has no frame-ancestors 'none'");
  }
  for (const f of listFiles(staging)) {
    if (!/\.(html|js|css|json|txt|_headers)$|^_headers$/.test(f.path)) continue;
    const text = readFileSync(join(staging, f.path), "utf8");
    if (text.includes(OLD_HOST)) problems.push(`${f.path} still names ${OLD_HOST}`);
  }
  return problems;
}

const wrangler = (args, opts = {}) =>
  execFileSync("npx", ["--yes", "wrangler", ...args], { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"], ...opts });

function ensureProject(project) {
  const list = wrangler(["pages", "project", "list"]);
  if (new RegExp(`(^|[\\s│|])${project}([\\s│|]|$)`, "m").test(list)) return;
  console.log(`Creating Cloudflare Pages project ${project} (production branch main)`);
  console.log(scrub(wrangler(["pages", "project", "create", project, "--production-branch", "main"])));
}

export function main(argv) {
  const opts = parseArgs(argv);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  if (!opts.allowDirty) {
    const dirty = dirtyPaths(execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf-8" }));
    if (dirty.length) {
      console.error(`Uncommitted changes in apps/ or packages/ (use --allow-dirty):\n${dirty.join("\n")}`);
      process.exit(1);
    }
  }
  const staging = mkdtempSync(join(process.env.KIROCREW_SCRATCH || tmpdir(), "cf-staging-"));
  try {
    // Site root: apps at /the-hollow/, /exam-dungeon/, /studio/.
    buildSite(root, staging, "", SITE_URL);
    rmSync(join(staging, ".nojekyll"), { force: true });
    writeHeaders(staging);
    writeSiteFiles(staging, SITE_URL);
    const problems = checkStaging(staging);
    if (problems.length) throw new Error(`Staging check failed:\n${problems.join("\n")}`);
    const files = listFiles(staging);
    for (const f of files) console.log(`${formatSize(f.size).padStart(10)}  ${f.path}`);
    console.log(`${files.length} files, ${formatSize(files.reduce((n, f) => n + f.size, 0))} total; apps: ${APPS.map((a) => `/${a.dir}/`).join(", ")}`);
    if (opts.dryRun) {
      console.log(`Dry run: wrangler not called.${opts.keep ? ` Staging kept at ${staging}` : ""}`);
      console.log(`Would run: npx wrangler pages deploy <staging> --project-name ${opts.project} --branch main`);
      return;
    }
    ensureProject(opts.project);
    console.log(scrub(wrangler(["pages", "deploy", staging, "--project-name", opts.project, "--branch", "main", "--commit-dirty=true"])));
    console.log(`Deployed. Expected URL: ${SITE_URL} (if Cloudflare chose another subdomain, set it in tools/site-url.mjs).`);
  } finally {
    if (!(opts.keep && existsSync(staging))) rmSync(staging, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(scrub(e.message || e));
    process.exit(1);
  }
}
