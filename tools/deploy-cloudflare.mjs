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
import { APPS, buildSite, dirtyPaths, formatSize, listFiles } from "./deploy-pages.mjs";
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

/** Strip anything that looks like a token from wrangler output before printing it. */
export const scrub = (s) => String(s).replace(/([A-Za-z0-9_-]{32,})/g, "[hidden]");

export const OLD_HOST = "evonera.github.io";

/**
 * Problems in a staged site: `_headers` missing or without the Studio CSP, or
 * a reference to the old GitHub Pages host anywhere except a plain link to the
 * GitHub repo (github.com links are fine; the old Pages host is not).
 */
export function checkStaging(staging) {
  const problems = [];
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
    buildSite(root, staging, "");
    rmSync(join(staging, ".nojekyll"), { force: true });
    writeHeaders(staging);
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
