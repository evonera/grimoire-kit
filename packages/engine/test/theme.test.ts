import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import Ajv2020 from "ajv/dist/2020";
import { readFileSync } from "node:fs";
import { validate } from "../src/validate.ts";
import { contrastRatio, THEME_FONTS, THEME_PRESETS, themeProblems, themeVars } from "../src/theme.ts";
import type { Story } from "../src/types.ts";

const schemaValidate = new Ajv2020({ strict: false, allErrors: true }).compile(
  JSON.parse(readFileSync(new URL("../schema/story.schema.json", import.meta.url), "utf-8")),
);

const base = (theme?: unknown): Story =>
  ({
    meta: { title: "T", start: "a", ...(theme === undefined ? {} : { theme }) },
    variables: {},
    nodes: { a: { lines: [{ text: "x" }], ending: { title: "End" } } },
  }) as Story;
const codes = (theme?: unknown) => validate(base(theme)).map((d) => d.code);

describe("meta.theme", () => {
  it("accepts no theme, an old string label, and a good object", () => {
    expect(codes()).toEqual([]);
    expect(codes("hollow")).toEqual([]);
    expect(codes({ preset: "ember", accent: "#ff8800", font: "mono" })).toEqual([]);
    expect(codes({})).toEqual([]);
  });
  it("refuses a 3-digit hex, a name, a non-hex colour and an unknown font with plain words", () => {
    for (const t of [{ bg: "#fff" }, { accent: "red" }, { text: "#12345g" }, { font: "Comic Sans" }, { preset: "nope" }, { extra: "x" }]) {
      expect(codes(t)).toEqual(["E012"]);
    }
    expect(themeProblems({ bg: "#fff" })[0]).toMatch(/six hex digits/);
    expect(themeProblems({ font: "Comic Sans" })[0]).toMatch(/not in the list/);
  });
  it("refuses text on background under 4.5:1, using the preset for the missing half", () => {
    expect(codes({ bg: "#777777", text: "#888888" })).toEqual(["E012"]);
    expect(codes({ preset: "paper", text: "#dddddd" })).toEqual(["E012"]);
    expect(codes({ preset: "paper", text: "#000000" })).toEqual([]);
  });
  it("judges a lone text or bg against the player's default colour", () => {
    expect(codes({ text: "#111111" })).toEqual(["E012"]);
    expect(codes({ bg: "#ece6d6" })).toEqual(["E012"]);
    expect(codes({ text: "#ffffff" })).toEqual([]);
    expect(codes({ bg: "#000000" })).toEqual([]);
  });
  it("refuses an accent that vanishes into the background", () => {
    expect(codes({ accent: "#0c1020" })).toEqual(["E012"]);
    expect(codes({ preset: "paper", accent: "#fafafa" })).toEqual(["E012"]);
    expect(codes({ accent: "#e0b84a" })).toEqual([]);
  });
  it("is malformed (E000) when a field is not text or theme is a number", () => {
    expect(codes({ bg: 5 })).toEqual(["E000"]);
    expect(codes(7)).toEqual(["E000"]);
    expect(codes([])).toEqual(["E000"]);
    expect(codes({ bg: null })).toEqual(["E000"]);
  });
  it("themeVars: empty for labels and bad themes, colours and font for good ones", () => {
    expect(themeVars("hollow")).toEqual({});
    expect(themeVars({ bg: "#fff" })).toEqual({});
    const v = themeVars({ preset: "ink", accent: "#ff0000" });
    expect(v["--gk-bg"]).toBe(THEME_PRESETS.ink!.bg);
    expect(v["--gk-accent"]).toBe("#ff0000");
    expect(v["--gk-font"]).toBe(THEME_FONTS.serif);
    expect(themeVars({ accent: "#ff0000" })["--gk-bg"]).toBeUndefined();
  });
  it("every preset is readable", () => {
    for (const [k, p] of Object.entries(THEME_PRESETS)) {
      expect(contrastRatio(p.text, p.bg), k).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("property: theme objects", () => {
  const hex = fc.integer({ min: 0, max: 0xffffff }).map((n) => `#${n.toString(16).padStart(6, "0")}`);
  const themeArb = fc.record(
    {
      preset: fc.constantFrom(...Object.keys(THEME_PRESETS)),
      bg: hex,
      text: hex,
      accent: hex,
      font: fc.constantFrom(...Object.keys(THEME_FONTS)),
    },
    { requiredKeys: [] },
  );
  it("schema accepts it, and validate gives E012 exactly when text contrast is under 4.5:1 or accent contrast is under 3:1", () => {
    fc.assert(
      fc.property(themeArb, (t) => {
        expect(schemaValidate(base(t))).toBe(true);
        const bg = t.bg ?? (t.preset ? THEME_PRESETS[t.preset]!.bg : "#0b0f1a");
        const text = t.text ?? (t.preset ? THEME_PRESETS[t.preset]!.text : "#ece6d6");
        const accent = t.accent ?? (t.preset ? THEME_PRESETS[t.preset]!.accent : undefined);
        const set = t.bg !== undefined || t.text !== undefined || t.preset !== undefined;
        const low = (set && contrastRatio(text, bg) < 4.5) || (accent !== undefined && contrastRatio(accent, bg) < 3);
        expect(codes(t).includes("E012")).toBe(low);
        expect(Object.keys(themeVars(t)).length > 0).toBe(!low && Object.keys(t).length > 0);
      }),
      { numRuns: 200 },
    );
  });
  it("validate and themeVars never throw on junk", () => {
    fc.assert(
      fc.property(fc.jsonValue(), (t) => {
        validate(base(t));
        themeVars(t as never);
      }),
      { numRuns: 200 },
    );
  });
});
