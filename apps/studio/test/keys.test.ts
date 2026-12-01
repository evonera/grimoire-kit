// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { inMenu } from "../src/lib/keys.ts";

describe("inMenu (the Delete key guard)", () => {
  it("is true inside an open menu and on the menubar", () => {
    document.body.innerHTML = `<div role="menubar"><button id="t" role="menuitem">Scene</button></div><div role="menu"><div id="i" role="menuitem">Delete scene…</div></div>`;
    expect(inMenu(document.getElementById("t"))).toBe(true);
    expect(inMenu(document.getElementById("i"))).toBe(true);
  });

  it("is false on the page, on the body and for no target", () => {
    document.body.innerHTML = `<main><button id="b">Play</button></main>`;
    expect(inMenu(document.getElementById("b"))).toBe(false);
    expect(inMenu(document.body)).toBe(false);
    expect(inMenu(null)).toBe(false);
  });
});
