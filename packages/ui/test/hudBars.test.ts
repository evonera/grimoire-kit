import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HudBars, barFill } from "../src/HudBars.tsx";

describe("barFill", () => {
  it("is value over max, clamped to 0..1", () => {
    expect(barFill(5, 10)).toBe(0.5);
    expect(barFill(-3, 10)).toBe(0);
    expect(barFill(99, 10)).toBe(1);
  });
  it("is empty for a missing, text, NaN value or a bad max", () => {
    for (const v of [undefined, "7", true, Number.NaN, Infinity]) expect(barFill(v, 10)).toBe(0);
    expect(barFill(5, 0)).toBe(0);
  });
});

describe("HudBars", () => {
  const html = (bars: never, vars: Record<string, never>) => renderToStaticMarkup(createElement(HudBars, { bars, vars }));
  it("draws a labelled meter with the width and colour", () => {
    const out = html([{ label: "Health", var: "hp", max: 10, color: "#aa3300" }] as never, { hp: 4 as never });
    expect(out).toContain('role="meter"');
    expect(out).toContain('aria-valuetext="4 of 10"');
    expect(out).toContain("width:40%");
    expect(out).toContain("background:#aa3300");
  });
  it("ignores a colour that is not #rrggbb, and shows 0 for a missing variable", () => {
    const out = html([{ label: "X", var: "gone", max: 5, color: "red;position:fixed" }] as never, {});
    expect(out).not.toContain("position:fixed");
    expect(out).toContain("width:0%");
    expect(out).toContain("0/5");
  });
});
