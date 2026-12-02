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
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync,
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

/** The one web font the landing page uses: IM Fell English, roman 400, latin. Copied by buildSite into fonts/. */
export const LANDING_FONTS = [
  { from: "apps/studio/node_modules/@fontsource/im-fell-english/files/im-fell-english-latin-400-normal.woff2", to: "fonts/im-fell-english-latin-400-normal.woff2" },
];

/** Landing page: plain CSS, dark, no external requests. Links are relative so any host path works. */
export function landingHtml(apps = APPS) {
  const card = (a, cls) => `      <li class="${cls}">
        <a class="card" href="${esc(a.dir)}/">
          <img src="img/${esc(a.shot)}" width="1280" height="800" alt="${esc(a.alt ?? `Title screen of ${a.name}`)}" loading="lazy" />
          <span class="text">
            <span class="name">${esc(a.name)}</span>
            <span class="blurb">${esc(a.blurb)}</span>${cls === "lead" ? `
            <span class="go">Open the Studio</span>` : ""}
          </span>
        </a>
      </li>`;
  const cards = apps.map((a, i) => card(a, i === 0 ? "lead" : "game")).join("\n");
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Grimoire Kit: three apps, one engine</title>
    <meta name="description" content="Kiroween 2026, Skeleton Crew: one engine, three apps. The Studio, The Hollow and Exam Dungeon are built on Grimoire Kit, a zero-dependency story engine skeleton." />
    <!-- theme-color stays hex: not every browser accepts oklch() here. It equals --bg below (a test checks). -->
    <meta name="theme-color" content="#0b0f1a" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="Grimoire Kit: three apps, one engine" />
    <meta property="og:description" content="One engine, three apps: a no-code story Studio and two games, The Hollow and Exam Dungeon." />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <style>
      /* "Ink and candle" tokens, the same values as the Studio's dark theme. */
      @font-face { font-family: "IM Fell English"; font-style: normal; font-weight: 400; font-display: swap; src: url(${LANDING_FONTS[0].to}) format("woff2"); }
      :root {
        color-scheme: dark;
        --bg: oklch(0.17 0.025 268); --fg: oklch(0.93 0.02 85); --card: oklch(0.205 0.028 268);
        --muted: oklch(0.72 0.03 265); --gold: oklch(0.80 0.13 82); --gold-fg: oklch(0.19 0.03 268);
        --line: oklch(0.93 0.02 85 / 12%); --radius: 8px;
        --display: "IM Fell English", Baskerville, Garamond, Georgia, serif;
      }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; background: var(--bg); color: var(--fg); font: 1rem/1.55 system-ui, sans-serif; }
      main { max-width: 64rem; margin: 0 auto; padding: 3.5rem 1.25rem 2.5rem; }
      .hero { max-width: 40rem; margin: 0 0 3rem; animation: rise 400ms ease-out both; }
      h1 { font: 400 clamp(2.75rem, 7vw, 4.5rem)/1 var(--display); margin: 0 0 .75rem; letter-spacing: -0.01em; }
      p { margin: 0 0 1.25rem; color: var(--muted); }
      p.tag { color: var(--fg); margin-bottom: 1rem; }
      .cta { display: flex; flex-wrap: wrap; gap: .75rem; }
      .btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 1.1rem; border-radius: 6px; font-weight: 600; text-decoration: none; border: 1px solid var(--line); color: var(--fg); }
      .btn.primary { background: var(--gold); color: var(--gold-fg); border-color: transparent; }
      .btn:hover { border-color: var(--gold); }
      ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.25rem; grid-template-columns: 1fr 1fr; }
      li.lead { grid-column: 1 / -1; }
      .card { display: grid; grid-template-rows: auto 1fr; height: 100%; color: inherit; text-decoration: none; background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; }
      li.lead .card { grid-template-rows: none; grid-template-columns: 3fr 2fr; }
      .card:hover, .card:focus-visible, .btn:focus-visible { border-color: var(--gold); }
      .card:focus-visible, .btn:focus-visible, footer a:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
      img { display: block; width: 100%; height: auto; }
      .text { display: block; padding: .9rem 1.1rem 1.1rem; }
      li.lead .text { align-self: start; padding: 1.75rem 1.75rem 1.5rem; }
      .go { display: inline-block; margin-top: 1rem; color: var(--gold); font-weight: 600; }
      .name { display: block; font: 400 1.5rem/1.2 var(--display); margin-bottom: .25rem; }
      li.lead .name { font-size: 2rem; }
      .blurb { display: block; color: var(--muted); }
      footer { margin-top: 2.5rem; color: var(--muted); font-size: .875rem; }
      footer a { color: var(--gold); display: inline-flex; align-items: center; min-height: 44px; padding: 0 .25rem; margin-left: -.25rem; }
      @keyframes rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
      @media (max-width: 40rem) { ul { grid-template-columns: 1fr; } li.lead .card { grid-template-columns: 1fr; } li.lead .text { padding: .9rem 1.1rem 1.1rem; } }
      @media (prefers-reduced-motion: reduce) { .hero { animation: none; } }
    </style>
  </head>
  <body>
    <main>
      <header class="hero">
        <h1>Grimoire Kit</h1>
        <p class="tag">Kiroween 2026, Skeleton Crew: one engine, three apps</p>
        <p class="lede">A zero-dependency story engine skeleton, shown with an editor (the Studio) and two games built on it, The Hollow and Exam Dungeon. Pick one to play, or make your own.</p>
        <p class="cta"><a class="btn primary" href="studio/">Open the Studio</a><a class="btn" href="the-hollow/">Play The Hollow</a></p>
      </header>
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
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:oklch(0.17 0.025 268);color:oklch(0.93 0.02 85);font:1rem/1.5 system-ui,sans-serif}a{color:oklch(0.80 0.13 82)}</style></head>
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

/** Copy the landing page's font files. Throws, naming the missing file, instead of shipping a page without them. */
export function copyFonts(root, staging) {
  for (const f of LANDING_FONTS) {
    const src = join(root, f.from);
    if (!existsSync(src)) throw new Error(`Missing font ${f.from}. Run pnpm install first.`);
    mkdirSync(dirname(join(staging, f.to)), { recursive: true });
    cpSync(src, join(staging, f.to));
  }
}

/** Shared files at the site root: the favicon and the social image. */
export const SITE_ASSETS = [
  { from: "tools/site/favicon.svg", to: "favicon.svg" },
  { from: "tools/site/og-image.png", to: "og-image.png" },
];
/** Pages that get og:url and og:image. Not /studio/preview. */
export const PAGES = [{ path: "" }, ...APPS.map((a) => ({ path: a.dir }))];
export const OG_IMAGE_SIZE = { width: 1200, height: 630 };

/** Add the tags that need an absolute URL (og:url, og:image, twitter:image) before </head>. */
export function injectMeta(html, siteUrl, path) {
  const base = String(siteUrl).replace(/\/+$/, "");
  const url = `${base}/${path ? `${path}/` : ""}`;
  const tags = [
    ["property", "og:url", url],
    ["property", "og:image", `${base}/og-image.png`],
    ["property", "og:image:width", OG_IMAGE_SIZE.width],
    ["property", "og:image:height", OG_IMAGE_SIZE.height],
    ["name", "twitter:image", `${base}/og-image.png`],
  ].map(([k, n, v]) => `    <meta ${k}="${n}" content="${esc(String(v))}" />`).join("\n");
  if (!html.includes("</head>")) throw new Error(`No </head> to add meta tags to (${path || "/"})`);
  return html.replace("</head>", `${tags}\n  </head>`);
}

/** Build every app with its base path, plus the landing page and 404, into `staging`. */
export function buildSite(root, staging, repoBase, siteUrl = SITE_URL) {
  // The Studio's "Export as playable HTML" embeds this build, and it is not committed. Build it first so it is never missing or stale.
  console.log("Building the Studio's export player");
  run("pnpm", ["-F", "studio", "build:player"], { cwd: root, stdio: "inherit" });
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
  copyFonts(root, staging);
  writeFileSync(join(staging, "index.html"), landingHtml());
  writeFileSync(join(staging, "404.html"), notFoundHtml(repoBase));
  writeFileSync(join(staging, ".nojekyll"), "");
  for (const a of SITE_ASSETS) cpSync(join(root, a.from), join(staging, a.to));
  for (const { path } of PAGES) {
    const file = join(staging, path, "index.html");
    writeFileSync(file, injectMeta(readFileSync(file, "utf8"), siteUrl, path));
  }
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
