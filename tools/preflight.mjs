#!/usr/bin/env node
/**
 * tools/preflight.mjs
 * Usage: node tools/preflight.mjs [--offline]
 * Checks the repo against the Kiroween 2026 submission rules. Prints PASS,
 * WARN or FAIL per check. Exits 1 if any check FAILs. WARN never fails.
 * --offline skips the live URL check. Node built-ins only (plus the engine
 * validator, imported from source like tools/validate.mjs does).
 */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { resolve, join, dirname, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const ok = (name, detail = "") => ({ name, status: "PASS", detail });
const warn = (name, detail = "") => ({ name, status: "WARN", detail });
const fail = (name, detail = "") => ({ name, status: "FAIL", detail });

const readText = (p) => readFileSync(p, "utf-8");
const readJson = (p) => JSON.parse(readText(p));

function git(root, args) {
  try {
    return { code: 0, out: execFileSync("git", args, { cwd: root, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }) };
  } catch (e) {
    return { code: typeof e.status === "number" ? e.status : 2, out: "" };
  }
}

function subdirs(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "node_modules").map((d) => d.name);
}

// shortcut: first lines only, recognises the common OSI licences by title; add more when needed.
const OSI = [
  [/^\s*MIT License/i, "MIT"],
  [/^\s*Apache License\s*\n?\s*Version 2\.0/i, "Apache-2.0"],
  [/^\s*(BSD (2|3)-Clause)/i, "BSD"],
  [/^\s*Redistribution and use in source and binary forms/i, "BSD"],
  [/^\s*ISC License/i, "ISC"],
  [/^\s*GNU (AFFERO )?GENERAL PUBLIC LICENSE/i, "GPL/AGPL"],
  [/^\s*GNU LESSER GENERAL PUBLIC LICENSE/i, "LGPL"],
  [/^\s*Mozilla Public License/i, "MPL-2.0"],
];

export function checkLicense(root) {
  const name = "LICENSE is a known OSI licence";
  const f = ["LICENSE", "LICENSE.md", "LICENSE.txt"].map((n) => join(root, n)).find(existsSync);
  if (!f) return fail(name, "no LICENSE file");
  const head = readText(f).slice(0, 400);
  const hit = OSI.find(([re]) => re.test(head));
  return hit ? ok(name, hit[1]) : fail(name, "text does not start with a known OSI licence title");
}

export function checkKiroDir(root) {
  const name = ".kiro exists, is tracked, is not ignored";
  if (!existsSync(join(root, ".kiro"))) return fail(name, ".kiro missing");
  const tracked = git(root, ["ls-files", ".kiro"]).out.split("\n").filter(Boolean);
  if (tracked.length === 0) return fail(name, "git ls-files .kiro is empty");
  // git check-ignore exits 0 when the path IS ignored, 1 when not.
  const ig = git(root, ["check-ignore", "-q", ".kiro", ".kiro/specs"]);
  if (ig.code === 0) return fail(name, ".gitignore matches .kiro");
  return ok(name, `${tracked.length} tracked files`);
}

export function listApps(root) {
  return subdirs(join(root, "apps")).filter((d) => existsSync(join(root, "apps", d, "package.json")) && existsSync(join(root, "apps", d, "story.json")));
}

export function checkApps(root) {
  const name = "at least 2 apps, each with package.json and story.json";
  const apps = listApps(root);
  return apps.length >= 2 ? ok(name, apps.join(", ")) : fail(name, `found ${apps.length}: ${apps.join(", ") || "none"}`);
}

/** validate: the engine's validate(story) function. Injected so tests need no import. */
export function checkStories(root, validate) {
  const name = "every story.json: 0 errors, 0 warnings";
  const apps = listApps(root);
  if (apps.length === 0) return fail(name, "no stories");
  const bad = [];
  for (const a of apps) {
    let diags;
    try {
      diags = validate(readJson(join(root, "apps", a, "story.json")));
    } catch (e) {
      bad.push(`${a}: ${e.message}`);
      continue;
    }
    if (diags.length > 0) bad.push(`${a}: ${diags.map((d) => d.code).join(" ")}`);
  }
  return bad.length ? fail(name, bad.join("; ")) : ok(name, apps.join(", "));
}

export function checkEngineDeps(root) {
  const name = "packages/engine has no runtime dependencies";
  const f = join(root, "packages/engine/package.json");
  if (!existsSync(f)) return fail(name, "package.json missing");
  const deps = readJson(f).dependencies;
  return deps && Object.keys(deps).length > 0 ? fail(name, Object.keys(deps).join(", ")) : ok(name);
}

export const LIVE_URLS = [
  "https://grimoire-kit.pages.dev/",
  "https://grimoire-kit.pages.dev/the-hollow/",
  "https://grimoire-kit.pages.dev/exam-dungeon/",
  "https://grimoire-kit.pages.dev/studio/",
  "https://grimoire-kit.pages.dev/studio/preview.html",
];

/** The old GitHub Pages address. It now serves a "moved" page that points at the Cloudflare site. */
export const OLD_URL = "https://evonera.github.io/grimoire-kit/";
export const NEW_HOME = "https://grimoire-kit.pages.dev/";

// The README lists the four pages; preview.html is the Studio's internal sandbox page.
export function checkReadmeUrls(root, urls = LIVE_URLS.filter((u) => !u.endsWith("/preview.html"))) {
  const name = "README mentions the live URLs";
  const f = join(root, "README.md");
  if (!existsSync(f)) return fail(name, "README.md missing");
  const text = readText(f);
  // Markdown links may drop the trailing slash; compare without it.
  const missing = urls.filter((u) => !text.includes(u) && !text.includes(u.replace(/\/$/, "")));
  return missing.length ? fail(name, `missing: ${missing.join(", ")}`) : ok(name);
}

export async function checkLiveUrls(urls = LIVE_URLS, fetchFn = globalThis.fetch) {
  const name = "live URLs return 200";
  const bad = [];
  for (const u of urls) {
    try {
      const r = await fetchFn(u, { redirect: "follow", signal: AbortSignal.timeout(15000) });
      if (r.status !== 200) bad.push(`${u} -> ${r.status}`);
    } catch (e) {
      bad.push(`${u} -> ${e.message}`);
    }
  }
  return bad.length ? fail(name, bad.join("; ")) : ok(name);
}

/** The old URL must tell visitors where the site went (meta refresh and a link to the new home). */
export async function checkOldUrlRedirects(url = OLD_URL, fetchFn = globalThis.fetch) {
  const name = "old GitHub Pages URL points to the new site";
  try {
    const r = await fetchFn(url, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    if (r.status !== 200) return fail(name, `${url} -> ${r.status}`);
    const body = await r.text();
    return body.includes(NEW_HOME) ? ok(name) : fail(name, `${url} does not mention ${NEW_HOME}`);
  } catch (e) {
    return fail(name, `${url} -> ${e.message}`);
  }
}

// Same words as tools/boundary.test.ts.
export const GENRE = /hollow|horror|quiz|dungeon|exam|ghost|torch/i;

function* sourceFiles(dir) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* sourceFiles(p);
    else if (/\.(ts|tsx|css|json|html)$/.test(e.name)) yield p;
  }
}

export function checkBoundary(root) {
  const name = "no genre words in packages/engine/src or packages/ui/src";
  const hits = [];
  for (const d of ["packages/engine/src", "packages/ui/src"]) {
    for (const f of sourceFiles(join(root, d))) {
      readText(f).split("\n").forEach((line, i) => {
        if (GENRE.test(line)) hits.push(`${relative(root, f)}:${i + 1}`);
      });
    }
  }
  return hits.length ? fail(name, hits.slice(0, 5).join(", ")) : ok(name);
}

export function checkWriteup(root) {
  const name = "docs/KIRO-WRITEUP.md exists, Owner to do markers";
  const f = join(root, "docs/KIRO-WRITEUP.md");
  if (!existsSync(f)) return fail(name, "missing");
  const n = (readText(f).match(/Owner to do/g) ?? []).length;
  return n > 0 ? warn(name, `${n} "Owner to do" markers remain`) : ok(name, "no markers remain");
}

export function checkAssets(root) {
  const name = "declared assets exist on disk";
  const parts = [];
  const missing = [];
  for (const a of listApps(root)) {
    const story = readJson(join(root, "apps", a, "story.json"));
    const paths = Object.values(story.assets ?? {}).flatMap((g) => Object.values(g ?? {})).filter((v) => typeof v === "string");
    if (paths.length === 0) continue;
    const gone = paths.filter((p) => !existsSync(join(root, "apps", a, "public", p)));
    parts.push(`${a}: present ${paths.length - gone.length} of ${paths.length}`);
    for (const g of gone) missing.push(`${a}/public/${g}`);
  }
  if (parts.length === 0) return ok(name, "no assets declared");
  if (missing.length) return fail(name, `${parts.join("; ")}; missing: ${missing.slice(0, 5).join(", ")}`);
  return ok(name, parts.join("; "));
}

/** Every page has a favicon link and a theme-color, the shared files exist, and CI installs with a frozen lockfile. */
export function checkSiteMeta(root) {
  const name = "site metadata (favicon, theme-color, og image, frozen lockfile)";
  const bad = [];
  for (const a of listApps(root)) {
    const f = join(root, "apps", a, "index.html");
    if (!existsSync(f)) continue;
    const html = readText(f);
    if (!/<link rel="icon"[^>]*href="\/favicon\.svg"/.test(html)) bad.push(`${a}: no favicon link`);
    if (!/<meta name="theme-color" content="#[0-9a-f]{6}"/.test(html)) bad.push(`${a}: no hex theme-color`);
  }
  if (!existsSync(join(root, "tools/site/favicon.svg"))) bad.push("tools/site/favicon.svg missing");
  const og = join(root, "tools/site/og-image.png");
  if (!existsSync(og)) bad.push("tools/site/og-image.png missing");
  else {
    const b = readFileSync(og);
    if (b.readUInt32BE(16) !== 1200 || b.readUInt32BE(20) !== 630) bad.push("og-image.png is not 1200x630");
  }
  const ci = join(root, ".github/workflows/ci.yml");
  if (existsSync(ci) && /--no-frozen-lockfile/.test(readText(ci))) bad.push("ci.yml installs with --no-frozen-lockfile");
  return bad.length ? fail(name, bad.join("; ")) : ok(name);
}

const SECRET_PATTERNS = [
  [/FAL_KEY\s*=\s*["']?[A-Za-z0-9:_\-]{8,}/, "FAL_KEY value"],
  [/\bsk_[A-Za-z0-9_]{16,}/, "sk_ key"],
  [/xi-api-key["']?\s*[:=]\s*["'][A-Za-z0-9_\-]{8,}["']/i, "xi-api-key value"],
];

/** Pure: scan text, return the labels that hit. */
export function scanSecrets(text) {
  return SECRET_PATTERNS.filter(([re]) => re.test(text)).map(([, label]) => label);
}

export function checkSecrets(root) {
  const name = "no tracked .env files or API-key strings";
  const files = git(root, ["ls-files", "-z"]).out.split("\0").filter(Boolean);
  const hits = [];
  for (const f of files) {
    if (/(^|\/)\.env(\.|$)/.test(f) && !/\.(example|sample|template)$/.test(f)) hits.push(`${f} (env file)`);
    const p = join(root, f);
    if (!existsSync(p) || statSync(p).size > 2_000_000 || /\.(png|jpe?g|webp|gif|mp3|ogg|woff2?)$/i.test(f)) continue;
    // Test files hold fake keys on purpose.
    if (/preflight\.test\.ts$/.test(f)) continue;
    for (const label of scanSecrets(readText(p))) hits.push(`${f} (${label})`);
  }
  return hits.length ? fail(name, hits.slice(0, 5).join(", ")) : ok(name, `${files.length} tracked files scanned`);
}

export async function runAll(root, { offline = false, validate } = {}) {
  const results = [
    checkLicense(root),
    checkKiroDir(root),
    checkApps(root),
    checkStories(root, validate),
    checkEngineDeps(root),
    checkReadmeUrls(root),
    checkBoundary(root),
    checkWriteup(root),
    checkAssets(root),
    checkSiteMeta(root),
    checkSecrets(root),
  ];
  results.push(offline ? warn("live URLs return 200", "skipped (--offline)") : await checkLiveUrls());
  results.push(offline ? warn("old GitHub Pages URL points to the new site", "skipped (--offline)") : await checkOldUrlRedirects());
  return results;
}

async function main() {
  const offline = process.argv.includes("--offline");
  const { validate } = await import(pathToFileURL(join(defaultRoot, "packages/engine/src/validate.ts")).href);
  const results = await runAll(defaultRoot, { offline, validate });
  for (const r of results) console.log(`${r.status}  ${r.name}${r.detail ? `: ${r.detail}` : ""}`);
  const count = (s) => results.filter((r) => r.status === s).length;
  console.log(`\n${count("PASS")} pass, ${count("WARN")} warn, ${count("FAIL")} fail`);
  process.exit(count("FAIL") > 0 ? 1 : 0);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch((e) => {
    console.error(e);
    process.exit(2);
  });
}
