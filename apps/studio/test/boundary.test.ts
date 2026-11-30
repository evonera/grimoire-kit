// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "../src/components/ErrorBoundary.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
});

describe("error boundary", () => {
  it("shows a way back instead of a blank screen when a child throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Bomb = () => {
      throw new Error("boom");
    };
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(createElement(ErrorBoundary, null, createElement(Bomb))));
    expect(document.body.textContent).toContain("Something broke.");
    expect(document.body.textContent).toContain("Your work is saved in this browser");
    const labels = [...document.querySelectorAll("button")].map((b) => (b.textContent ?? "").trim());
    expect(labels).toEqual(expect.arrayContaining(["Reload", "Back to projects"]));
    act(() => root.unmount());
  });

  it("renders children when nothing throws", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(createElement(ErrorBoundary, null, createElement("p", null, "fine"))));
    expect(document.body.textContent).toBe("fine");
    act(() => root.unmount());
  });
});
