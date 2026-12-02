import { describe, expect, it } from "vitest";
import { validate } from "@grimoire/engine";
import { blankStory } from "../src/lib/ops.ts";
import { exportStory, importStory } from "../src/lib/io.ts";
import { commit, initHistory, undo } from "../src/lib/history.ts";
import { choosePreset, editTheme, themeContrast, themeOf, withTheme } from "../src/lib/themeEdit.ts";

const ok = (r: ReturnType<typeof editTheme>) => (r.ok ? r.theme : (() => { throw new Error(r.message); })());

describe("editTheme", () => {
  it("takes a good colour, and starts from the ink preset so contrast has two real colours", () => {
    expect(ok(editTheme({}, { accent: "#ff8800" }))).toEqual({ preset: "ink", accent: "#ff8800" });
  });
  it("refuses a 3-digit hex, a colour name and an unknown font in plain words", () => {
    const a = editTheme({}, { bg: "#fff" });
    expect(a.ok ? "" : a.message).toMatch(/Background colour .*six hex digits/);
    expect(editTheme({}, { accent: "red" }).ok).toBe(false);
    const f = editTheme({}, { font: "Comic Sans" });
    expect(f.ok ? "" : f.message).toMatch(/not in the list/);
  });
  it("refuses text under 4.5:1 on the background, and keeps the old theme", () => {
    const t = { bg: "#202020", text: "#e0e0e0" };
    const r = editTheme(t, { text: "#303030" });
    expect(r.ok ? "" : r.message).toMatch(/contrast 1\.\d:1/);
    expect(themeContrast(t)).toBeGreaterThan(4.5);
  });
  it("clearing the last field leaves no theme", () => {
    expect(ok(editTheme({ font: "mono" }, { font: "" }))).toBeUndefined();
  });
  it("choosePreset replaces colours from the old look", () => {
    expect(ok(choosePreset("paper"))).toEqual({ preset: "paper" });
    expect(choosePreset("nope").ok).toBe(false);
  });
  it("an old text label reads as no theme", () => {
    const s = blankStory();
    s.meta.theme = "hollow";
    expect(themeOf(s)).toEqual({});
  });
});

describe("story theme in the Studio", () => {
  const themed = withTheme(blankStory(), { preset: "ember", accent: "#e0b84a" });
  it("survives JSON export and import", () => {
    const r = importStory(exportStory(themed));
    expect(r.ok && r.story.meta.theme).toEqual({ preset: "ember", accent: "#e0b84a" });
    expect(validate(themed)).toEqual([]);
  });
  it("an old story with a string theme still imports", () => {
    const s = blankStory();
    s.meta.theme = "hollow";
    const r = importStory(exportStory(s));
    expect(r.ok && r.story.meta.theme).toBe("hollow");
  });
  it("import refuses a bad colour, an unknown font and low contrast with a plain message", () => {
    for (const theme of [{ bg: "#fff" }, { font: "Papyrus" }, { bg: "#777777", text: "#808080" }]) {
      const r = importStory(exportStory(withTheme(blankStory(), theme)));
      expect(r.ok).toBe(false);
      expect(r.ok ? "" : r.message).toMatch(/theme was refused/);
    }
  });
  it("undo removes a theme edit", () => {
    const h0 = initHistory(blankStory());
    const h1 = commit(h0, withTheme(h0.present, { preset: "paper" }), 50, false, "Change theme");
    expect(themeOf(h1.present)).toEqual({ preset: "paper" });
    expect(themeOf(undo(h1).present)).toEqual({});
  });
});
