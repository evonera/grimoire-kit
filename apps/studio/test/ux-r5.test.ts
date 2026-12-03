// Round 5: labels hold the visible text (M2, M3), same-minute stories read differently, linked files that stayed with the game are not requested (M1).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Story } from "@grimoire/engine";
import { editedLabels } from "../src/lib/editedLabels";
import { isUnbundledPath, withoutUnbundled } from "../src/lib/utils";
import { nodeLabel } from "../src/components/StoryGraph";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const p = (id: string, title: string, updatedAt: number) => ({ id, updatedAt, story: { meta: { title } } });

describe("editedLabels", () => {
  const t = new Date(2026, 11, 3, 10, 5, 10).getTime();
  it("leaves a lone story as the plain minute", () => {
    const l = editedLabels([p("a", "Tale", t)]);
    expect(l.get("a")).not.toContain("#");
  });
  it("numbers stories that share a title and a minute, oldest first", () => {
    const l = editedLabels([p("a", "Tale", t + 5000), p("b", "Tale", t), p("c", "Other", t)]);
    expect(l.get("b")).toMatch(/#1$/);
    expect(l.get("a")).toMatch(/#2$/);
    expect(l.get("c")).not.toContain("#");
  });
  it("does not number the same title in different minutes", () => {
    const l = editedLabels([p("a", "Tale", t), p("b", "Tale", t + 120000)]);
    expect([...l.values()].some((v) => v.includes("#"))).toBe(false);
  });
});

describe("nodeLabel", () => {
  it("starts with the visible id and preview", () => {
    expect(nodeLabel("start", "You wake up", true)).toBe("start You wake up, start scene");
    expect(nodeLabel("fork", "", false, "error")).toBe("fork, scene, has errors");
  });
});

describe("unbundled assets", () => {
  it("tells relative paths from loadable URLs", () => {
    expect(isUnbundledPath("assets/img/bg.svg")).toBe(true);
    expect(isUnbundledPath("data:image/png;base64,AA")).toBe(false);
    expect(isUnbundledPath("https://x.test/a.png")).toBe(false);
  });
  it("drops them from the preview story only", () => {
    const s = { assets: { images: { a: "assets/a.svg", b: "data:image/png;base64,AA" } } } as unknown as Story;
    expect(withoutUnbundled(s).assets).toEqual({ images: { b: "data:image/png;base64,AA" } });
    expect(s.assets).toEqual({ images: { a: "assets/a.svg", b: "data:image/png;base64,AA" } });
  });
});

describe("landmarks and names", () => {
  it("Home is the page's main and the quiz card has no aria-label of its own", () => {
    const home = read("../src/components/Home.tsx");
    expect(home).toMatch(/<main className="h-full overflow-y-auto">/);
    expect(home).not.toContain("Open the quiz builder");
  });
  it("the player root is a main", () => {
    expect(read("../../../packages/ui/src/GrimoirePlayer.tsx")).toContain('<main className="gk-player"');
  });
});

describe("Variables table header (N3)", () => {
  it("names the action column for screen readers", () => {
    expect(read("../src/components/VariablesTab.tsx")).toContain('<span className="sr-only">Actions</span>');
  });
});
