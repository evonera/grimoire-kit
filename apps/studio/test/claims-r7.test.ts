// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import type { Story } from "@grimoire/engine";
import { blankStory, declareMissing, detectVars, dropEmptyVar, updateNode } from "../src/lib/ops.ts";
import { importStory, oversizeMessage } from "../src/lib/io.ts";
import { LIMITS } from "../src/lib/limits.ts";
import { downloadBlob } from "../src/lib/download.ts";
import { inlineAssets } from "../src/lib/exportHtml.ts";
import { readFileSync } from "node:fs";
import { AiCore } from "../src/lib/ai/core.ts";

const PNG_BYTES = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64");

describe("C1 empty variable name", () => {
  it("a condition or effect with no variable yet declares nothing", () => {
    const s = updateNode(blankStory(), "fork", (n) => ({ ...n, choices: [{ text: "a", go: "left", if: { var: "", op: "==", value: 0 }, effects: [{ op: "set", var: "", value: 0 }] }] }));
    expect(detectVars(s).has("")).toBe(false);
    expect(Object.keys(declareMissing(s).variables)).toEqual([]);
  });
  it("naming the variable afterwards declares only the real one", () => {
    const s = updateNode(blankStory(), "fork", (n) => ({ ...n, choices: [{ text: "a", go: "left", if: { var: "gold", op: ">=", value: 1 } }] }));
    expect(Object.keys(declareMissing(s).variables)).toEqual(["gold"]);
  });
  it("an existing '' entry is dropped on import and by dropEmptyVar", () => {
    const s = { ...blankStory(), variables: { "": { type: "number", initial: 0 }, hp: { type: "number", initial: 3 } } } as unknown as Story;
    expect(Object.keys(dropEmptyVar(s).variables)).toEqual(["hp"]);
    const r = importStory(JSON.stringify(s));
    expect(r.ok && Object.keys(r.story.variables)).toEqual(["hp"]);
    const clean = blankStory();
    expect(dropEmptyVar(clean)).toBe(clean);
  });
});

describe("C2 download helper", () => {
  it("clicks an anchor that is attached to the page, then removes it", () => {
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    let attached: boolean | null = null;
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      attached = this.isConnected;
    });
    downloadBlob(new Blob(["x"]), "a.html");
    expect(attached).toBe(true);
    expect(document.querySelector("a[download]")).toBeNull();
    click.mockRestore();
  });
});

describe("C3 inline assets", () => {
  it("lists blob: and relative URLs as not inlined", async () => {
    const s = { ...blankStory(), assets: { images: { a: "blob:http://x/1", b: "img/b.png", c: "data:image/png;base64,AAAA" } } } as unknown as Story;
    const r = await inlineAssets(s, async () => { throw new Error("no fetch expected"); });
    expect(r.failed).toEqual(["assets.images.a", "assets.images.b"]);
  });
});

describe("C7 fal image limits", () => {
  const core = () => new AiCore({ fetch: vi.fn() as unknown as typeof fetch, fakeImage: async () => "" });
  const fal = (c: AiCore, url: string) => (c as unknown as { falData(u: string, s: AbortSignal): Promise<string> }).falData(url, new AbortController().signal);
  it("refuses an SVG data URL", async () => {
    await expect(fal(core(), "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).rejects.toThrow(/PNG, JPEG and WebP/);
  });
  it("refuses bytes that are not a raster image, even when labelled png", async () => {
    await expect(fal(core(), `data:image/png;base64,${btoa("<svg></svg>")}`)).rejects.toThrow(/PNG, JPEG and WebP/);
  });
  it("refuses a download over the size cap from the announced length, before reading it", async () => {
    const blob = vi.fn();
    const c = new AiCore({ fetch: (async () => ({ ok: true, headers: { get: () => String(50 * 1024 * 1024) }, blob })) as unknown as typeof fetch, fakeImage: async () => "" });
    await expect(fal(c, "https://v3.fal.media/files/x.png")).rejects.toThrow(/over 2 MB/);
    expect(blob).not.toHaveBeenCalled();
  });
  it("refuses real bytes over the cap and accepts a small PNG", async () => {
    const big = new Uint8Array(LIMITS.background.bytes + 1);
    big.set(PNG_BYTES);
    await expect(fal(core(), `data:image/png;base64,${b64(big)}`)).rejects.toThrow(/limit/);
    await expect(fal(core(), `data:image/png;base64,${b64(PNG_BYTES)}`)).resolves.toBe(`data:image/png;base64,${b64(PNG_BYTES)}`);
  });
});

describe("C8 size check before reading", () => {
  it("refuses by file size", () => {
    expect(oversizeMessage(LIMITS.projectMax)).toBeNull();
    expect(oversizeMessage(LIMITS.projectMax + 1)).toMatch(/8 MB/);
  });
});

describe("C6 touch targets", () => {
  const src = (f: string) => readFileSync(`${process.cwd()}/apps/studio/src/components/${f}`, "utf8");
  it("the HUD colour input carries data-touch-target", () => {
    expect(src("HudEditor.tsx")).toMatch(/type="color" data-touch-target/);
  });
  it("every pricing and key link in the AI dialogs is padded to a 44 px target", () => {
    for (const f of ["ai/GenerateDialog.tsx", "ai/SoundDialog.tsx", "ai/AiSettingsDialog.tsx"]) {
      const links = src(f).match(/<a className="[^"]*"/g) ?? [];
      expect(links.length).toBeGreaterThan(0);
      for (const l of links) expect(l).toContain("py-3.5");
    }
  });
});
