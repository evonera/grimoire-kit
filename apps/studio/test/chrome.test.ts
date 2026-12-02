import { describe, expect, it } from "vitest";
import { hiddenChrome } from "../src/lib/chrome.ts";

describe("hiddenChrome", () => {
  it("keeps every bar when nothing is focused or the screen is tall", () => {
    expect(hiddenChrome(170, null)).toEqual({ bottomBar: false, tabStrip: false, header: false });
    expect(hiddenChrome(460, "main")).toEqual({ bottomBar: false, tabStrip: false, header: false });
  });
  it("hides the bottom bar and tab strip for a focused field on a short screen", () => {
    expect(hiddenChrome(375, "main")).toEqual({ bottomBar: true, tabStrip: true, header: false });
  });
  it("also hides the top bar on a tiny screen, but never the bar holding the focused field", () => {
    expect(hiddenChrome(170, "main").header).toBe(true);
    expect(hiddenChrome(170, "header")).toEqual({ bottomBar: true, tabStrip: false, header: false });
  });
});
