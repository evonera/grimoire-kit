import { describe, expect, it } from "vitest";
import { applyEffect, applyEffects, initialVars } from "../src/effects.ts";
import type { Variables, VarMap } from "../src/types.ts";

const defs: Variables = {
  score: { type: "number", initial: 5, min: 0, max: 10 },
  flag: { type: "boolean", initial: false },
  name: { type: "string", initial: "player" },
  score_const: { type: "number", initial: 5, constant: true },
};
const baseVars = initialVars(defs);

describe("initialVars", () => {
  it("produces all initial values", () => {
    expect(baseVars).toMatchObject({ score: 5, flag: false, name: "player" });
  });
});

describe("applyEffect — set", () => {
  it("sets a number", () => {
    const v = applyEffect({ op: "set", var: "score", value: 7 }, baseVars, defs);
    expect(v.score).toBe(7);
  });
  it("clamps number to max", () => {
    const v = applyEffect({ op: "set", var: "score", value: 20 }, baseVars, defs);
    expect(v.score).toBe(10);
  });
  it("clamps number to min", () => {
    const v = applyEffect({ op: "set", var: "score", value: -5 }, baseVars, defs);
    expect(v.score).toBe(0);
  });
  it("sets a boolean", () => {
    const v = applyEffect({ op: "set", var: "flag", value: true }, baseVars, defs);
    expect(v.flag).toBe(true);
  });
  it("sets a string", () => {
    const v = applyEffect({ op: "set", var: "name", value: "mara" }, baseVars, defs);
    expect(v.name).toBe("mara");
  });
  it("type mismatch is a no-op", () => {
    const v = applyEffect({ op: "set", var: "flag", value: 1 as unknown as boolean }, baseVars, defs);
    expect(v.flag).toBe(false);
  });
  it("constant is a no-op", () => {
    const v = applyEffect({ op: "set", var: "score_const", value: 1 }, baseVars, defs);
    expect(v.score_const).toBe(5);
  });
  it("unknown var is a no-op", () => {
    const v = applyEffect({ op: "set", var: "nope", value: 1 }, baseVars, defs);
    expect(v).not.toHaveProperty("nope");
  });
});

describe("applyEffect — add", () => {
  it("adds a number", () => {
    const v = applyEffect({ op: "add", var: "score", value: 3 }, baseVars, defs);
    expect(v.score).toBe(8);
  });
  it("subtracts a number", () => {
    const v = applyEffect({ op: "add", var: "score", value: -6 }, baseVars, defs);
    expect(v.score).toBe(0); // clamped at 0
  });
  it("clamps on overflow", () => {
    const v = applyEffect({ op: "add", var: "score", value: 100 }, baseVars, defs);
    expect(v.score).toBe(10);
  });
  it("add on boolean is a no-op", () => {
    const v = applyEffect({ op: "add", var: "flag", value: 1 as unknown as boolean }, baseVars, defs);
    expect(v.flag).toBe(false);
  });
});

describe("applyEffects — sequence", () => {
  it("applies effects in order", () => {
    const v = applyEffects(
      [
        { op: "add", var: "score", value: 3 },
        { op: "add", var: "score", value: -1 },
      ],
      baseVars,
      defs,
    );
    expect(v.score).toBe(7);
  });
  it("undefined effects return same map", () => {
    expect(applyEffects(undefined, baseVars, defs)).toBe(baseVars);
  });
  it("empty effects return same map", () => {
    expect(applyEffects([], baseVars, defs)).toBe(baseVars);
  });
  it("does not mutate original", () => {
    applyEffect({ op: "add", var: "score", value: 5 }, baseVars, defs);
    expect(baseVars.score).toBe(5);
  });
});
