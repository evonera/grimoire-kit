// @vitest-environment jsdom
// The Delete key and the scene actions lifted into the Editor: Delete opens the confirm on the page,
// and does nothing while a menu (here the menubar's Scene menu) has focus.
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../src/components/ai/AiContext.tsx", () => {
  const client = {
    status: { fake: false, gemini: false, fal: false },
    ready: () => false,
    spend: { busy: false, left: () => 0, caps: { story: 0, image: 0 } },
  };
  return { useAi: () => ({ openSettings: () => {}, client, tick: 0 }), AiProvider: ({ children }: { children: unknown }) => children };
});
vi.mock("../src/lib/db.ts", () => ({ putProject: () => Promise.resolve(), putProjectIfUnchanged: () => Promise.resolve({ ok: true }), stashProject: () => {} }));

const { Editor } = await import("../src/components/Editor.tsx");
const { TEMPLATES } = await import("../src/templates/index.ts");
const { TooltipProvider } = await import("../src/components/ui/tooltip.tsx");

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
});

async function mount() {
  const story = await TEMPLATES.find((t) => t.id === "mystery")!.load();
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(createElement(TooltipProvider, null, createElement(Editor, { project: { id: "p1", story, updatedAt: 0 }, onHome: () => {} }))));
}

const press = async (el: Element, key: string) => {
  await act(async () => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
};
const confirmOpen = () => document.querySelector('[role="alertdialog"]') !== null;

describe("Editor Delete key", () => {
  it("opens the delete confirm from the page", async () => {
    await mount();
    await press(document.body, "Delete");
    expect(confirmOpen()).toBe(true);
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toMatch(/Delete scene/);
  });

  it("does nothing while the Scene menu is open", async () => {
    await mount();
    const scene = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((b) => b.textContent === "Scene")!;
    await act(async () => (scene as HTMLElement).focus());
    await press(scene, "Enter");
    const menu = document.querySelector('[role="menu"]');
    expect(menu?.textContent).toMatch(/Delete scene/);
    const item = menu!.querySelector('[role="menuitem"]')!;
    await press(item, "Delete");
    expect(confirmOpen()).toBe(false);
  });
});
