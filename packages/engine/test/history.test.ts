import { describe, expect, it } from "vitest";
import { create, MAX_HISTORY, loadStoryFromObject } from "../src/index.ts";
import { loadStory } from "../src/node.ts";
import type { Story } from "../src/types.ts";

/** A retry loop: choosing 0 returns to the same node. */
const loopStory: Story = {
  meta: { title: "Loop", start: "a", version: 1 },
  variables: { n: { type: "number", initial: 0 } },
  nodes: {
    a: {
      lines: [{ text: "again" }],
      choices: [
        { text: "retry", go: "a", effects: [{ op: "add", var: "n", value: 1 }] },
        { text: "leave", go: "z" },
      ],
    },
    z: { lines: [{ text: "bye" }], ending: { title: "End", kind: "neutral" } },
  },
};

function walk(e: ReturnType<typeof create>, steps: number): void {
  let n = 0;
  while (n < steps) {
    const evs = e.step();
    n++;
    if (evs.some((v) => v.type === "choices")) {
      e.choose(0);
      n++;
    }
  }
}

describe("bounded history", () => {
  it("keeps save() small after 5000 steps", () => {
    const e = create(loopStory);
    walk(e, 5000);
    expect(e.state.history.length).toBe(MAX_HISTORY);
    expect(JSON.stringify(e.save()).length).toBeLessThan(40_000);
  });

  it("history entries carry no history of their own", () => {
    const e = create(loopStory);
    walk(e, 50);
    for (const h of e.save().history) {
      expect(Object.keys(h).sort()).toEqual(["ended", "lineIndex", "nodeId", "vars"]);
    }
  });

  it("rollback beyond the stored depth stops without throwing", () => {
    const e = create(loopStory);
    walk(e, 1000);
    expect(() => e.rollback(10_000)).not.toThrow();
    expect(e.state.history.length).toBe(0);
  });

  it("rollback(k) restores the state k calls ago, k within the cap", () => {
    const e = create(loopStory);
    walk(e, 1000);
    // Stop at the start of a pass (lineIndex 0), history already full.
    while (e.state.lineIndex !== 0) {
      if (e.step().some((v) => v.type === "choices")) e.choose(0);
    }
    const strip = () => {
      const { history: _h, ...rest } = e.state;
      return JSON.stringify(rest);
    };
    const before = strip();
    // Each pass = 2 state-changing calls (line step, choose); the choices step changes nothing.
    for (let i = 0; i < 75; i++) {
      e.step();
      e.step();
      e.choose(0);
    }
    e.rollback(150);
    expect(strip()).toBe(before);
  });

  it("load() trims an over-long saved history", () => {
    const e = create(loopStory);
    const entry = { nodeId: "a", lineIndex: 0, vars: { n: 0 }, ended: false };
    e.load({ ...entry, history: Array.from({ length: 500 }, () => entry) });
    expect(e.state.history.length).toBe(MAX_HISTORY);
  });
});

describe("loaders", () => {
  it("loadStoryFromObject rejects non-objects and accepts objects", () => {
    expect(loadStoryFromObject([]).story).toBeNull();
    expect(loadStoryFromObject(loopStory).story).toBe(loopStory);
  });

  it("node loadStory validates against the schema", async () => {
    const schema = new URL("../schema/story.schema.json", import.meta.url).pathname;
    expect((await loadStory(loopStory, schema)).story).not.toBeNull();
    expect((await loadStory({ nope: 1 }, schema)).story).toBeNull();
  });
});
