import { describe, expect, it } from "vitest";
import { AUTO_SPEED_MAX, autoAdvanceDelay, textScale, volumeOf } from "../src/settings.ts";
import { humanize, savedAgo, slotTitle } from "../src/saves.ts";
import { readSetting, writeSetting } from "../src/usePersisted.ts";

describe("autoAdvanceDelay", () => {
  it("grows with line length and shrinks with speed", () => {
    expect(autoAdvanceDelay(100, 5)).toBeGreaterThan(autoAdvanceDelay(10, 5));
    expect(autoAdvanceDelay(60, 10)).toBeLessThan(autoAdvanceDelay(60, 1));
  });
  it("never goes below 600 ms and clamps a wild speed", () => {
    expect(autoAdvanceDelay(0, AUTO_SPEED_MAX)).toBeGreaterThanOrEqual(600);
    expect(autoAdvanceDelay(60, 99)).toBe(autoAdvanceDelay(60, AUTO_SPEED_MAX));
    expect(autoAdvanceDelay(60, -4)).toBe(autoAdvanceDelay(60, 1));
  });
});

describe("textScale and volumeOf", () => {
  it("maps steps to a multiplier and clamps", () => {
    expect(textScale(0)).toBe(1);
    expect(textScale(2)).toBeGreaterThan(textScale(1));
    expect(textScale(9)).toBe(textScale(2));
    expect(textScale(-3)).toBe(1);
  });
  it("turns a percent into 0..1", () => {
    expect(volumeOf(50)).toBe(0.5);
    expect(volumeOf(150)).toBe(1);
    expect(volumeOf(Number.NaN)).toBe(1);
  });
});

describe("save slot labels", () => {
  it("names a slot by its scene, else its node", () => {
    expect(humanize("bg_garden")).toBe("Garden");
    expect(slotTitle("porch_night", "n1")).toBe("Porch night");
    expect(slotTitle(undefined, "front_door")).toBe("Front door");
    expect(slotTitle(undefined, undefined)).toBe("Saved game");
  });
  it("words the save time", () => {
    const now = Date.UTC(2026, 0, 1, 12, 0, 0);
    expect(savedAgo(undefined, now)).toBe("Time unknown");
    expect(savedAgo(now - 20_000, now)).toBe("Just now");
    expect(savedAgo(now - 5 * 60_000, now)).toBe("5 min ago");
    expect(savedAgo(now - 3 * 3_600_000, now)).toBe("3 h ago");
  });
});

describe("settings persistence", () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
  };
  it("round-trips under the gk: prefix", () => {
    const s = mem();
    expect(writeSetting("autospeed", 8, s)).toBe(true);
    expect(s.m.get("gk:autospeed")).toBe("8");
    expect(readSetting("autospeed", 5, s)).toBe(8);
  });
  it("falls back on missing, wrong-typed or broken values", () => {
    const s = mem();
    expect(readSetting("auto", false, s)).toBe(false);
    s.setItem("gk:auto", "\"yes\"");
    expect(readSetting("auto", false, s)).toBe(false);
    s.setItem("gk:auto", "{oops");
    expect(readSetting("auto", true, s)).toBe(true);
  });
  it("reports a refused write", () => {
    const refusing = { getItem: () => null, setItem: () => { throw new Error("full"); } };
    expect(writeSetting("x", 1, refusing)).toBe(false);
  });
});
