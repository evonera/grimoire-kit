// @vitest-environment jsdom
// Audit r3 fixes: two-tab saves (B1), plain problem text (B5), the validator text (B7), blank story (B8),
// delete with Undo (B4), return focus (B3), and restore without duplicates (B10).
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Story } from "@grimoire/engine";
import { stats, validate } from "@grimoire/engine";

const toasts: Array<{ msg: string; opts?: { action?: { label: string; onClick: () => void } } }> = [];
vi.mock("sonner", () => {
  const t = Object.assign((msg: string, opts?: never) => void toasts.push({ msg, opts }), {
    success: (msg: string) => void toasts.push({ msg }),
    error: (msg: string) => void toasts.push({ msg }),
    warning: (msg: string) => void toasts.push({ msg }),
    info: (msg: string) => void toasts.push({ msg }),
    dismiss: () => {},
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
const { ValidatorPanel } = await import("../src/components/ValidatorPanel.tsx");
const { TooltipProvider } = await import("../src/components/ui/tooltip.tsx");
const { blankStory } = await import("../src/lib/ops.ts");
const { plainProblem } = await import("../src/lib/problems.ts");
const { changedElsewhere } = await import("../src/lib/db.ts");
const { openerOf } = await import("../src/lib/focus.ts");
const { BackupPanel } = await import("../src/components/BackupPanel.tsx");
const { planRestore, BACKUP_FORMAT } = await import("../src/lib/backup.ts");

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
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  toasts.length = 0;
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

describe("B1: a second tab does not get overwritten", () => {
  it("changedElsewhere compares the stored time with the one this tab read", () => {
    const p = { id: "a", story: blankStory(), updatedAt: 10 };
    expect(changedElsewhere(p, 10)).toBe(false);
    expect(changedElsewhere(p, 9)).toBe(true);
    expect(changedElsewhere(undefined, 0)).toBe(false);
  });

  it("shows the conflict dialog instead of saving, and Load the newer copy swaps in the other tab's story", async () => {
    const newer = blankStory("TWOTAB");
    other.stored = { id: "p1", story: newer, updatedAt: 99 };
    await mount(blankStory("Mine"));
    await type(byLabel("Story title")!, "Mine!");
    await act(async () => void (await new Promise((r) => setTimeout(r, 650))));
    const dlg = document.querySelector('[data-testid="conflict-dialog"]');
    expect(dlg?.textContent).toMatch(/changed in another tab/);
    expect(document.querySelector('[data-testid="save-state"]')?.textContent).toMatch(/Not saved/);
    other.stored = null;
    await click([...document.querySelectorAll("button")].find((b) => b.textContent === "Load the newer copy"));
    expect(byLabel("Story title")?.value).toBe("TWOTAB");
    expect(document.querySelector('[data-testid="conflict-dialog"]')).toBeNull();
  });
});

describe("B5 and B7: plain problems", () => {
  it("says a new empty scene is not connected, in words, with no code", () => {
    const s = blankStory();
    s.nodes.new_scene = { lines: [{ text: "" }], ending: { title: "x" } };
    const d = validate(s).find((x) => x.code === "E003")!;
    expect(plainProblem(d)).toMatch(/Not connected yet: no choice leads to “new_scene”/);
    expect(plainProblem({ ...d, code: "W001", message: 'Variable "coins" is declared but never used' })).toMatch(/“coins”/);
    for (const x of validate(s)) expect(plainProblem(x)).not.toMatch(/\b[EW]\d{3}\b/);
  });

  it("the status box reads 'Ready to play 1 warning' with a space, and the list hides codes", async () => {
    const s = blankStory();
    s.variables.coins = { type: "number", initial: 0 };
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => root!.render(createElement(ValidatorPanel, { diagnostics: validate(s), stats: stats(s), onSelect: () => {} })));
    expect(document.querySelector('[data-testid="validator-state"]')?.textContent).toBe("Ready to play 1 warning to look at. They are listed below.");
    expect(document.querySelector("section")?.textContent).not.toMatch(/W001/);
    expect(document.querySelector('[data-code="W001"]')).not.toBeNull();
  });
});

describe("B8: Blank story", () => {
  it("has real ending names and the editor opens on the start scene", async () => {
    const s = blankStory();
    expect(s.nodes.left?.ending?.title).not.toBe("Home");
    await mount(s);
    expect(byLabel("Story title")).not.toBeNull();
    const sceneId = [...document.querySelectorAll("label")].find((l) => l.textContent?.includes("Scene id"))!;
    expect((document.getElementById(sceneId.getAttribute("for")!) as HTMLInputElement).value).toBe("start");
  });
});

describe("B4: delete a line with Undo", () => {
  it("toasts with Undo, and Undo puts the line back where it was", async () => {
    const s = blankStory();
    s.nodes.start!.lines = [{ text: "one" }, { text: "two" }];
    await mount(s);
    expect(byLabel("Line 2 text")?.value).toBe("two");
    await click(byLabel("Delete line 2"));
    expect(byLabel("Line 2 text")).toBeNull();
    const t = toasts.find((x) => x.msg === "Deleted line 2.")!;
    expect(t.opts?.action?.label).toBe("Undo");
    await act(async () => t.opts!.action!.onClick());
    expect(byLabel("Line 2 text")?.value).toBe("two");
    expect(byLabel("Line 1 text")?.value).toBe("one");
  });

  it("the disabled Delete line button points at the reason", async () => {
    await mount(blankStory());
    const btn = byLabel("Delete line 1")!;
    expect(btn.disabled).toBe(true);
    expect(document.getElementById(btn.getAttribute("aria-describedby")!)?.textContent).toMatch(/at least one line/);
  });
});

describe("B6: Set as start scene", () => {
  it("toasts, and warns when the new start has no way on", async () => {
    await mount(blankStory());
    // Open the ending scene "left" from the scene list, then use the Scene menu.
    await click([...document.querySelectorAll("button")].find((b) => /^left\b/.test(b.textContent ?? "") || b.textContent?.startsWith("left")));
    const scene = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((b) => b.textContent === "Scene") as HTMLElement;
    await act(async () => scene.focus());
    await act(async () => void scene.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    const item = [...document.querySelectorAll('[role="menuitem"]')].find((i) => i.textContent?.includes("Set as start scene")) as HTMLElement;
    await act(async () => void item.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    expect(toasts.some((t) => /“left” is now the first scene, but it has no choice/.test(t.msg))).toBe(true);
  });
});

describe("B3: return focus", () => {
  it("openerOf gives a menu item's menu button, a plain element itself, and nothing for the page body", () => {
    document.body.innerHTML = '<button id="t">menu</button><div role="menu" aria-labelledby="t"><div role="menuitem" id="i">x</div></div><input id="f">';
    expect(openerOf(document.getElementById("i"))?.id).toBe("t");
    expect(openerOf(document.getElementById("f"))?.id).toBe("f");
    expect(openerOf(document.body)).toBeNull();
  });
});

describe("B10: restore without copies", () => {
  it("skipExisting leaves out ids already stored and counts them; the default keeps both", () => {
    const st = JSON.parse(JSON.stringify(blankStory("A"))) as Story;
    const file = JSON.stringify({ format: BACKUP_FORMAT, version: 1, createdAt: 1, projects: [{ id: "a", story: st, updatedAt: 1 }, { id: "b", story: st, updatedAt: 1 }] });
    const skip = planRestore(file, ["a"], () => "new", undefined, true);
    expect(skip).toMatchObject({ ok: true, renamed: 0, skipped: 1 });
    expect(skip.ok && skip.projects.map((p) => p.id)).toEqual(["b"]);
    const both = planRestore(file, ["a"], () => "new");
    expect(both).toMatchObject({ ok: true, renamed: 1, skipped: 0 });
    expect(both.ok && both.projects.map((p) => p.id)).toEqual(["new", "b"]);
  });
});

describe("Undo keeps your place", () => {
  it("Undo of Add scene goes back to the scene you were on, not to start", async () => {
    await mount(blankStory());
    await click([...document.querySelectorAll("button")].find((b) => b.textContent?.startsWith("fork")));
    const sceneId = () => {
      const l = [...document.querySelectorAll("label")].find((x) => x.textContent?.includes("Scene id"))!;
      return (document.getElementById(l.getAttribute("for")!) as HTMLInputElement).value;
    };
    expect(sceneId()).toBe("fork");
    const scene = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((b) => b.textContent === "Scene") as HTMLElement;
    await act(async () => scene.focus());
    await act(async () => void scene.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    const add = [...document.querySelectorAll('[role="menuitem"]')].find((i) => i.textContent?.includes("Add empty scene")) as HTMLElement;
    await act(async () => void add.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    expect(sceneId()).toBe("new_scene");
    await act(async () => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true })));
    expect(sceneId()).toBe("fork");
  });
});

describe("one red message at a time", () => {
  it("a page import error clears the Restore error", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const render = (otherError: string) => act(async () => root!.render(createElement(BackupPanel, { onRestored: () => {}, otherError })));
    await render("");
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const bad = new File(["{not json"], "b.json", { type: "application/json" });
    Object.defineProperty(input, "files", { value: [bad], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
    await act(async () => void (await new Promise((r) => setTimeout(r, 50))));
    expect(document.querySelector('[role="alert"]')?.textContent).toMatch(/Could not restore|not valid JSON/);
    await render("That did not work");
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });
});

describe("break-test fixes", () => {
  it("a story deleted in another tab is not brought back silently", async () => {
    other.stored = "deleted";
    await mount(blankStory("Mine"));
    await type(byLabel("Story title")!, "Mine!");
    await act(async () => void (await new Promise((r) => setTimeout(r, 650))));
    expect(document.querySelector('[data-testid="conflict-dialog"]')?.textContent).toMatch(/deleted in another tab/);
  });

  it("toast Undo after Ctrl+Z does not add the line a second time", async () => {
    const s = blankStory();
    s.nodes.start!.lines = [{ text: "one" }, { text: "two" }];
    await mount(s);
    await click(byLabel("Delete line 2"));
    const t = toasts.find((x) => x.msg === "Deleted line 2.")!;
    await act(async () => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true })));
    expect(byLabel("Line 2 text")?.value).toBe("two");
    await act(async () => t.opts!.action!.onClick());
    expect(byLabel("Line 3 text")).toBeNull();
  });
});
