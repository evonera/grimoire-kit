import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { validate } from "../src/validate.ts";
import { stats } from "../src/stats.ts";
import { create } from "../src/interpreter.ts";
import type { Story, Event } from "../src/types.ts";

const here = dirname(fileURLToPath(import.meta.url));
const story = JSON.parse(
  readFileSync(join(here, "../../../apps/the-hollow/story.json"), "utf-8"),
) as Story;

/** Step until the engine offers choices or an ending. */
function advance(e: ReturnType<typeof create>): Event | undefined {
  for (let i = 0; i < 50; i++) {
    for (const ev of e.step()) {
      if (ev.type === "choices" || ev.type === "ending") return ev;
    }
  }
  return undefined;
}

/** Secret ending: learn the name, take the key and locket, set both on the table. */
export const SECRET_PATH = [
  "Walk around to the garden",
  "Kneel at the old well",
  "Lean in and listen",
  "Pick up the brass key",
  "Climb the stairs",
  "Open the nursery door",
  "Look in the cradle",
  "Take the locket",
  "Back to the landing",
  "Go back down",
  "Unlock the cellar door",
  "Go down to the dinner table",
  "Set the locket on the plate and say her name",
];

describe("The Hollow story", () => {
  it("validates with zero diagnostics", () => {
    expect(validate(story)).toEqual([]);
  });

  it("has at least 24 nodes and 5 endings, including all four kinds", () => {
    const s = stats(story);
    expect(s.nodeCount).toBeGreaterThanOrEqual(24);
    expect(s.endingCount).toBeGreaterThanOrEqual(5);
    const kinds = new Set(
      Object.values(story.nodes).flatMap((n) => (n.ending?.kind ? [n.ending.kind] : [])),
    );
    for (const k of ["good", "bad", "neutral", "secret"]) expect(kinds).toContain(k);
  });

  it("every ending is reachable from the start", () => {
    const seen = new Set<string>([story.meta.start]);
    const queue = [story.meta.start];
    while (queue.length) {
      const n = story.nodes[queue.shift()!]!;
      for (const t of [...(n.next ? [n.next] : []), ...(n.choices ?? []).map((c) => c.go)]) {
        if (!seen.has(t)) { seen.add(t); queue.push(t); }
      }
    }
    const endings = Object.entries(story.nodes).filter(([, n]) => n.ending).map(([id]) => id);
    for (const id of endings) expect(seen.has(id)).toBe(true);
  });

  it("a seeded random player reaches an ending within 300 steps (100 runs)", () => {
    fc.assert(
      fc.property(fc.array(fc.nat(), { minLength: 300, maxLength: 300 }), (picks) => {
        const e = create(story);
        for (let i = 0; i < 300; i++) {
          const ev = advance(e);
          if (ev?.type === "ending") return true;
          if (ev?.type !== "choices") return false;
          e.choose(picks[i]! % ev.choices.length);
        }
        return false;
      }),
      { numRuns: 100, seed: 1234 },
    );
  }, 30000);

  it("the scripted path reaches the secret ending", () => {
    const e = create(story);
    for (const text of SECRET_PATH) {
      const ev = advance(e);
      expect(ev?.type).toBe("choices");
      const idx = (ev as Extract<Event, { type: "choices" }>).choices.findIndex((c) => c.text === text);
      expect(idx, `choice "${text}" missing at ${e.state.nodeId}`).toBeGreaterThanOrEqual(0);
      e.choose(idx);
    }
    const last = advance(e);
    expect(last?.type).toBe("ending");
    expect((last as Extract<Event, { type: "ending" }>).ending.kind).toBe("secret");
  });

  it("the secret choice is hidden without the locket", () => {
    const e = create(story);
    e.start({ nodeId: "cellar_table", vars: { heard_name: true } });
    const ev = advance(e) as Extract<Event, { type: "choices" }>;
    expect(ev.choices.map((c) => c.text)).not.toContain(SECRET_PATH.at(-1));
  });
});
