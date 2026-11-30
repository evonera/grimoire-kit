// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { JumpPalette } from "../src/components/JumpPalette.tsx";
import { blankStory } from "../src/lib/ops.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  // jsdom lacks these; cmdk and Radix use them.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function mount(props: Partial<Parameters<typeof JumpPalette>[0]> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const calls = { onPick: vi.fn(), onOpenChange: vi.fn(), onAdd: vi.fn(), onMap: vi.fn(), onExport: vi.fn() };
  act(() => root!.render(createElement(JumpPalette, { open: true, story: blankStory(), ...calls, ...props })));
  return calls;
}

describe("Jump palette (Ctrl/Cmd+K)", () => {
  it("renders instead of crashing, lists every scene and the actions", () => {
    mount();
    const options = [...document.querySelectorAll("[role=option]")].map((o) => o.textContent ?? "");
    for (const id of ["start", "fork", "left", "right"]) expect(options.some((t) => t.includes(id))).toBe(true);
    expect(options.some((t) => t.includes("Add a scene"))).toBe(true);
    expect(document.querySelector("[cmdk-input]")).not.toBeNull();
  });

  it("picking a scene calls onPick with its id and closes the palette", () => {
    const calls = mount();
    const fork = [...document.querySelectorAll("[role=option]")].find((o) => o.textContent?.includes("fork")) as HTMLElement;
    act(() => fork.click());
    expect(calls.onPick).toHaveBeenCalledWith("fork");
    expect(calls.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("an action runs its callback", () => {
    const calls = mount();
    const add = [...document.querySelectorAll("[role=option]")].find((o) => o.textContent?.includes("Add a scene")) as HTMLElement;
    act(() => add.click());
    expect(calls.onAdd).toHaveBeenCalledTimes(1);
  });
});
