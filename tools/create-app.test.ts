import { describe, it, expect } from "vitest";
import { mkdtempSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validate } from "../packages/engine/src/index.ts";
// @ts-expect-error plain .mjs tool, no type declarations
import { createApp, templateFiles, validateName, starterStory } from "./create-app.mjs";

describe("create-app", () => {
  it("writes every template file", () => {
    const dir = mkdtempSync(join(tmpdir(), "gk-"));
    const target = createApp("my-game", dir);
    for (const rel of Object.keys(templateFiles("my-game"))) {
      expect(existsSync(join(target, rel))).toBe(true);
    }
    const pkg = JSON.parse(readFileSync(join(target, "package.json"), "utf-8"));
    expect(pkg.name).toBe("my-game");
    expect(pkg.dependencies["@grimoire/ui"]).toBe("workspace:*");
  });

  it("starter story has no validator errors or warnings", () => {
    const story = JSON.parse(starterStory("x"));
    expect(Object.keys(story.nodes)).toHaveLength(4);
    expect(validate(story)).toEqual([]);
  });

  it("refuses bad names and existing folders", () => {
    for (const bad of ["", "Bad", "1abc", "a_b", "a b", "../x", "a/b"]) {
      expect(validateName(bad)).not.toBeNull();
    }
    expect(validateName("ok-name2")).toBeNull();
    const dir = mkdtempSync(join(tmpdir(), "gk-"));
    createApp("dup", dir);
    expect(() => createApp("dup", dir)).toThrow(/already exists/);
    expect(() => createApp("Bad", dir)).toThrow(/Invalid app name/);
  });
});
