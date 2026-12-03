// @vitest-environment jsdom
// Round 4: Ctrl/Cmd+Z undoes a delete from a field you did not type in (N1), the delete toast goes away on any undo (N3),
// and switches and Close buttons are at least 36 px (44 px on touch) (M1).
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Story } from "@grimoire/engine";

const dismissed: string[] = [];
const toasts: Array<{ msg: string; opts?: { id?: string; action?: { label: string; onClick: () => void } } }> = [];
vi.mock("sonner", () => {
  const t = Object.assign((msg: string, opts?: never) => void toasts.push({ msg, opts }), {
    success: (msg: string) => void toasts.push({ msg }),
    error: (msg: string) => void toasts.push({ msg }),
    warning: (msg: string) => void toasts.push({ msg }),
    info: (msg: string) => void toasts.push({ msg }),
    dismiss: (id: string) => void dismissed.push(id),
  });
  return { toast: t };
});
vi.mock("../src/components/ai/AiContext.tsx", () => {
  const client = { status: { fake: false, gemini: false, fal: false }, ready: () => false, spend: { busy: false, left: () => 0, caps: { story: 0, image: 0 } } };
  return { useAi: () => ({ openSettings: () => {}, client, tick: 0 }), AiProvider: ({ children }: { children: unknown }) => children };
});
// What the fake "other tab" has stored. null = nothing newer, saves succeed.
const other: { stored: unknown } = { stored: null };
vi.mock("../src/lib/db.ts", async (orig) => {
  const real = await orig<typeof import("../src/lib/db.ts")>();
  return {
    ...real,
    putProject: () => Promise.resolve(),
    stashProject: () => {},
    putProjectIfUnchanged: () => Promise.resolve(other.stored ? { ok: false, stored: other.stored === "deleted" ? undefined : other.stored } : { ok: true }),
  };
});

const { Editor } = await import("../src/components/Editor.tsx");
const { TooltipProvider } = await import("../src/components/ui/tooltip.tsx");
const { blankStory } = await import("../src/lib/ops.ts");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
  Object.defineProperty(window, "innerWidth", { value: 1440, configurable: true });
});

let root: Root | null = null;
afterEach(async () => {
  // The delete handlers refocus a field after 60 ms; let that timer fire before the DOM goes.
  await new Promise((r) => setTimeout(r, 80));
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  toasts.length = 0;
  dismissed.length = 0;
  other.stored = null;
});

async function mount(story: Story) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(createElement(TooltipProvider, null, createElement(Editor, { project: { id: "p1", story, updatedAt: 1 }, onHome: () => {} }))));
}
const byLabel = (l: string) => document.querySelector<HTMLInputElement>(`[aria-label="${l}"]`);
const type = async (el: HTMLInputElement, v: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
const click = async (el: Element | null | undefined) => act(async () => (el as HTMLElement).click());


const key = (el: Element, k: string, shift = false) => act(async () => void el.dispatchEvent(new KeyboardEvent("keydown", { key: k, ctrlKey: true, shiftKey: shift, bubbles: true, cancelable: true })));
const twoLines = () => {
  const s = blankStory();
  s.nodes.start!.lines = [{ text: "one" }, { text: "two" }];
  return s;
};

describe("N1: Ctrl+Z in the neighbour field after Delete line", () => {
  it("undoes the delete when the field was not typed in", async () => {
    await mount(twoLines());
    await click(byLabel("Delete line 2"));
    const field = byLabel("Line 1 text")!;
    await act(async () => field.focus());
    await key(field, "z");
    expect(byLabel("Line 2 text")?.value).toBe("two");
  });

  it("leaves the keys to the browser once you typed in that field", async () => {
    await mount(twoLines());
    await click(byLabel("Delete line 2"));
    const field = byLabel("Line 1 text")!;
    await act(async () => field.focus());
    await type(field, "one!");
    await key(field, "z");
    expect(byLabel("Line 2 text")).toBeNull();
    // Moving focus away and back clears it: nothing of its own to undo any more.
    await act(async () => byLabel("Story title")!.focus());
    await act(async () => field.focus());
    await key(field, "z");
    expect(byLabel("Line 1 text")?.value).toBe("one");
    await key(field, "z");
    expect(byLabel("Line 2 text")?.value).toBe("two");
  });

  it("works for a deleted choice too", async () => {
    const s = blankStory();
    s.nodes.start!.choices = [{ text: "a", go: "start" }, { text: "b", go: "start" }];
    delete s.nodes.start!.next;
    delete s.nodes.start!.ending;
    await mount(s);
    await click(byLabel("Delete Choice 2"));
    expect(byLabel("Choice 2 text")).toBeNull();
    const field = byLabel("Choice 1 text")!;
    await act(async () => field.focus());
    await key(field, "z");
    expect(byLabel("Choice 2 text")?.value).toBe("b");
  });
});

describe("N3: the delete toast leaves when the edit is undone", () => {
  const lastId = () => toasts.find((x) => x.msg === "Deleted line 2.")!.opts!.id!;
  it("by Ctrl+Z", async () => {
    await mount(twoLines());
    await click(byLabel("Delete line 2"));
    const id = lastId();
    expect(id).toBeTruthy();
    await key(document.body, "z");
    expect(dismissed).toContain(id);
  });
  it("by the toolbar Undo", async () => {
    await mount(twoLines());
    await click(byLabel("Delete line 2"));
    const id = lastId();
    await click(document.querySelector('button[aria-label="Undo"]'));
    expect(dismissed).toContain(id);
  });
  it("not before any undo", async () => {
    await mount(twoLines());
    await click(byLabel("Delete line 2"));
    expect(dismissed).toEqual([]);
  });
});
