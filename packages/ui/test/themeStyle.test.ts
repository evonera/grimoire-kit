import { describe, expect, it } from "vitest";
import type { Story } from "@grimoire/engine";
import { playerStyle } from "../src/themeStyle.ts";
import hollow from "../../../apps/the-hollow/story.json";
import dungeon from "../../../apps/exam-dungeon/story.json";

const withTheme = (theme: unknown) => ({ meta: { title: "T", start: "a", theme }, variables: {}, nodes: {} }) as unknown as Story;

describe("playerStyle", () => {
  it("applies the story's theme object when the app passes no theme", () => {
    const s = playerStyle(withTheme({ bg: "#101010", text: "#f0f0f0", accent: "#ff8800", font: "mono" }), undefined, 1);
    expect(s["--gk-bg"]).toBe("#101010");
    expect(s["--gk-accent"]).toBe("#ff8800");
    expect(s["--gk-font"]).toContain("monospace");
    expect(s["--gk-text-scale"]).toBe("1");
  });
  it("lets the theme prop win, key by key", () => {
    const s = playerStyle(withTheme({ preset: "paper" }), { "--gk-bg": "#000000" }, 1.2);
    expect(s["--gk-bg"]).toBe("#000000");
    expect(s["--gk-text"]).toBe("#111111");
  });
  it("leaves both games exactly as the app theme prop made them (their story themes are old labels)", () => {
    const prop = { "--gk-bg": "#0b1020", "--gk-accent": "#e0a030" };
    for (const story of [hollow, dungeon] as unknown as Story[]) {
      expect(typeof story.meta.theme).toBe("string");
      expect(playerStyle(story, prop, 1)).toEqual({ ...prop, "--gk-text-scale": "1" });
    }
  });
  it("ignores a bad theme object instead of throwing", () => {
    expect(playerStyle(withTheme({ bg: "red" }), undefined, 1)).toEqual({ "--gk-text-scale": "1" });
  });
});
