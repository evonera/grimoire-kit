import { describe, expect, it } from "vitest";
import { validate } from "@grimoire/engine";
import type { Story } from "@grimoire/engine";
import { blankStory } from "../src/lib/ops.ts";
import { exportStory, importStory } from "../src/lib/io.ts";
import { commit, initHistory, undo } from "../src/lib/history.ts";
import { editBar, hudOf, newBar, numberVars, withHud, withoutVariable } from "../src/lib/hudEdit.ts";

const story = (): Story => ({ ...blankStory(), variables: { courage: { type: "number", initial: 3, min: 0, max: 8 }, torch: { type: "boolean", initial: true }, name: { type: "string", initial: "" } } });

describe("hud editing", () => {
  it("only number variables can be shown", () => {
    expect(numberVars(story())).toEqual(["courage"]);
  });
  it("a new bar takes the variable's max and a plain label; none without a number variable", () => {
    expect(newBar(story())).toEqual({ label: "Courage", var: "courage", max: 8 });
    expect(newBar(blankStory())).toBeUndefined();
  });
  it("refuses a max of 0 or a long label with a plain message", () => {
    const bars = [{ label: "A", var: "courage", max: 8 }];
    const a = editBar(bars, 0, { max: 0 });
    expect(a.ok ? "" : a.message).toMatch(/above zero/);
    expect(editBar(bars, 0, { label: "x".repeat(25) }).ok).toBe(false);
    expect(editBar(bars, 0, { max: 20 }).ok).toBe(true);
  });
  it("round trips through export/import and validates; removing the last bar drops the field", () => {
    const s = withHud(story(), [{ label: "Courage", var: "courage", max: 8, color: "#336699" }]);
    const r = importStory(exportStory(s));
    expect(r.ok && r.story.meta.hud).toEqual(hudOf(s));
    expect(validate(s).filter((d) => d.severity === "error")).toEqual([]);
    expect("hud" in withHud(s, []).meta).toBe(false);
  });
  it("a bar on a variable that was later turned into text shows up as E013 in the validator", () => {
    const s = withHud(story(), [{ label: "Courage", var: "courage", max: 8 }]);
    const broken = { ...s, variables: { ...s.variables, courage: { type: "string", initial: "" } } } as Story;
    expect(validate(broken).map((d) => d.code)).toContain("E013");
  });
  it("undo removes an added bar", () => {
    const h0 = initHistory(story());
    const h1 = commit(h0, withHud(h0.present, [newBar(h0.present)!]), 50, false, "Add status bar");
    expect(hudOf(h1.present)).toHaveLength(1);
    expect(hudOf(undo(h1).present)).toHaveLength(0);
  });
});

describe("deleting a variable", () => {
  it("drops the bars that show it and leaves the others", () => {
    const s0 = story();
    const s1 = withHud(s0, [newBar(s0)!, { label: "Other", var: "other", max: 5 }]);
    const s2 = withoutVariable({ ...s1, variables: { ...s1.variables, other: { type: "number", initial: 0 } } }, "courage");
    expect(s2.variables.courage).toBeUndefined();
    expect(hudOf(s2).map((b) => b.var)).toEqual(["other"]);
    expect(withoutVariable(s0, "courage").meta.hud).toBeUndefined();
  });
});
