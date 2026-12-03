import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Firefox holds the window load event while an autoplay-refused Audio sits half-loaded (The Hollow never finished loading).
// There is no DOM setup here, so assert the wiring statically.
const src = readFileSync(new URL("../src/AudioManager.tsx", import.meta.url), "utf8");

describe("AudioManager", () => {
  it("starts music and sfx only after the window load event", () => {
    expect(src.match(/document\.readyState === "complete"/g)).toHaveLength(2);
    expect(src.match(/addEventListener\("load"/g)).toHaveLength(2);
    expect(src.match(/removeEventListener\("load"/g)).toHaveLength(2);
  });
});
