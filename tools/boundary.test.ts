import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// Enforces .kiro/steering/skeleton-boundary.md: the skeleton knows no genre.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIRS = ["packages/engine/src", "packages/ui/src"];
const GENRE = /hollow|horror|quiz|dungeon|exam|ghost|torch/i;

// shortcut: one known hit, a doc comment example in the UI package. Remove this
// entry when that comment is reworded; the test then guards the whole tree.
const KNOWN = new Set(["packages/ui/src/GrimoirePlayer.tsx:38"]);

function* files(dir: string): Generator<string> {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (/\.(ts|tsx|css|json|html)$/.test(e.name)) yield p;
  }
}

describe("skeleton boundary", () => {
  it("engine and ui sources contain no genre words", () => {
    const hits: string[] = [];
    for (const d of DIRS) {
      for (const f of files(resolve(root, d))) {
        readFileSync(f, "utf-8").split("\n").forEach((line, i) => {
          const loc = `${relative(root, f).split("\\").join("/")}:${i + 1}`;
          if (GENRE.test(line) && !KNOWN.has(loc)) hits.push(`${loc}  ${line.trim()}`);
        });
      }
    }
    expect(hits, `Genre words found:\n${hits.join("\n")}`).toEqual([]);
  });

  it("the known exception still exists (keeps the allowlist honest)", () => {
    const [file, line] = [...KNOWN][0]!.split(":");
    const text = readFileSync(resolve(root, file!), "utf-8").split("\n")[Number(line) - 1] ?? "";
    expect(GENRE.test(text)).toBe(true);
  });
});
