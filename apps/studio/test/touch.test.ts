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
});
