import { describe, expect, it } from "vitest";
import { choicesReady, slotLabel } from "../src/saves.ts";
import { shouldPlaySfx, sfxTrigger } from "../src/sfx.ts";
import { LABEL_UNITS, MIN_LABEL_PX, MIN_SCALE, fitMap } from "../src/mapFit.ts";

const at = new Date(2026, 0, 1, 9, 5, 7);

describe("slotLabel", () => {
  it("labels empty, used, saved and loaded", () => {
    expect(slotLabel(false, null)).toBe("Empty");
    expect(slotLabel(true, null)).toBe("Used");
    expect(slotLabel(true, { kind: "saved", at })).toBe("Saved 09:05:07");
    expect(slotLabel(true, { kind: "loaded", at })).toBe("Loaded 09:05:07");
  });
});

describe("choicesReady", () => {
  const a = { text: "a" };
  const b = { text: "a" };
  it("waits for the reveal of this very line", () => {
    expect(choicesReady(a, null, false)).toBe(false);
    expect(choicesReady(a, b, false)).toBe(false);
    expect(choicesReady(a, a, false)).toBe(true);
  });
  it("is ready at once when instant or without a line", () => {
    expect(choicesReady(a, null, true)).toBe(true);
    expect(choicesReady(null, null, false)).toBe(true);
  });
});

describe("shouldPlaySfx", () => {
  const t1 = sfxTrigger("n1#3", "wind");
  const t2 = sfxTrigger("n2#5", "wind");
  it("does not replay on re-render of the same entry", () => {
    expect(shouldPlaySfx(t1, sfxTrigger("n1#3", "wind"))).toBe(false);
  });
  it("plays a new node with the same sfx", () => {
    expect(shouldPlaySfx(t1, t2)).toBe(true);
  });
  it("plays once when going Back to an earlier entry", () => {
    expect(shouldPlaySfx(t2, t1)).toBe(true);
    expect(shouldPlaySfx(t1, t1)).toBe(false);
  });
  it("never plays without a scene or sfx", () => {
    expect(sfxTrigger(null, "wind")).toBeNull();
    expect(sfxTrigger("n1#3", undefined)).toBeNull();
    expect(shouldPlaySfx(t1, null)).toBe(false);
  });
});

describe("fitMap", () => {
  it("scales down to fit and does not scroll", () => {
    const f = fitMap(1100, 1400);
    expect(f.width).toBeCloseTo(1100);
    expect(f.scrolls).toBe(false);
  });
  it("stops at the minimum scale and scrolls on narrow panels", () => {
    const f = fitMap(300, 1400);
    expect(f.scale).toBe(MIN_SCALE);
    expect(f.scrolls).toBe(true);
  });
  it("never enlarges and keeps labels >= 11px at the smallest scale", () => {
    expect(fitMap(5000, 1400).scale).toBe(1);
    expect(LABEL_UNITS * MIN_SCALE).toBeGreaterThanOrEqual(MIN_LABEL_PX);
  });
});

import { create } from "@grimoire/engine";
import type { Story } from "@grimoire/engine";
import { deriveView } from "../src/deriveView.ts";

describe("sceneEntry", () => {
  const story = {
    meta: { title: "t", start: "a" },
    variables: {},
    nodes: {
      a: { scene: { sfx: "s" }, lines: [{ text: "1" }, { text: "2" }, { text: "3" }], next: "b" },
      b: { lines: [{ text: "4" }] },
    },
  } as unknown as Story;
  it("stays the same across the lines of one node", () => {
    const e = create(story);
    e.start({ nodeId: "a" });
    const seen = new Set<string | null>();
    for (let i = 0; i < 4; i++) {
      e.step();
      seen.add(deriveView(story, e.save()).sceneEntry);
    }
    expect(seen.size).toBe(1);
    expect([...seen][0]).toMatch(/^a#/);
  });
});
