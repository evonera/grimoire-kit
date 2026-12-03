#!/usr/bin/env node
/**
 * tools/create-app.mjs
 * Usage: pnpm create-app <name> [--dir <apps-dir>]
 * Creates apps/<name>/ from a built-in minimal template: a 4-node starter
 * story plus a Vite + React shell around @grimoire/ui. Node built-ins only.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const NAME_RE = /^[a-z][a-z0-9-]*$/;

/** Returns an error message, or null when the name is acceptable. */
export function validateName(name) {
  if (typeof name !== "string" || !NAME_RE.test(name)) {
    return `Invalid app name "${name ?? ""}": use lowercase letters, digits and dashes, starting with a letter (${NAME_RE}).`;
  }
  return null;
}

const j = (o) => JSON.stringify(o, null, 2) + "\n";

export function packageJson(name) {
  return j({
    name,
    version: "0.1.0",
    description: `${name}: an app built on Grimoire Kit.`,
    type: "module",
    private: true,
    scripts: {
      dev: "vite",
      build: "tsc --noEmit && vite build",
      preview: "vite preview",
    },
    dependencies: {
      "@grimoire/engine": "workspace:*",
      "@grimoire/ui": "workspace:*",
      react: "^19.0.0",
      "react-dom": "^19.0.0",
    },
    devDependencies: {
      "@types/react": "^19.0.0",
      "@types/react-dom": "^19.0.0",
      "@vitejs/plugin-react": "^4.3.4",
      typescript: "^5.9.3",
      vite: "^6.0.0",
    },
  });
}

export function indexHtml(name) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${name}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;
}

export function viteConfig() {
  return `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});
`;
}

export function tsconfig() {
  return j({
    compilerOptions: {
      target: "ES2022",
      module: "ESNext",
      moduleResolution: "bundler",
      lib: ["ES2022", "DOM", "DOM.Iterable"],
      jsx: "react-jsx",
      strict: true,
      noUncheckedIndexedAccess: true,
      noEmit: true,
      allowImportingTsExtensions: true,
      resolveJsonModule: true,
      isolatedModules: true,
      skipLibCheck: true,
    },
    include: ["src"],
  });
}

export function mainTsx() {
  return `import React from "react";
import { createRoot } from "react-dom/client";
import { GrimoirePlayer } from "@grimoire/ui";
import "@grimoire/ui/theme.css";
import "./theme.css";
import story from "../story.json";
import type { Story } from "@grimoire/engine";

/** Colours and font for the player. Change these to restyle the app. */
const theme = {
  "--gk-bg": "#14161f",
  "--gk-text": "#e6e2d3",
  "--gk-accent": "#5fa8d3",
  "--gk-panel": "rgba(8, 10, 18, 0.88)",
  "--gk-choice-bg": "rgba(95, 168, 211, 0.12)",
  "--gk-choice-text": "#e6e2d3",
  "--gk-font": "system-ui, sans-serif",
};

const root = document.getElementById("root");
if (!root) throw new Error("No #root element found");

createRoot(root).render(
  <React.StrictMode>
    <GrimoirePlayer story={story as Story} theme={theme} autoStart assetBase="/" />
  </React.StrictMode>,
);
`;
}

export function themeCss() {
  return `/* App-specific styles. The player's own styles come from @grimoire/ui/theme.css. */
body {
  margin: 0;
}
`;
}

export function starterStory(name) {
  return j({
    $schema: "../../packages/engine/schema/story.schema.json",
    meta: {
      title: name,
      author: "You",
      description: "A starter story: an opening, one choice, two endings.",
      version: 1,
      start: "start",
    },
    // validate() reads Object.keys(variables), so keep this key even when empty.
    variables: {},
    nodes: {
      start: {
        lines: [{ text: "You walk until the road splits in two." }],
        next: "fork",
      },
      fork: {
        lines: [{ text: "Which way?" }],
        choices: [
          { text: "Go left", go: "left" },
          { text: "Go right", go: "right" },
        ],
      },
      left: {
        lines: [{ text: "The left path leads home." }],
        ending: { title: "The way home", kind: "good" },
      },
      right: {
        lines: [{ text: "The right path leads nowhere." }],
        ending: { title: "Lost in the dark", kind: "bad" },
      },
    },
  });
}

/** Pure: map of relative file path to contents. */
export function templateFiles(name) {
  return {
    "package.json": packageJson(name),
    "index.html": indexHtml(name),
    "vite.config.ts": viteConfig(),
    "tsconfig.json": tsconfig(),
    "story.json": starterStory(name),
    "src/main.tsx": mainTsx(),
    "src/theme.css": themeCss(),
  };
}

/** Writes the template to <appsDir>/<name>. Throws on a bad name or an existing folder. */
export function createApp(name, appsDir) {
  const bad = validateName(name);
  if (bad) throw new Error(bad);
  const target = join(appsDir, name);
  if (existsSync(target)) throw new Error(`${target} already exists.`);
  for (const [rel, text] of Object.entries(templateFiles(name))) {
    const file = join(target, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  return target;
}

function main() {
  const args = process.argv.slice(2);
  const di = args.indexOf("--dir");
  let appsDir = resolve(dirname(fileURLToPath(import.meta.url)), "../apps");
  if (di !== -1) {
    const v = args[di + 1];
    if (!v) {
      console.error("--dir needs a path.");
      process.exit(2);
    }
    appsDir = resolve(v);
    args.splice(di, 2);
  }
  const name = args[0];
  if (!name) {
    console.error("Usage: pnpm create-app <name>");
    process.exit(2);
  }
  try {
    createApp(name, appsDir);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  console.log(`Created apps/${name}. Next:
  pnpm install
  pnpm --filter ${name} dev
  pnpm validate`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
