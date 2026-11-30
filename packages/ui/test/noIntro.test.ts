import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// The player has no DOM test setup, so assert the wiring statically:
// without `intro` the engine autostarts exactly as before and no title renders.
const src = readFileSync(new URL("../src/GrimoirePlayer.tsx", import.meta.url), "utf8");

describe("GrimoirePlayer without intro", () => {
  it("autostarts when there is no intro", () => {
    expect(src).toContain("useEngine(story, autoStart && (!intro || started))");
  });
  it("shows the title only when intro is set and not started", () => {
    expect(src).toContain("const showIntro = !!intro && !started;");
  });
});
