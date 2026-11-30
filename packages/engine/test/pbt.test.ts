/**
 * Property-based tests for the Grimoire Kit engine.
 * All 7 properties from the design doc, 100 runs each.
 * On failure fast-check prints the seed; if a shrunk counterexample appears,
 * save it as JSON under test/fixtures/ before fixing.
 */
import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { create, MAX_HISTORY } from "../src/interpreter.ts";
import { validate } from "../src/validate.ts";
import { stats } from "../src/stats.ts";
import type { Story, Node, Event, Snapshot } from "../src/types.ts";
import Ajv2020 from "ajv/dist/2020";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(__dirname, "../schema/story.schema.json");
const ajv = new Ajv2020({ strict: false, allErrors: true });
const schema = JSON.parse(readFileSync(schemaPath, "utf-8")) as object;
const schemaValidate = ajv.compile(schema);

// ─── Story generator (valid by construction) ──────────────────────────────────

/**
 * Shapes: start (choices) -> chain of 0-3 middle nodes (next) -> ending.
 * Path B of the start node jumps straight to the ending, carrying an
 * `add` effect that can overflow the declared range (clamped at runtime).
 * Some choices carry an `if` on the numeric variable.
 */
const storyArb: fc.Arbitrary<Story> = fc.record({
  middleNodes: fc.integer({ min: 0, max: 3 }),
  linesPerNode: fc.integer({ min: 1, max: 3 }),
  addValue: fc.integer({ min: -20, max: 20 }),
  conditionOnB: fc.boolean(),
  initialScore: fc.integer({ min: 0, max: 10 }),
}).map(({ middleNodes, linesPerNode, addValue, conditionOnB, initialScore }) => {
  const ids = ["node_a", "node_b", "node_c"].slice(0, middleNodes);
  const allIds = ["start", ...ids, "the_end"];

  const makeLines = (label: string) =>
    Array.from({ length: linesPerNode }, (_, i) => ({
      text: `${label} line ${i + 1}.`,
    }));

  const conditionB: { var: "score"; op: ">"; value: 3 } | undefined = conditionOnB
    ? { var: "score", op: ">", value: 3 }
    : undefined;

  const nodes: Record<string, Node> = {
    start: {
      lines: makeLines("start"),
      choices: [
        { text: "Path A", go: allIds[1] ?? "the_end" },
        {
          text: "Path B",
          go: "the_end",
          effects: [{ op: "add", var: "score", value: addValue }],
          ...(conditionB ? { if: conditionB } : {}),
        },
      ],
    },
    the_end: {
      lines: makeLines("ending"),
      ending: { title: "The End", kind: "neutral" },
    },
  };
  for (let i = 0; i < ids.length; i++) {
    nodes[ids[i]!] = {
      lines: makeLines(ids[i]!),
      next: allIds[i + 2] ?? "the_end",
    };
  }

  return {
    meta: { title: "Generated", start: "start", version: 1 as const },
    variables: {
      score: { type: "number" as const, initial: initialScore, min: 0, max: 10 },
    },
    nodes,
  } satisfies Story;
});

/** Stories the validator accepts (zero errors). */
const validStoryArb = storyArb.filter(
  (s) => validate(s).filter((d) => d.severity === "error").length === 0,
);

/** Sequence of choice picks for a playthrough. */
const picksArb = fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 0, maxLength: 12 });

// ─── Playthrough driver ───────────────────────────────────────────────────────

interface PlayResult {
  events: Event[];
  ended: boolean;
}

/**
 * Drive the engine: step, and choose whenever choices surface.
 * `picks[t] % len` selects the visible choice.
 */
function play(story: Story, picks: number[], maxSteps = 300): PlayResult {
  const e = create(story);
  const events: Event[] = [];
  let t = 0;
  for (let i = 0; i < maxSteps; i++) {
    if (e.state.ended) break;
    const evs = e.step();
    events.push(...evs);
    let handled = false;
    for (const ev of evs) {
      if (ev.type === "ending") return { events, ended: true };
      if (ev.type === "choices" && !handled) {
        handled = true;
        const pick = picks[t] ?? 0;
        t += 1;
        const idx = ev.choices.length > 0 ? pick % ev.choices.length : 0;
        events.push(...e.choose(idx));
      }
    }
  }
  return { events, ended: e.state.ended };
}

/** Drive n state-changing calls; returns history length delta. */
function driveCalls(
  e: ReturnType<typeof create>,
  picks: number[],
  calls: number,
): number {
  const h0 = e.state.history.length;
  let t = 0;
  for (let i = 0; i < calls; i++) {
    if (e.state.ended) break;
    const evs = e.step();
    const ch = evs.find((ev) => ev.type === "choices");
    if (ch?.type === "choices") {
      const pick = picks[t] ?? 0;
      t += 1;
      const idx = ch.choices.length > 0 ? pick % ch.choices.length : 0;
      e.choose(idx);
    }
  }
  return e.state.history.length - h0;
}

// ─── Properties ──────────────────────────────────────────────────────────────

describe("Property 1 — validator soundness", () => {
  it("a story validate() accepts always plays to an ending with defined state", () => {
    fc.assert(
      fc.property(validStoryArb, picksArb, (story, picks) => {
        // The generator itself must produce error-free stories
        expect(validate(story).filter((d) => d.severity === "error")).toHaveLength(0);

        const e = create(story);
        const events: Event[] = [];
        let t = 0;
        let sawEnding = false;
        for (let i = 0; i < 300; i++) {
          // State is always defined: node exists, vars have declared types
          expect(story.nodes[e.state.nodeId]).toBeDefined();
          for (const [id, v] of Object.entries(e.state.vars)) {
            const def = story.variables[id];
            if (def === undefined) throw new Error(`undefined variable "${id}" in state`);
            expect(typeof v).toBe(def.type);
          }
          if (e.state.ended) break;
          const evs = e.step();
          events.push(...evs);
          for (const ev of evs) {
            if (ev.type === "diagnostic") throw new Error(`diagnostic event: ${ev.diagnostic.message}`);
            if (ev.type === "ending") { sawEnding = true; }
            if (ev.type === "choices") {
              const pick = picks[t] ?? 0;
              t += 1;
              const idx = ev.choices.length > 0 ? pick % ev.choices.length : 0;
              events.push(...e.choose(idx));
              break;
            }
          }
          if (sawEnding) break;
        }
        expect(sawEnding).toBe(true);
      }),
      { numRuns: 100 },
    );
  }, 30_000);
});

describe("Property 2 — save/load round-trip", () => {
  it("load(save(s)) deep-equals s at any point", () => {
    fc.assert(
      fc.property(validStoryArb, picksArb, fc.integer({ min: 0, max: 6 }), (story, picks, first) => {
        const e = create(story);
        driveCalls(e, picks, first);
        const snapStr = JSON.stringify(e.save());
        driveCalls(e, picks, 3);
        e.load(JSON.parse(snapStr) as Snapshot);
        expect(JSON.stringify(e.save())).toBe(snapStr);
      }),
      { numRuns: 100 },
    );
  });
});

describe("Property 3 — rollback exactness", () => {
  it("after k calls (k within MAX_HISTORY), rollback(k) restores the state before those calls", () => {
    fc.assert(
      fc.property(validStoryArb, picksArb, fc.integer({ min: 1, max: 8 }), (story, picks, k) => {
        const e = create(story);
        const before = JSON.stringify(e.save());
        const delta = driveCalls(e, picks, k);
        expect(delta).toBeLessThanOrEqual(MAX_HISTORY);
        e.rollback(delta);
        expect(JSON.stringify(e.save())).toBe(before);
      }),
      { numRuns: 100 },
    );
  });
});

describe("Property 4 — range invariant", () => {
  it("numeric vars stay within min/max after any effects sequence", () => {
    fc.assert(
      fc.property(validStoryArb, picksArb, (story, picks) => {
        const e = create(story);
        const def = story.variables.score;
        if (!def || def.type !== "number") return;
        for (let i = 0; i < 200; i++) {
          if (e.state.ended) break;
          const v = e.state.vars.score;
          if (typeof v === "number") {
            expect(v).toBeGreaterThanOrEqual(def.min ?? -Infinity);
            expect(v).toBeLessThanOrEqual(def.max ?? Infinity);
          }
          const evs = e.step();
          const ch = evs.find((ev) => ev.type === "choices");
          if (ch?.type === "choices") {
            const idx = (picks[i] ?? 0) % Math.max(1, ch.choices.length);
            e.choose(idx);
          }
        }
      }),
      { numRuns: 100 },
    );
  }, 30_000);
});

describe("Property 5 — no-throw warp", () => {
  it("start({nodeId}) never throws for any node id, valid or not", () => {
    fc.assert(
      fc.property(
        validStoryArb,
        fc.oneof(
          fc.constantFrom("start", "the_end", "node_a"),
          fc.constant("nonexistent_node"),
          fc.constant(""),
          fc.string({ minLength: 1, maxLength: 20 }),
        ),
        (story, nodeId) => {
          const e = create(story);
          let evs;
          expect(() => { evs = e.start({ nodeId }); }).not.toThrow();
          expect(Array.isArray(evs)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("Property 6 — determinism", () => {
  it("same story + same choice sequence -> identical event streams", () => {
    fc.assert(
      fc.property(validStoryArb, picksArb, (story, picks) => {
        const a = JSON.stringify(play(story, picks).events);
        const b = JSON.stringify(play(story, picks).events);
        expect(a).toBe(b);
      }),
      { numRuns: 100 },
    );
  }, 30_000);
});

describe("Property 7 — generator sanity", () => {
  it("every generated story passes the JSON Schema", () => {
    fc.assert(
      fc.property(storyArb, (story) => {
        const ok = schemaValidate(story);
        if (!ok) {
          console.error("schema errors:", schemaValidate.errors);
        }
        expect(ok).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});

// ─── Property 8: validator never throws ──────────────────────────────────────

const hollow = JSON.parse(
  readFileSync(join(__dirname, "../../../apps/the-hollow/story.json"), "utf-8"),
) as unknown;

/** Every path (array of keys) inside a JSON value, excluding the root. */
function allPaths(v: unknown, prefix: string[] = []): string[][] {
  if (typeof v !== "object" || v === null) return [];
  return Object.entries(v).flatMap(([k, child]) => [
    [...prefix, k],
    ...allPaths(child, [...prefix, k]),
  ]);
}
const hollowPaths = allPaths(hollow);

type Mutation = { at: number; kind: "delete" | "null" | "replace"; value: unknown };
const mutationArb: fc.Arbitrary<Mutation> = fc.record({
  at: fc.nat({ max: hollowPaths.length - 1 }),
  kind: fc.constantFrom("delete" as const, "null" as const, "replace" as const),
  value: fc.jsonValue(),
});

function mutate(story: unknown, muts: Mutation[]): unknown {
  const copy = JSON.parse(JSON.stringify(story)) as unknown;
  for (const m of muts) {
    const path = hollowPaths[m.at]!;
    let parent = copy as Record<string, unknown> | undefined;
    for (const k of path.slice(0, -1)) {
      const next = parent?.[k];
      parent = typeof next === "object" && next !== null ? (next as Record<string, unknown>) : undefined;
    }
    if (!parent) continue;
    const last = path[path.length - 1]!;
    if (m.kind === "delete") delete parent[last];
    else parent[last] = m.kind === "null" ? null : m.value;
  }
  return copy;
}

function expectSafe(input: unknown): void {
  const d = validate(input);
  expect(Array.isArray(d)).toBe(true);
  for (const x of d) {
    expect(typeof x.code).toBe("string");
    expect(["error", "warning"]).toContain(x.severity);
    expect(typeof x.message).toBe("string");
  }
  const st = stats(input);
  for (const n of [st.wordCount, st.nodeCount, st.endingCount, st.avgBranchFactor, st.estimatedMinutes]) {
    expect(Number.isFinite(n)).toBe(true);
  }
}

describe("Property 8 — validator never throws", () => {
  it("any JSON value", () => {
    fc.assert(fc.property(fc.jsonValue(), expectSafe), { numRuns: 200 });
  });

  it("the Hollow story with random keys deleted, nulled or replaced", () => {
    fc.assert(
      fc.property(fc.array(mutationArb, { minLength: 1, maxLength: 4 }), (muts) => {
        expectSafe(mutate(hollow, muts));
      }),
      { numRuns: 200 },
    );
  }, 30_000);
});
