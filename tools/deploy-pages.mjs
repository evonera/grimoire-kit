#!/usr/bin/env node
// The site now lives on Cloudflare Pages (tools/deploy-cloudflare.mjs). This
// script publishes only small redirect pages to the gh-pages branch, so the old
// GitHub Pages links (/grimoire-kit/, /grimoire-kit/the-hollow/, ...) send
// people to the new host. No CI, no force push.
//   node tools/deploy-pages.mjs [--dry-run] [--allow-dirty] [--repo-base /grimoire-kit] [--to https://...] [--keep]
// It also exports the shared site assembly (APPS, buildSite, landing page) used
// by deploy-cloudflare.mjs. Zero npm dependencies: node built-ins plus git and pnpm.
import { execFileSync } from "node:child_process";
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_URL } from "./site-url.mjs";

// Order is the order of the cards on the landing page. `alt` describes the card image (default: "Title screen of <name>").
export const APPS = [
  { dir: "studio", name: "Grimoire Studio", blurb: "Make your own story game, no code. Edit, play and export in the browser.", shot: "studio-home.png", alt: "Grimoire Studio home screen with story templates" },
  { dir: "the-hollow", name: "The Hollow", blurb: "A five-minute horror story. Seven endings.", shot: "hollow-title-1280x800.png" },
  { dir: "exam-dungeon", name: "Exam Dungeon", blurb: "A quiz crawl. One question per room.", shot: "dungeon-title-1280x800.png" },
];

/** "/grimoire-kit" + "the-hollow" -> "/grimoire-kit/the-hollow/". An empty repo base gives "/the-hollow/". */
export function appBase(repoBase, dir) {
  const clean = String(repoBase).replace(/^\/+|\/+$/g, "");
  return `/${clean ? `${clean}/` : ""}${dir}/`;
}

export function parseArgs(argv) {
  const opts = { dryRun: false, allowDirty: false, keep: false, repoBase: "/grimoire-kit", to: SITE_URL };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--allow-dirty") opts.allowDirty = true;
    else if (a === "--keep") opts.keep = true;
    else if (a === "--repo-base") {
      const v = argv[++i];
      if (v === undefined) throw new Error("--repo-base needs a value");
      opts.repoBase = v;
    } else if (a === "--to") {
      const v = argv[++i];
      if (!v || !/^https:\/\/[^\s"'<>]+$/.test(v)) throw new Error("--to needs an https URL");
      opts.to = v;
    } else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

/** `git status --porcelain` lines that touch apps/ or packages/. */
export function dirtyPaths(porcelain) {
  return porcelain
    .split("\n")
    .filter(Boolean)
    .map((l) => l.slice(3))
    .filter((p) => /^(apps|packages)\//.test(p.replace(/^"/, "")));
}

export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Landing page: plain CSS, dark, no external requests. Links are relative so any host path works. */
export function landingHtml(apps = APPS) {
  const cards = apps
    .map(
      (a) => `      <li>
        <a class="card" href="${esc(a.dir)}/">
          <img src="img/${esc(a.shot)}" width="1280" height="800" alt="${esc(a.alt ?? `Title screen of ${a.name}`)}" loading="lazy" />
          <span class="name">${esc(a.name)}</span>
          <span class="blurb">${esc(a.blurb)}</span>
        </a>
      </li>`,
    )
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Grimoire Kit: three apps, one engine</title>
    <meta name="description" content="Kiroween 2026, Skeleton Crew: one engine, three apps. The Studio, The Hollow and Exam Dungeon are built on Grimoire Kit, a zero-dependency story engine skeleton." />
    <meta name="theme-color" content="#0d0f1a" />
    <style>
      :root { color-scheme: dark; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; background: #0d0f1a; color: #e8e6f0; font: 1rem/1.5 system-ui, sans-serif; }
      main { max-width: 60rem; margin: 0 auto; padding: 2.5rem 1.25rem; }
      h1 { font: 2rem/1.2 Baskerville, Garamond, Georgia, serif; margin: 0 0 .5rem; }
      p { margin: 0 0 2rem; color: #b9b6c9; }
      p.tag { margin: 0 0 .75rem; color: #c9a6ff; font-weight: 600; }
      ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.5rem; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr)); }
      .card { display: block; color: inherit; text-decoration: none; background: #171a2b; border: 1px solid #2a2e48; border-radius: .5rem; overflow: hidden; }
      .card:hover, .card:focus-visible { border-color: #c9a6ff; }
      .card:focus-visible { outline: 3px solid #c9a6ff; outline-offset: 2px; }
      img { display: block; width: 100%; height: auto; }
      .name { display: block; padding: .75rem 1rem 0; font-size: 1.25rem; font-weight: 600; }
      .blurb { display: block; padding: 0 1rem 1rem; color: #b9b6c9; }
      footer { margin-top: 2rem; color: #8f8ca3; font-size: .875rem; }
      footer a { color: #c9a6ff; }
    </style>
  </head>
  <body>
    <main>
      <h1>Grimoire Kit</h1>
      <p class="tag">Kiroween 2026, Skeleton Crew: one engine, three apps</p>
      <p>A zero-dependency story engine skeleton, shown with an editor (the Studio) and two games built on it, The Hollow and Exam Dungeon. Pick one to play, or make your own.</p>
      <ul>
${cards}
      </ul>
      <footer><a href="https://github.com/evonera/grimoire-kit">Source on GitHub</a></footer>
    </main>
  </body>
</html>
`;
}

/** The apps have no routes, so any unknown path goes back to the landing page. */
export function notFoundHtml(repoBase = "/grimoire-kit") {
  const clean = String(repoBase).replace(/^\/+|\/+$/g, "");
  const home = `/${clean ? `${clean}/` : ""}`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8" /><meta http-equiv="refresh" content="0; url=${esc(home)}" /><title>Not found</title></head>
<body><p>Page not found. <a href="${esc(home)}">Go to the start page</a>.</p></body></html>
`;
}

export function listFiles(root) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      if (name === ".git") continue;
      const p = join(d, name);
      const s = statSync(p);
      if (s.isDirectory()) walk(p);
      else out.push({ path: relative(root, p).split("\\").join("/"), size: s.size });
    }
  };
  walk(root);
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/** One page that sends a visitor from an old GitHub Pages path to the same path on the new host. */
export function redirectHtml(target) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="refresh" content="0; url=${esc(target)}" /><link rel="canonical" href="${esc(target)}" /><title>Grimoire Kit has moved</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d0f1a;color:#e8e6f0;font:1rem/1.5 system-ui,sans-serif}a{color:#c9a6ff}</style></head>
<body><p>Grimoire Kit has moved. <a href="${esc(target)}">Continue to ${esc(target)}</a>.</p></body></html>
`;
}

/** Map of staged file path to HTML: the root, one page per app, and a 404 that goes to the new root. */
export function redirectFiles(siteUrl = SITE_URL, apps = APPS) {
  const base = String(siteUrl).replace(/\/+$/, "");
  const files = { "index.html": redirectHtml(`${base}/`), "404.html": redirectHtml(`${base}/`), ".nojekyll": "" };
  for (const a of apps) files[`${a.dir}/index.html`] = redirectHtml(`${base}/${a.dir}/`);
  return files;
}

export const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { encoding: "utf-8", stdio: ["ignore", "pipe", "inherit"], ...opts });

/** Build every app with its base path, plus the landing page and 404, into `staging`. */
export function buildSite(root, staging, repoBase) {
  for (const a of APPS) {
    const base = appBase(repoBase, a.dir);
    console.log(`Building ${a.dir} with base ${base}`);
    run("pnpm", ["exec", "vite", "build", `--base=${base}`, "--outDir", join(staging, a.dir), "--emptyOutDir"], {
      cwd: join(root, "apps", a.dir),
      stdio: "inherit",
    });
  }
  mkdirSync(join(staging, "img"), { recursive: true });
  for (const a of APPS) cpSync(join(root, "docs/screenshots", a.shot), join(staging, "img", a.shot));
  writeFileSync(join(staging, "index.html"), landingHtml());
  writeFileSync(join(staging, "404.html"), notFoundHtml(repoBase));
  writeFileSync(join(staging, ".nojekyll"), "");
}

function publish(root, staging) {
  const remote = run("git", ["remote", "get-url", "origin"], { cwd: root }).trim();
  const work = mkdtempSync(join(process.env.KIROCREW_SCRATCH || tmpdir(), "gh-pages-"));
  const git = (...args) => run("git", args, { cwd: work });
  git("init", "-q");
  git("remote", "add", "origin", remote);
  const sha = (() => {
    try { return run("git", ["rev-parse", "--short", "HEAD"], { cwd: root }).trim(); } catch { return "unknown"; }
  })();
  const message = `Publish demo from ${sha}`;
  const wipe = () => {
    for (const n of readdirSync(work)) if (n !== ".git") rmSync(join(work, n), { recursive: true, force: true });
    cpSync(staging, work, { recursive: true });
    git("add", "-A");
  };
  const exists = run("git", ["ls-remote", "--heads", remote, "gh-pages"], { cwd: root }).trim() !== "";
  if (exists) {
    git("fetch", "-q", "origin", "gh-pages");
    git("checkout", "-q", "-B", "gh-pages", "origin/gh-pages");
  } else git("checkout", "-q", "--orphan", "gh-pages");
  wipe();
  const commit = () => git("-c", "user.name=grimoire-deploy", "-c", "user.email=deploy@users.noreply.github.com", "commit", "-q", "--allow-empty", "-m", message);
  commit();
  for (let attempt = 0; ; attempt++) {
    try {
      git("push", "origin", "gh-pages:refs/heads/gh-pages");
      break;
    } catch (e) {
      if (attempt >= 2) throw e;
      // Rejected: put our tree on top of the new remote tip. Never force.
      git("fetch", "-q", "origin", "gh-pages");
      git("reset", "-q", "--soft", "origin/gh-pages");
      wipe();
      commit();
    }
  }
  rmSync(work, { recursive: true, force: true });
  console.log("Pushed gh-pages.");
}

export function main(argv) {
  const opts = parseArgs(argv);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  if (!opts.allowDirty) {
    const dirty = dirtyPaths(run("git", ["status", "--porcelain"], { cwd: root }));
    if (dirty.length) {
      console.error(`Uncommitted changes in apps/ or packages/ (use --allow-dirty):\n${dirty.join("\n")}`);
      process.exit(1);
    }
  }
  const staging = mkdtempSync(join(process.env.KIROCREW_SCRATCH || tmpdir(), "pages-redirect-"));
  try {
    console.log(`Redirecting ${opts.repoBase}/ to ${opts.to}`);
    for (const [rel, text] of Object.entries(redirectFiles(opts.to))) {
      mkdirSync(dirname(join(staging, rel)), { recursive: true });
      writeFileSync(join(staging, rel), text);
    }
    const files = listFiles(staging);
    for (const f of files) console.log(`${formatSize(f.size).padStart(10)}  ${f.path}`);
    console.log(`${files.length} files, ${formatSize(files.reduce((n, f) => n + f.size, 0))} total`);
    if (opts.dryRun) {
      console.log(`Dry run: nothing pushed.${opts.keep ? ` Staging kept at ${staging}` : ""}`);
      return;
    }
    publish(root, staging);
  } finally {
    if (!(opts.keep && existsSync(staging))) rmSync(staging, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message || e); process.exit(1); }
}
