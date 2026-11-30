import { describe, expect, it } from "vitest";
import { validate } from "../src/validate.ts";
import { stats } from "../src/stats.ts";
import type { Story } from "../src/types.ts";

/**
 * Each rule code gets a minimal failing fixture built from a valid base
 * story, plus one positive test: the base story validates clean.
 */

function baseStory(): Story {
  return {
    meta: { title: "Base", start: "start" },
    variables: {
      courage: { type: "number", initial: 5, min: 0, max: 10 },
      has_map: { type: "boolean", initial: false },
    },
    speakers: { narrator: { name: "Narrator" } },
    assets: { images: { forest: "img/forest.png" } },
    nodes: {
      start: {
        lines: [{ text: "You stand at the trailhead.", speaker: "narrator" }],
        choices: [
          { text: "Follow the map", go: "cave", if: { var: "has_map", op: "==", value: true } },
          { text: "Walk in blind", go: "cave" },
        ],
      },
      cave: {
        lines: [{ text: "The cave mouth breathes cold." }],
        onEnter: [{ op: "add", var: "courage", value: 2 }],
        next: "the_end",
        scene: { image: "forest" },
      },
      the_end: {
        lines: [{ text: "Done." }],
        ending: { title: "End" },
      },
    },
  };
}

function codesOf(story: Story): string[] {
  return validate(story).map((d) => d.code);
}

describe("base story validates clean", () => {
  it("has zero errors and warnings", () => {
    const story = baseStory();
    const diags = validate(story);
    expect(diags).toEqual([]);
  });
});

describe("E001 — target does not exist", () => {
  it("fires when next points to a missing node", () => {
    const story = baseStory();
    story.nodes.cave!.next = "ghost_node";
    expect(codesOf(story)).toContain("E001");
  });
  it("fires when a choice target is missing", () => {
    const story = baseStory();
    story.nodes.start!.choices![1]!.go = "ghost_node";
    expect(codesOf(story)).toContain("E001");
  });
});

describe("E002 — no exit or more than one", () => {
  it("fires when a node has no exit", () => {
    const story = baseStory();
    delete story.nodes.cave!.next;
    expect(codesOf(story)).toContain("E002");
  });
  it("fires when a node has two exits", () => {
    const story = baseStory();
    story.nodes.cave!.ending = { title: "Doubled" };
    expect(codesOf(story)).toContain("E002");
  });
});

describe("E003 — unreachable node", () => {
  it("fires for an orphan node", () => {
    const story = baseStory();
    story.nodes.orphan = {
      lines: [{ text: "Nobody comes here." }],
      next: "the_end",
    };
    const diags = validate(story);
    expect(diags.some((d) => d.code === "E003" && d.nodeId === "orphan")).toBe(true);
  });
});

describe("E004 — undeclared variable or speaker", () => {
  it("fires for an undeclared variable in a condition", () => {
    const story = baseStory();
    story.nodes.start!.choices![0]!.if = { var: "ghost_var", op: "==", value: true };
    expect(codesOf(story)).toContain("E004");
  });
  it("fires for an undeclared variable in an effect", () => {
    const story = baseStory();
    story.nodes.cave!.onEnter = [{ op: "set", var: "ghost_var", value: 1 }];
    expect(codesOf(story)).toContain("E004");
  });
  it("fires for an undeclared speaker", () => {
    const story = baseStory();
    story.nodes.start!.lines.push({ text: "Hello", speaker: "ghost_speaker" });
    expect(codesOf(story)).toContain("E004");
  });
  it("fires for an undeclared variable in text interpolation", () => {
    const story = baseStory();
    story.nodes.start!.lines[0] = { text: "You have {ghost_var} options." };
    expect(codesOf(story)).toContain("E004");
  });
});

describe("E005 — missing asset", () => {
  it("fires when scene.image is not in assets", () => {
    const story = baseStory();
    story.nodes.cave!.scene = { image: "ghost_img" };
    expect(codesOf(story)).toContain("E005");
  });
});

describe("E006 — set literal out of type/range", () => {
  it("fires for a wrong type", () => {
    const story = baseStory();
    story.nodes.start!.choices![1] = {
      text: "Walk", go: "cave",
      effects: [{ op: "set", var: "has_map", value: "yes" }],
    };
    expect(codesOf(story)).toContain("E006");
  });
  it("fires for a value above max", () => {
    const story = baseStory();
    story.nodes.cave!.onEnter = [{ op: "set", var: "courage", value: 99 }];
    expect(codesOf(story)).toContain("E006");
  });
  it("fires for a value below min", () => {
    const story = baseStory();
    story.nodes.cave!.onEnter = [{ op: "set", var: "courage", value: -1 }];
    expect(codesOf(story)).toContain("E006");
  });
});

describe("E007 — effect on a constant", () => {
  it("fires for set on a constant", () => {
    const story = baseStory();
    story.variables.player_name = { type: "string", initial: "Mara", constant: true };
    story.nodes.cave!.onEnter = [{ op: "set", var: "player_name", value: "X" }];
    expect(codesOf(story)).toContain("E007");
  });
  it("fires for add on a constant", () => {
    const story = baseStory();
    story.variables.pi = { type: "number", initial: 3, constant: true };
    story.nodes.cave!.onEnter = [{ op: "add", var: "pi", value: 1 }];
    expect(codesOf(story)).toContain("E007");
  });
});

describe("E008 — cannot reach any ending", () => {
  it("fires for a node trapped in a cycle", () => {
    const story = baseStory();
    story.nodes.cave!.next = "start"; // cycle start <-> cave, no ending reachable
    // Note: start has a choice to cave, cave goes back to start; the_end unreachable too
    const diags = validate(story);
    expect(diags.some((d) => d.code === "E008")).toBe(true);
  });
  it("fires when there are no endings at all", () => {
    const story = baseStory();
    delete story.nodes.the_end!.ending;
    story.nodes.the_end!.next = "start";
    expect(codesOf(story)).toContain("E008");
  });
});

describe("E009 — all choices conditional (soft-lock)", () => {
  it("fires when every choice has an if", () => {
    const story = baseStory();
    story.nodes.start!.choices![1]!.if = { var: "courage", op: ">", value: 0 };
    const diags = validate(story);
    expect(diags.some((d) => d.code === "E009" && d.nodeId === "start")).toBe(true);
  });
});

describe("E010 — add on a non-number variable", () => {
  it("fires for add on a boolean", () => {
    const story = baseStory();
    story.nodes.cave!.onEnter = [{ op: "add", var: "has_map", value: 1 }];
    expect(codesOf(story)).toContain("E010");
  });
  it("fires for add with a non-number value", () => {
    const story = baseStory();
    story.nodes.cave!.onEnter = [{ op: "add", var: "courage", value: "x" }];
    expect(codesOf(story)).toContain("E010");
  });
});

describe("E011 — meta.start missing or not a node", () => {
  it("fires when meta.start points nowhere", () => {
    const story = baseStory();
    story.meta.start = "ghost_start";
    expect(codesOf(story)).toContain("E011");
  });
  it("fires when meta.start is absent", () => {
    const story = baseStory();
    delete (story.meta as { start?: string }).start;
    expect(codesOf(story)).toContain("E011");
  });
});

describe("W001 — variable never used", () => {
  it("fires for an unused variable", () => {
    const story = baseStory();
    story.variables.unused_var = { type: "number", initial: 0 };
    const diags = validate(story);
    expect(diags.some((d) => d.code === "W001")).toBe(true);
  });
});

describe("W002 — speaker never used", () => {
  it("fires for an unused speaker", () => {
    const story = baseStory();
    story.speakers = { ghost_speaker: { name: "Ghost" }, narrator: { name: "N" } };
    const diags = validate(story);
    expect(diags.some((d) => d.code === "W002")).toBe(true);
  });
});

describe("W003 — asset never referenced", () => {
  it("fires for an unused image", () => {
    const story = baseStory();
    story.assets!.images!.unused_img = "img/unused.png";
    const diags = validate(story);
    expect(diags.some((d) => d.code === "W003")).toBe(true);
  });
  it("fires for an unused sfx", () => {
    const story = baseStory();
    story.assets!.sfx = { unused_sfx: "audio/x.mp3" };
    const diags = validate(story);
    expect(diags.some((d) => d.code === "W003")).toBe(true);
  });
});

describe("warning vs error severity", () => {
  it("warnings do not count as errors", () => {
    const story = baseStory();
    story.variables.unused_var = { type: "number", initial: 0 };
    const diags = validate(story);
    expect(diags.every((d) => d.severity === "warning")).toBe(true);
    expect(diags.length).toBeGreaterThan(0);
  });
});

describe("validate/stats never throw on malformed input", () => {
  const meta = { title: "T", start: "a" };
  const inputs: Array<[string, unknown]> = [
    ["no variables", { meta, nodes: {} }],
    ["no nodes", { meta, variables: {} }],
    ["empty object", {}],
    ["null", null],
    ["array", []],
    ["string", "story"],
    ["number", 42],
    ["lines not array", { meta, variables: {}, nodes: { a: { lines: "x", next: "a" } } }],
    ["choices not array", { meta, variables: {}, nodes: { a: { lines: [], choices: 5 } } }],
    // Found by Property 8: `delete` on an array element leaves a hole.
    ["choices with a hole", { meta, variables: {}, nodes: { a: { lines: [], choices: [,] } } }],
    ["node not object", { meta, variables: {}, nodes: { a: null } }],
    ["start is a prototype key", { meta: { title: "T", start: "toString" }, variables: {}, nodes: {} }],
  ];
  for (const [name, input] of inputs) {
    it(name, () => {
      const d = validate(input);
      expect(Array.isArray(d)).toBe(true);
      expect(d.some((x) => x.severity === "error")).toBe(true);
      expect(stats(input).nodeCount).toBe(0);
    });
  }
  it("reports E000 with the location", () => {
    expect(validate({})[0]?.code).toBe("E000");
    expect(validate({})[0]?.message).toContain("structurally malformed");
  });
});
