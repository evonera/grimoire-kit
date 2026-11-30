import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// Enforces .kiro/steering/skeleton-boundary.md: the skeleton knows no genre.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIRS = ["packages/engine/src", "packages/ui/src"];
const GENRE = /hollow|horror|quiz|dungeon|exam|ghost|torch/i;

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
          if (GENRE.test(line)) hits.push(`${loc}  ${line.trim()}`);
        });
      }
    }
    expect(hits, `Genre words found:\n${hits.join("\n")}`).toEqual([]);
  });
});
