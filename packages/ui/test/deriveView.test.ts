import { describe, expect, it } from "vitest";
import { create } from "@grimoire/engine";
import type { Engine, Story } from "@grimoire/engine";
import { deriveView } from "../src/deriveView.ts";

const story: Story = {
  meta: { title: "t", start: "a" },
  variables: { n: { type: "number", initial: 0 } },
  speakers: { x: { name: "Xe" } },
  nodes: {
    a: { lines: [{ text: "a1", speaker: "x" }, { text: "a2" }], choices: [{ text: "go", go: "b" }, { text: "alt", go: "c" }] },
    b: { lines: [{ text: "b1" }], next: "c" },
    c: { lines: [], next: "d" },
    d: { lines: [{ text: "d1" }, { text: "d2" }], ending: { title: "End" } },
  },
} as Story;

/** Play like the UI does: step until a line, choices or ending shows. */
function advance(e: Engine): void {
  for (let i = 0; i < 50; i++) {
    const evs = e.step();
    if (evs.some((v) => v.type === "line" || v.type === "choices" || v.type === "ending") || evs.length === 0) return;
  }
}

const texts = (e: Engine) => deriveView(story, e.state).log.map((l) => l.text);

describe("deriveView", () => {
  it("logs each shown line in order, with speaker names", () => {
    const e = create(story);
    advance(e);
    advance(e);
    const v = deriveView(story, e.state);
    expect(v.log).toEqual([{ speaker: "Xe", text: "a1" }, { text: "a2" }]);
    expect(v.line).toEqual({ text: "a2" });
  });

  it("rollback drops exactly the lines that are no longer on the path", () => {
    const e = create(story);
    advance(e); advance(e); advance(e); // a1, a2, choices
    e.choose(0);
    advance(e); // b1
    expect(texts(e)).toEqual(["a1", "a2", "b1"]);
    e.rollback(1); // before b1 was shown
    expect(texts(e)).toEqual(["a1", "a2"]);
    e.rollback(1); // before choose
    expect(texts(e)).toEqual(["a1", "a2"]);
    e.rollback(1); // before a2
    expect(texts(e)).toEqual(["a1"]);
  });

  it("a loaded snapshot redisplays its line and takes its log from the snapshot", () => {
    const e = create(story);
    advance(e); advance(e);
    const saved = e.save();
    advance(e); advance(e); e.choose(1); advance(e); advance(e);
    e.load(saved);
    const v = deriveView(story, e.state);
    expect(v.line).toEqual({ text: "a2" });
    expect(v.log.map((l) => l.text)).toEqual(["a1", "a2"]);
    expect(v.needsStep).toBe(false);
  });

  it("a save with no history still redisplays its line", () => {
    const e = create(story);
    advance(e); advance(e);
    e.load({ ...e.save(), history: [] });
    expect(deriveView(story, e.state).line).toEqual({ text: "a2" });
  });

  it("a restart after an ending starts a fresh log", () => {
    const e = create(story);
    advance(e); advance(e); advance(e); e.choose(1);
    advance(e); advance(e); advance(e); // c (no lines), d1, d2
    advance(e); // ending
    expect(deriveView(story, e.state).ending?.title).toBe("End");
    e.start({ nodeId: "a" });
    advance(e);
    expect(texts(e)).toEqual(["a1"]);
  });

  it("needsStep is true on a freshly entered node", () => {
    expect(deriveView(story, create(story).state).needsStep).toBe(true);
  });
});
