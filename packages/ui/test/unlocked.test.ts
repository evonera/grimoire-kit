import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Story } from "@grimoire/engine";
import { unlockedChoices } from "../src/deriveView.ts";

const story = {
  meta: { title: "t", start: "a" },
  variables: { lives: { type: "number", initial: 3 }, key: { type: "boolean", initial: false }, gold: { type: "number", initial: 0 } },
  nodes: {
    a: {
      lines: [],
      choices: [
        { text: "Try again", go: "a", if: { var: "lives", op: ">", value: 0 } },
        { text: "Use the key", go: "a", if: { var: "key", op: "==", value: true } },
        { text: "Plain", go: "a" },
        { text: "Rich or keyed", go: "a", if: { any: [{ var: "gold", op: ">=", value: 5 }, { var: "key", op: "==", value: true }] } },
        { text: "Both", go: "a", if: { all: [{ var: "lives", op: ">", value: 0 }, { var: "key", op: "==", value: true }] } },
        { text: "Not keyed", go: "a", if: { not: { var: "key", op: "==", value: true } } },
      ],
    },
  },
} as unknown as Story;

const all = story.nodes.a!.choices!.map((c, index) => ({ text: c.text, index }));

describe("unlockedChoices", () => {
  it("marks a condition that was false at the start, not one already true", () => {
    const set = unlockedChoices(story, "a", all);
    expect(set.has(0)).toBe(false); // lives > 0: true at start
    expect(set.has(1)).toBe(true); // key == true: false at start
    expect(set.has(2)).toBe(false); // no condition
  });
  it("evaluates all, any and not at the start", () => {
    const set = unlockedChoices(story, "a", all);
    expect(set.has(3)).toBe(true); // any(false, false)
    expect(set.has(4)).toBe(true); // all(true, false)
    expect(set.has(5)).toBe(false); // not(false)
  });
  it("uses the visible index, and an unknown node marks nothing", () => {
    expect([...unlockedChoices(story, "a", [{ text: "Use the key", index: 0 }])]).toEqual([0]);
    expect(unlockedChoices(story, "zz", all).size).toBe(0);
  });
});

describe("GrimoirePlayer wiring", () => {
  it("takes the marker from unlockedChoices", () => {
    const src = readFileSync(new URL("../src/GrimoirePlayer.tsx", import.meta.url), "utf8");
    expect(src).toContain("unlockedChoices(story, nodeId, choices)");
  });
});
