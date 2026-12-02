import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import Ajv2020 from "ajv/dist/2020";
import { readFileSync } from "node:fs";
import { validate } from "../src/validate.ts";
import { MAX_HUD_BARS } from "../src/hud.ts";
import type { Story } from "../src/types.ts";

const schemaValidate = new Ajv2020({ strict: false, allErrors: true }).compile(
  JSON.parse(readFileSync(new URL("../schema/story.schema.json", import.meta.url), "utf-8")),
);

const withHud = (hud?: unknown): Story =>
  ({
    meta: { title: "T", start: "a", ...(hud === undefined ? {} : { hud }) },
    variables: { hp: { type: "number", initial: 5, min: 0, max: 10 }, seen: { type: "boolean", initial: false }, name: { type: "string", initial: "x" } },
    nodes: { a: { lines: [{ text: "{hp} {seen} {name}" }], ending: { title: "End" } } },
  }) as Story;
const codes = (hud?: unknown) => validate(withHud(hud)).map((d) => d.code);
const bar = (o: object = {}) => ({ label: "Health", var: "hp", max: 10, ...o });

describe("meta.hud", () => {
  it("accepts no hud, an empty list, and good bars with or without a colour", () => {
    expect(codes()).toEqual([]);
    expect(codes([])).toEqual([]);
    expect(codes([bar(), bar({ label: "Again", color: "#aa3300" })])).toEqual([]);
  });
  it("refuses a missing variable, a text variable and a flag variable in plain words", () => {
    expect(codes([bar({ var: "nope" })])).toEqual(["E013"]);
    expect(validate(withHud([bar({ var: "nope" })]))[0]!.message).toMatch(/"nope", which is not declared/);
    expect(validate(withHud([bar({ var: "name" })]))[0]!.message).toMatch(/string, not a number/);
    expect(codes([bar({ var: "seen" })])).toEqual(["E013"]);
  });
  it("refuses max 0, negative max, a bad colour, a 3-digit colour, an empty label and too many bars", () => {
    for (const b of [bar({ max: 0 }), bar({ max: -3 }), bar({ color: "red" }), bar({ color: "#abc" }), bar({ label: " " }), bar({ label: "x".repeat(25) })]) {
      expect(codes([b]), JSON.stringify(b)).toEqual(["E013"]);
    }
    expect(codes(Array.from({ length: MAX_HUD_BARS + 1 }, () => bar()))).toEqual(["E013"]);
  });
  it("is malformed (E000) when fields are missing or have the wrong type", () => {
    expect(codes({})).toEqual(["E000"]);
    expect(codes([{ label: "x", var: "hp" }])).toEqual(["E000"]);
    expect(codes([bar({ max: "10" })])).toEqual(["E000"]);
    expect(codes([null])).toEqual(["E000"]);
  });
  it("property: bars the schema accepts give E013 only when the variable is not a number", () => {
    const arb = fc.array(
      fc.record({ label: fc.string({ minLength: 1, maxLength: 24 }).filter((s) => s.trim() !== ""), var: fc.constantFrom("hp", "seen", "name", "nope"), max: fc.integer({ min: 1, max: 999 }) }),
      { maxLength: MAX_HUD_BARS },
    );
    fc.assert(
      fc.property(arb, (hud) => {
        expect(schemaValidate(withHud(hud))).toBe(true);
        expect(codes(hud).includes("E013")).toBe(hud.some((b) => b.var !== "hp"));
      }),
      { numRuns: 150 },
    );
  });
});
