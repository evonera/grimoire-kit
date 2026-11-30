import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { create, validate } from "@grimoire/engine";
import type { Story } from "@grimoire/engine";
// @ts-expect-error plain .mjs without types
import { compile } from "../scripts/compile.mjs";
import bankJson from "../questions.json";
import storyJson from "../story.json";

const text = fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim() !== "");

const questionBank = fc
  .array(
    fc
      .record({
        room: fc.constantFrom("The Crypt", "Bone Hall", "Ünï Room!", "123"),
        prompt: text,
        choices: fc.array(text, { minLength: 2, maxLength: 5 }),
        explain: text,
        pick: fc.nat(),
      })
      .map((q, i) => ({ id: `q_${i}`, room: q.room, prompt: q.prompt, choices: q.choices, answer: q.pick % q.choices.length, explain: q.explain })),
    { minLength: 1, maxLength: 30 },
  )
  // ids must be unique; re-number after generation
  .map((b) => b.map((q, i) => ({ ...q, id: `q_${i}` })));

/** mulberry32: small seeded PRNG so a failing seed reproduces. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform random player. True when an ending is reached within the step cap. */
function playRandom(story: Story, seed: number, cap: number): boolean {
  const rand = rng(seed);
  const e = create(story);
  e.start({ nodeId: story.meta.start });
  for (let i = 0; i < cap; i++) {
    // Engine history grows with every step and each snapshot copies it, so a
    // long walk exhausts memory. Rollback is not under test here: drop it.
    if (i % 20 === 0) e.load({ ...e.save(), history: [] });
    const evs = e.step();
    if (evs.some((x) => x.type === "ending")) return true;
    const ch = evs.find((x) => x.type === "choices");
    if (ch && ch.type === "choices") e.choose(Math.floor(rand() * ch.choices.length));
  }
  return false;
}

describe("exam-dungeon compiler", () => {
  it("compiles any question bank into a story with zero validation errors", () => {
    fc.assert(
      fc.property(questionBank, (bank) => {
        const errors = validate(compile(bank)).filter((d) => d.severity === "error");
        expect(errors).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it("a uniform random player always reaches an ending within the step cap", () => {
    fc.assert(
      fc.property(questionBank, fc.integer(), (bank, seed) => {
        // shortcut: a fixed adversarial choice list can loop on "Try again" forever
        // (a legal declared cycle), so the player here is random, not scripted.
        expect(playRandom(compile(bank) as Story, seed, 800)).toBe(true);
      }),
      { numRuns: 25 },
    );
  }, 60000);

  it("committed story.json is in sync with questions.json and validates", () => {
    expect(compile(bankJson)).toEqual(storyJson);
    expect(validate(storyJson as unknown as Story).filter((d) => d.severity === "error")).toEqual([]);
  });

  it.each([[1, false], [2, true]])("with %i torch(es), a wrong answer %s Try again", (torches, offered) => {
    const story = compile(bankJson) as unknown as Story;
    const e = create(story);
    e.start({ nodeId: "q1", vars: { torch: torches } });
    const choicesAfterSteps = () => {
      for (let i = 0; i < 10; i++) {
        const c = e.step().find((x) => x.type === "choices");
        if (c && c.type === "choices") return c.choices;
      }
      throw new Error("no choices");
    };
    const wrong = choicesAfterSteps().findIndex((_, i) => i !== bankJson[0]!.answer);
    e.choose(wrong);
    const texts = choicesAfterSteps().map((c) => c.text);
    expect(texts.includes("Try again")).toBe(offered);
    expect(texts).toContain("Stop and sit in the dark");
  });

  it("rejects an out-of-range answer index", () => {
    expect(() => compile([{ id: "a", room: "r", prompt: "p", choices: ["x", "y"], answer: 2, explain: "e" }])).toThrow(/answer/);
  });
});
