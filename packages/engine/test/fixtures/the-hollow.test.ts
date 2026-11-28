import { describe, expect, it } from "vitest";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { validate } from "../../src/validate.ts";
import { create } from "../../src/interpreter.ts";
import type { Story } from "../../src/types.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const storyPath = join(__dirname, "../../../../apps/the-hollow/story.json");

async function loadHollow(): Promise<Story> {
  const raw = await readFile(storyPath, "utf-8");
  return JSON.parse(raw) as Story;
}

describe("apps/the-hollow/story.json", () => {
  it("loads and parses without error", async () => {
    const story = await loadHollow();
    expect(story.meta.title).toBe("The Hollow");
  });

  it("validates with zero diagnostics", async () => {
    const story = await loadHollow();
    const diags = validate(story);
    const errors = diags.filter((d) => d.severity === "error");
    if (errors.length > 0) {
      console.error("Validation errors:", errors);
    }
    // The Hollow is the reference story; it must have no errors.
    expect(errors).toHaveLength(0);
    // It should also have no warnings.
    expect(diags).toHaveLength(0);
  });

  it("can be played to an ending", async () => {
    const story = await loadHollow();
    const e = create(story);
    let steps = 0;
    let ended = false;
    outer: for (let i = 0; i < 100; i++) {
      const events = e.step();
      steps++;
      for (const ev of events) {
        if (ev.type === "ending") { ended = true; break outer; }
        if (ev.type === "choices") {
          // Always pick the last visible choice (non-first to exercise more paths)
          const idx = ev.choices.length - 1;
          e.choose(idx);
          break;
        }
      }
    }
    expect(ended).toBe(true);
  });
});
