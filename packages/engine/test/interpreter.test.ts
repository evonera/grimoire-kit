import { describe, expect, it } from "vitest";
import { create } from "../src/interpreter.ts";
import type { Story, Event } from "../src/types.ts";

/** Minimal helper: a two-node story. */
function simpleStory(): Story {
  return {
    meta: { title: "Test", start: "intro" },
    variables: {
      fear: { type: "number", initial: 0, min: 0, max: 10 },
    },
    nodes: {
      intro: {
        lines: [{ text: "Line one" }, { text: "Line two" }],
        choices: [
          { text: "Safe path", go: "end_good" },
          { text: "Scary path", go: "end_bad", effects: [{ op: "add", var: "fear", value: 3 }] },
        ],
      },
      end_good: {
        lines: [{ text: "You made it." }],
        ending: { title: "Safe", kind: "good" },
      },
      end_bad: {
        lines: [{ text: "Too scary." }],
        ending: { title: "Scared", kind: "bad" },
      },
    },
  };
}

/** Collect all events until an ending or choices surface. */
function runToExit(story: Story): Event[] {
  const e = create(story);
  const all: Event[] = [];
  for (let i = 0; i < 50; i++) {
    const events = e.step();
    all.push(...events);
    if (events.some((ev) => ev.type === "ending" || ev.type === "choices")) break;
  }
  return all;
}

describe("create + step", () => {
  it("emits line events", () => {
    const story = simpleStory();
    const e = create(story);
    const ev1 = e.step();
    expect(ev1.some((ev) => ev.type === "line")).toBe(true);
  });

  it("emits choices after all lines", () => {
    const all = runToExit(simpleStory());
    expect(all.some((ev) => ev.type === "choices")).toBe(true);
  });

  it("line text is correct", () => {
    const e = create(simpleStory());
    const ev = e.step();
    const line = ev.find((ev) => ev.type === "line");
    expect(line?.type === "line" && line.text).toBe("Line one");
  });

  it("empty steps after ending", () => {
    const story: Story = {
      meta: { title: "Short", start: "a" },
      variables: {},
      nodes: { a: { lines: [{ text: "hi" }], ending: { title: "end" } } },
    };
    const e = create(story);
    e.step(); // line
    e.step(); // ending
    expect(e.step()).toEqual([]);
  });
});

describe("choose", () => {
  it("moves to the target node", () => {
    const e = create(simpleStory());
    while (e.step().every((ev) => ev.type !== "choices")) { /* advance */ }
    e.choose(0);
    const ev = e.step();
    expect(ev.some((ev) => ev.type === "line")).toBe(true);
  });

  it("applies effects", () => {
    const e = create(simpleStory());
    while (e.step().every((ev) => ev.type !== "choices")) { /* advance */ }
    expect(e.state.vars.fear).toBe(0);
    e.choose(1); // scary path
    expect(e.state.vars.fear).toBe(3);
  });

  it("throws when the node has no choices", () => {
    const story: Story = {
      meta: { title: "Chain2", start: "a" },
      variables: {},
      nodes: {
        a: { lines: [{ text: "A" }], next: "b" },
        b: { lines: [{ text: "B" }], ending: { title: "end" } },
      },
    };
    const e = create(story);
    expect(() => e.choose(0)).toThrow();
  });

  it("throws for out-of-range index", () => {
    const e = create(simpleStory());
    while (e.step().every((ev) => ev.type !== "choices")) { /* advance */ }
    expect(() => e.choose(99)).toThrow();
  });
});

describe("start (warp)", () => {
  it("jumps to a named node", () => {
    const e = create(simpleStory());
    const events = e.start({ nodeId: "end_good" });
    // first event from step() after entering end_good
    expect(e.state.nodeId).toBe("end_good");
    expect(events).toBeDefined();
  });

  it("returns diagnostic for unknown node — no throw", () => {
    const e = create(simpleStory());
    const events = e.start({ nodeId: "nope_node" });
    expect(events.some((ev) => ev.type === "diagnostic")).toBe(true);
  });

  it("applies var overrides and clamps", () => {
    const e = create(simpleStory());
    e.start({ nodeId: "intro", vars: { fear: 15 } }); // clamped to max 10
    expect(e.state.vars.fear).toBe(10);
  });
});

describe("save/load round-trip", () => {
  it("restores identical state", () => {
    const e = create(simpleStory());
    e.step(); e.step();
    const snap = e.save();
    e.step();
    e.load(snap);
    const restored = e.state;
    expect(restored.nodeId).toBe(snap.nodeId);
    expect(restored.lineIndex).toBe(snap.lineIndex);
    expect(restored.vars).toEqual(snap.vars);
  });
});

describe("rollback", () => {
  it("undoes one step", () => {
    const e = create(simpleStory());
    const before = e.state;
    e.step();
    e.rollback(1);
    const after = e.state;
    expect(after.lineIndex).toBe(before.lineIndex);
  });

  it("rolling back past the beginning is a no-op (no throw)", () => {
    const e = create(simpleStory());
    expect(() => e.rollback(1000)).not.toThrow();
  });
});

describe("text interpolation in story", () => {
  it("substitutes variables in line text", () => {
    const story: Story = {
      meta: { title: "Interp", start: "a" },
      variables: { x: { type: "number", initial: 7 } },
      nodes: {
        a: { lines: [{ text: "Value is {x}." }], ending: { title: "end" } },
      },
    };
    const e = create(story);
    const events = e.step();
    const line = events.find((ev) => ev.type === "line");
    expect(line?.type === "line" && line.text).toBe("Value is 7.");
  });
});

describe("next auto-follow", () => {
  it("auto-follows next node", () => {
    const story: Story = {
      meta: { title: "Chain", start: "a" },
      variables: {},
      nodes: {
        a: { lines: [{ text: "A" }], next: "b" },
        b: { lines: [{ text: "B" }], ending: { title: "end" } },
      },
    };
    const e = create(story);
    e.step(); // line A
    const eventsFromA = e.step(); // end-of-node — should auto-follow to b
    // After following, next step emits line B
    const evB = e.step();
    expect(evB.some((ev) => ev.type === "line" && ev.text === "B")).toBe(true);
  });
});

describe("conditional choices", () => {
  it("hides choices whose condition is false", () => {
    const story: Story = {
      meta: { title: "CondChoice", start: "hub" },
      variables: { has_key: { type: "boolean", initial: false } },
      nodes: {
        hub: {
          lines: [{ text: "Hub" }],
          choices: [
            { text: "Open locked door", go: "end", if: { var: "has_key", op: "==", value: true } },
            { text: "Walk away", go: "end" },
          ],
        },
        end: { lines: [{ text: "Done." }], ending: { title: "done" } },
      },
    };
    const e = create(story);
    e.step(); // line
    const events = e.step(); // choices
    const choicesEv = events.find((ev) => ev.type === "choices");
    expect(choicesEv?.type === "choices" && choicesEv.choices.length).toBe(1);
  });
});

describe("onEnter effects", () => {
  it("applies onEnter when entering a node", () => {
    const story: Story = {
      meta: { title: "OnEnter", start: "a" },
      variables: { score: { type: "number", initial: 0, min: 0, max: 100 } },
      nodes: {
        a: {
          lines: [{ text: "hi" }],
          onEnter: [{ op: "add", var: "score", value: 10 }],
          ending: { title: "end" },
        },
      },
    };
    const e = create(story);
    expect(e.state.vars.score).toBe(10);
  });
});
