// @vitest-environment jsdom
// Phones (under 1024 px) get the editor too: one pane at a time, switched from a bottom bar.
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
  Object.defineProperty(window, "innerWidth", { value: 375, configurable: true });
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

const paneBtn = (name: string) => [...document.querySelectorAll('nav[aria-label="Editor panes"] button')].find((b) => b.textContent?.startsWith(name)) as HTMLButtonElement;

describe("Editor on a phone", () => {
  it("edits on a narrow screen instead of turning the user away", async () => {
    await mount();
    expect(document.querySelector('[data-testid="editor-compact"]')).not.toBeNull();
    expect(document.body.textContent).not.toContain("Open the Studio on a larger screen");
    expect(document.querySelector('input[aria-label="Story title"]')).not.toBeNull();
    expect(paneBtn("Write").getAttribute("aria-current")).toBe("page");
  });

  it("switches panes, and picking a scene goes back to Write", async () => {
    await mount();
    await act(async () => paneBtn("Play").click());
    expect(paneBtn("Play").getAttribute("aria-current")).toBe("page");
    expect(document.querySelector('[data-testid="preview-loading"]')).not.toBeNull();
    await act(async () => paneBtn("Scenes").click());
    const sceneBtn = document.querySelector('nav[aria-label="Scenes"] button[data-scene], nav[aria-label="Scenes"] li button') as HTMLButtonElement | null;
    expect(sceneBtn).not.toBeNull();
    await act(async () => sceneBtn!.click());
    expect(paneBtn("Write").getAttribute("aria-current")).toBe("page");
  });
});
