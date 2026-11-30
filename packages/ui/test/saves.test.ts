import { describe, expect, it } from "vitest";
import { create } from "@grimoire/engine";
import type { Snapshot, Story } from "@grimoire/engine";
import { pickContinue, shouldShowContinue, slotKey, lastKey } from "../src/saves.ts";

const story: Story = {
  meta: { title: "t", start: "a" },
  variables: {},
  nodes: { a: { lines: [{ text: "1" }, { text: "2" }, { text: "3" }] } },
};

function snapWith(steps: number): Snapshot {
  const e = create(story);
  e.start({ nodeId: "a" });
  for (let i = 0; i < steps; i++) e.step();
  return e.save();
}

describe("pickContinue", () => {
  it("returns null with no saves", () => {
    expect(pickContinue(null, [null, null, null])).toBeNull();
    expect(shouldShowContinue(null, [null, null, null])).toBe(false);
  });
  it("prefers the last-written save", () => {
    const last = snapWith(1);
    expect(pickContinue(last, [snapWith(3), null, null])).toBe(last);
  });
  it("falls back to the slot with the most history", () => {
    const small = snapWith(1);
    const big = snapWith(3);
    expect(pickContinue(null, [small, null, big])).toBe(big);
    expect(shouldShowContinue(null, [null, small, null])).toBe(true);
  });
  it("keeps slot and last keys apart", () => {
    expect(slotKey("x", 1)).not.toBe(lastKey("x"));
  });
});
