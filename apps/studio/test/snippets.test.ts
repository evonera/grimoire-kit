import { describe, expect, it } from "vitest";
import { validate } from "@grimoire/engine";
import type { Story } from "@grimoire/engine";
import { SNIPPETS, insertSnippet } from "../src/lib/snippets.ts";
import type { SnippetId } from "../src/lib/snippets.ts";
import { blankStory, limitProblems } from "../src/lib/ops.ts";
import { TEMPLATES } from "../src/templates/index.ts";
import { commit, initHistory, undo } from "../src/lib/history.ts";

const ALL = SNIPPETS.map((s) => s.id);

/** Scenes reachable from the start, following every link. */
function reachable(s: Story): Set<string> {
  const seen = new Set<string>();
  const todo = [s.meta.start];
  while (todo.length) {
    const id = todo.pop() as string;
    if (seen.has(id) || !s.nodes[id]) continue;
    seen.add(id);
    const n = s.nodes[id]!;
    if (n.next) todo.push(n.next);
    for (const c of n.choices ?? []) todo.push(c.go);
  }
  return seen;
}

describe("snippets", () => {
  // start has `next`, fork has `choices`, left has an `ending`.
  for (const at of ["start", "fork", "left"]) {
    it.each(ALL)(`%s after a scene like "${at}": 0 errors, 0 warnings, nothing cut off`, (id) => {
      const before = blankStory();
      const r = insertSnippet(before, at, id as SnippetId);
      if (!r.ok) throw new Error(r.message);
      expect(validate(r.story)).toEqual([]);
      expect(limitProblems(r.story)).toEqual([]);
      const reach = reachable(r.story);
      for (const old of Object.keys(before.nodes)) expect(reach.has(old), old).toBe(true);
      for (const added of r.added) expect(r.story.nodes[added], added).toBeDefined();
      expect(JSON.stringify(r.story)).toMatch(/\[[A-Z][^\]]+\]/);
      expect(before).toEqual(blankStory()); // pure: the input is untouched
    });
  }

  it("inserting twice gives unique ids and stays valid", () => {
    let s = blankStory();
    for (const id of ALL) {
      const r = insertSnippet(s, "start", id);
      if (!r.ok) throw new Error(r.message);
      s = r.story;
    }
    for (const id of ALL) {
      const r = insertSnippet(s, "left", id);
      if (!r.ok) throw new Error(r.message);
      s = r.story;
    }
    expect(validate(s).filter((d) => d.severity === "error")).toEqual([]);
    expect(Object.keys(s.nodes)).toEqual(expect.arrayContaining(["fork", "fork_2", "hub", "hub_2", "quiz_question", "quiz_question_2"]));
  });

  it("works on every template and reuses variables of the right type", async () => {
    for (const t of TEMPLATES) {
      const s = await t.load();
      for (const id of ALL) {
        const r = insertSnippet(s, s.meta.start, id);
        if (!r.ok) throw new Error(`${t.id}/${id}: ${r.message}`);
        expect(validate(r.story).filter((d) => d.severity === "error"), `${t.id}/${id}`).toEqual([]);
      }
    }
    const quizzed = insertSnippet(blankStory(), "start", "quiz");
    if (!quizzed.ok) throw new Error();
    const again = insertSnippet(quizzed.story, "left", "quiz");
    if (!again.ok) throw new Error();
    expect(Object.keys(again.story.variables)).toEqual(["score"]);
    const clash: Story = { ...blankStory(), variables: { score: { type: "string", initial: "x" } }, nodes: { ...blankStory().nodes, start: { lines: [{ text: "{score}" }], next: "fork" } } };
    const r = insertSnippet(clash, "start", "quiz");
    expect(r.ok && Object.keys(r.story.variables)).toEqual(["score", "score_2"]);
  });

  it("dialogue uses existing speakers first and adds placeholders only when needed", () => {
    const r = insertSnippet(blankStory(), "start", "dialogue");
    if (!r.ok) throw new Error();
    expect(r.story.speakers).toEqual({ speaker_a: { name: "[Speaker A]", color: "#e0b93a" }, speaker_b: { name: "[Speaker B]", color: "#8fb3d9" } });
    expect(r.story.nodes.start!.lines).toHaveLength(4);
    const withOne: Story = { ...blankStory(), speakers: { mara: { name: "Mara" } }, nodes: { ...blankStory().nodes, start: { lines: [{ speaker: "mara", text: "Hi" }], next: "fork" } } };
    const r2 = insertSnippet(withOne, "start", "dialogue");
    expect(r2.ok && Object.keys(r2.story.speakers ?? {})).toEqual(["mara", "speaker_b"]);
  });

  it("is one undo step", () => {
    const r = insertSnippet(blankStory(), "start", "hub");
    if (!r.ok) throw new Error();
    let h = initHistory(blankStory());
    h = commit(h, r.story, 30, false, "insert hub");
    expect(undo(h).present).toEqual(blankStory());
  });

  it("refuses with a clear message when there is no room", () => {
    const big: Story = { ...blankStory(), nodes: { ...blankStory().nodes } };
    for (let i = 0; i < 296; i++) big.nodes[`n${i}`] = { lines: [{ text: "x" }], ending: { title: "x" } };
    const r = insertSnippet(big, "start", "fork");
    expect(!r.ok && r.message).toMatch(/adds 4 scenes; the story can hold only 0 more/);
    expect(insertSnippet(blankStory(), "nope", "fork").ok).toBe(false);
  });
});

describe("cast presets", () => {
  it("adds every preset with a placeholder name, a colour, no sprite, and a free id", async () => {
    const { CAST_PRESETS, addPreset } = await import("../src/lib/castPresets.ts");
    expect(CAST_PRESETS.map((p) => p.label)).toEqual(["Detective", "Rival", "Mentor", "Companion", "Antagonist", "Ship AI"]);
    let s = blankStory("Cast");
    for (const p of CAST_PRESETS) {
      const r = addPreset(s, p.id)!;
      s = r.story;
      const sp = s.speakers![r.id]!;
      expect(sp.name).toMatch(/^\[.+\]$/);
      expect(sp.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(sp).not.toHaveProperty("sprite");
    }
    const again = addPreset(s, "rival")!;
    expect(again.id).not.toBe("rival");
    expect(Object.keys(again.story.speakers!)).toHaveLength(Object.keys(s.speakers!).length + 1);
    expect(addPreset(s, "nope")).toBeNull();
    expect(validate(again.story).filter((p) => p.severity === "error")).toEqual([]);
  });
});

describe("snippet order", () => {
  it("lists new scenes right after the host scene", () => {
    const s = blankStory("Order");
    const keys = Object.keys(s.nodes);
    const at = keys[0]!;
    const r = insertSnippet(s, at, "fork");
    if (!r.ok) throw new Error(r.message);
    const after = Object.keys(r.story.nodes);
    expect(after.slice(0, 1 + r.added.length)).toEqual([at, ...r.added]);
    expect(after.slice(1 + r.added.length)).toEqual(keys.slice(1));
  });
});
