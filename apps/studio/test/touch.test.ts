import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("touch targets", () => {
  const studio = read("../src/index.css");
  it("covers buttons whose data-slot an asChild trigger replaced", () => {
    expect(studio).toContain('button[data-slot$="-trigger"]');
  });
  it("gives menubar and popover triggers a 44 px width too", () => {
    const widthRule = studio.slice(studio.indexOf("min-width: 44px") - 200, studio.indexOf("min-width: 44px"));
    expect(widthRule).toContain("menubar-trigger");
    expect(widthRule).toContain("popover-trigger");
  });
  it("keeps the save slot buttons at 44 px on every width", () => {
    const ui = read("../../../packages/ui/src/theme.css");
    const rule = ui.slice(ui.indexOf(".gk-slot__actions .gk-btn {"));
    expect(rule.slice(0, 80)).toContain("min-height: 44px");
  });
  it("raises the menubar and tab items to 36 px from 1024 px, before the 44 px touch rule", () => {
    const i = studio.indexOf("(min-width: 1024px) and (pointer: fine)");
    expect(i).toBeGreaterThan(-1);
    expect(i).toBeLessThan(studio.indexOf("@media (pointer: coarse)"));
    const block = studio.slice(i, studio.indexOf("@media (pointer: coarse)"));
    expect(block).toContain('[data-slot="menubar-trigger"]');
    expect(block).toContain('[data-slot="tabs-trigger"]');
    expect(block).toContain("min-height: 36px");
  });
});

describe("M1: hit areas", () => {
  const css = read("../src/index.css");
  const fine = css.slice(css.indexOf("(min-width: 1024px) and (pointer: fine)"), css.indexOf("@media (pointer: coarse)"));
  const coarse = css.slice(css.indexOf("@media (pointer: coarse)"));
  it("fine pointer: switch box 44 x 36, Close at least 36 wide", () => {
    expect(fine).toMatch(/\[data-slot="switch"\]\[data-size="default"\] \{\s*width: 44px;\s*height: 36px;/);
    expect(fine).toContain('[data-slot="sheet-close"]');
    expect(fine).toMatch(/min-width: 36px;\s*min-height: 36px/);
  });
  it("touch: switch box 51 x 44, every Close 44", () => {
    expect(coarse).toMatch(/\[data-slot="switch"\]\[data-size="default"\] \{\s*width: 51px;\s*height: 44px;/);
    expect(coarse.match(/\[data-slot="sheet-close"\]/g)?.length).toBe(2);
  });
});
