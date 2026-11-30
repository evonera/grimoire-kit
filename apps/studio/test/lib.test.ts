import { describe, expect, it } from "vitest";
import { isEscapeFrom } from "../src/lib/protocol.ts";
import { validate } from "@grimoire/engine";
import type { Story } from "@grimoire/engine";
import { starterStory } from "../../../tools/create-app.mjs";
import { sniff } from "../src/lib/sniff.ts";
import { checkDimensions, checkUpload } from "../src/lib/upload.ts";
import { isAllowedAssetUrl, disallowedAssets, siblingAppUrl } from "../src/lib/urls.ts";
import { addNode, blankStory, declareMissing, deleteNode, detectVars, incomingLinks, limitProblems, renameNode, undeclaredVars } from "../src/lib/ops.ts";
import { checkStored, exportStory, importStory } from "../src/lib/io.ts";
import { absolutizeAssets } from "../src/lib/assetUrls.ts";
import { TEMPLATES } from "../src/templates/index.ts";
const loadTemplate = (id: string) => (TEMPLATES.find((t) => t.id === id) as (typeof TEMPLATES)[number]).load();
import { commit, initHistory, redo, undo } from "../src/lib/history.ts";
import { slugId, uniqueId } from "../src/lib/ids.ts";
import { NODE_H, NODE_W, layoutGraph } from "../src/lib/graph.ts";

const ORIGIN = "http://localhost:4173";
const bytes = (...b: number[]): Uint8Array => Uint8Array.from(b);
const text = (s: string): Uint8Array => new TextEncoder().encode(s);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0);

describe("blank template", () => {
  it("matches the story tools/create-app.mjs writes", () => {
    const expected = JSON.parse(starterStory("Untitled story"));
    delete expected.$schema;
    expect(blankStory()).toEqual(expected);
  });
  it("validates clean", () => {
    expect(validate(blankStory())).toEqual([]);
  });
});

describe("rename with reference rewrite", () => {
  it("rewrites start, next and choice targets", () => {
    const r = renameNode(blankStory(), "fork", "crossroads");
    if (!r.ok) throw new Error(r.message);
    expect(r.value.nodes.crossroads).toBeDefined();
    expect(r.value.nodes.fork).toBeUndefined();
    expect(r.value.nodes.start?.next).toBe("crossroads");
    expect(validate(r.value)).toEqual([]);
    const s = renameNode(r.value, "start", "begin");
    if (!s.ok) throw new Error(s.message);
    expect(s.value.meta.start).toBe("begin");
    expect(validate(s.value)).toEqual([]);
  });
  it("refuses bad or taken ids", () => {
    expect(renameNode(blankStory(), "fork", "Bad Id").ok).toBe(false);
    expect(renameNode(blankStory(), "fork", "left").ok).toBe(false);
  });
  it("lists incoming links and delete leaves them dangling for the validator", () => {
    expect(incomingLinks(blankStory(), "left")).toEqual([{ from: "fork", kind: "choice", index: 0 }]);
    const r = deleteNode(blankStory(), "left");
    if (!r.ok) throw new Error(r.message);
    expect(validate(r.value).some((d) => d.code === "E001")).toBe(true);
  });
  it("addNode picks a free id", () => {
    const a = addNode(blankStory());
    if (!a.ok) throw new Error(a.message);
    const b = addNode(a.value.story);
    if (!b.ok) throw new Error(b.message);
    expect(a.value.id).toBe("new_scene");
    expect(b.value.id).toBe("new_scene_2");
  });
});

describe("magic bytes and uploads", () => {
  it("recognises types by content", () => {
    expect(sniff(PNG)).toBe("png");
    expect(sniff(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpeg");
    expect(sniff(text("RIFF....WEBPVP8 "))).toBe("webp");
    expect(sniff(text("OggS\0\0"))).toBe("ogg");
    expect(sniff(text("ID3\x03\0"))).toBe("mp3");
    expect(sniff(bytes(0xff, 0xfb, 0x90, 0x00))).toBe("mp3");
    expect(sniff(text('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe("svg");
    expect(sniff(text("hello"))).toBe("unknown");
  });
  it("refuses SVG even when it claims to be a PNG", () => {
    const r = checkUpload("background", 100, text("<svg onload=alert(1)>"));
    expect(r.ok).toBe(false);
  });
  it("enforces size and kind", () => {
    expect(checkUpload("background", 10, PNG).ok).toBe(true);
    expect(checkUpload("background", 2 * 1024 * 1024 + 1, PNG).ok).toBe(false);
    expect(checkUpload("sprite", 1024 * 1024 + 1, PNG).ok).toBe(false);
    expect(checkUpload("music", 10, PNG).ok).toBe(false);
    expect(checkUpload("sfx", 10, text("OggS")).ok).toBe(true);
  });
  it("enforces decoded dimensions", () => {
    expect(checkDimensions("background", 1920, 1080)).toBeNull();
    expect(checkDimensions("background", 1921, 1080)?.ok).toBe(false);
    expect(checkDimensions("sprite", 1024, 1537)?.ok).toBe(false);
  });
  it("slugs file names to engine ids", () => {
    expect(slugId("Dark Forest (2).PNG")).toBe("dark_forest_2");
    expect(slugId("1st.png", "img")).toBe("img_1st");
    expect(slugId("???", "img")).toBe("img");
    expect(uniqueId("a", ["a", "a_2"])).toBe("a_3");
  });
});

describe("asset URL allowlist", () => {
  const ok = ["data:image/png;base64,iVBORw0KGgo=", "data:audio/mpeg;base64,SUQz", "blob:http://localhost:4173/abc", "assets/x.png", "/assets/x.png", `${ORIGIN}/a.png`, `${ORIGIN}/the-hollow/assets/img/bg.svg`];
  const bad = ["javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4=", "data:text/html;base64,PGI+", "https://evil.example/pixel.gif", "http://localhost:4173.evil.com/the-hollow/x", "//evil.example/x.png", "https://old-host.example/grimoire-kit/the-hollow/x.png", "file:///etc/passwd", ""];
  it.each(ok)("allows %s", (u) => expect(isAllowedAssetUrl(u, ORIGIN)).toBe(true));
  it.each(bad)("refuses %s", (u) => expect(isAllowedAssetUrl(u, ORIGIN)).toBe(false));
  it("finds bad URLs in assets and sprites", () => {
    const s = blankStory();
    s.assets = { images: { a: "javascript:1", b: "assets/ok.png" } };
    s.speakers = { x: { name: "X", sprite: "https://evil.example/s.png" } };
    expect(disallowedAssets(s, ORIGIN)).toEqual(["assets.images.a", "speakers.x.sprite"]);
  });
});

describe("variables", () => {
  const story = (): Story => ({
    meta: { title: "T", start: "a" },
    variables: { known: { type: "number", initial: 0 } },
    nodes: {
      a: {
        lines: [{ text: "Hi {name}" }],
        choices: [{ text: "x", go: "b", if: { all: [{ var: "has_key", op: "==", value: true }, { var: "known", op: ">", value: 1 }] }, effects: [{ op: "add", var: "gold", value: 5 }, { op: "set", var: "mood", value: "ok" }] }],
      },
      b: { lines: [{ text: "end" }], ending: { title: "E" } },
    },
  });
  it("detects variables with types and finds the undeclared ones", () => {
    const d = detectVars(story());
    expect(d.get("has_key")).toBe("boolean");
    expect(d.get("gold")).toBe("number");
    expect(d.get("mood")).toBe("string");
    expect(d.get("name")).toBe("number");
    expect(undeclaredVars(story()).sort()).toEqual(["gold", "has_key", "mood", "name"]);
  });
  it("declareMissing makes the story pass E004", () => {
    const fixed = declareMissing(story());
    expect(validate(fixed).filter((d) => d.code === "E004")).toEqual([]);
    expect(declareMissing(fixed)).toBe(fixed);
  });
});

describe("limits", () => {
  it("flags long text", () => {
    const s = blankStory();
    s.nodes.start = { lines: [{ text: "x".repeat(601) }], next: "fork" };
    expect(limitProblems(s)).toHaveLength(1);
    expect(limitProblems(blankStory())).toEqual([]);
  });
});

describe("templates and round trip", () => {
  it.each(["blank", "hollow", "dungeon"] as const)("%s loads, validates without errors and stays in limits", async (id) => {
    const s = await loadTemplate(id);
    expect(validate(s).filter((d) => d.severity === "error")).toEqual([]);
    expect(limitProblems(s)).toEqual([]);
    // Template art is same-origin with the Studio (here the test default http://localhost).
    expect(disallowedAssets(s, "http://localhost")).toEqual([]);
  });
  it("hollow assets point at the deployed app", async () => {
    const s = await loadTemplate("hollow");
    // Same site, next to the Studio: /studio/ -> /the-hollow/.
    expect(s.assets?.images?.bg_porch).toBe("http://localhost/the-hollow/assets/img/bg_porch.svg");
    expect(siblingAppUrl("exam-dungeon", "https://grimoire-kit.pages.dev/studio/", "/studio/")).toBe("https://grimoire-kit.pages.dev/exam-dungeon/");
    expect(siblingAppUrl("the-hollow", "http://127.0.0.1:8788/studio/index.html", "/studio/")).toBe("http://127.0.0.1:8788/the-hollow/");
  });
  it.each(["blank", "hollow", "dungeon"] as const)("%s export then import is identical", async (id) => {
    const s = await loadTemplate(id);
    const r = importStory(exportStory(s), "http://localhost");
    if (!r.ok) throw new Error(r.message);
    expect(r.story).toEqual(s);
    expect(exportStory(r.story)).toBe(exportStory(s));
  });
  it("round-trips uploaded data URLs", () => {
    const s = blankStory();
    s.assets = { images: { bg: "data:image/png;base64,iVBORw0KGgo=" } };
    const r = importStory(exportStory(s), ORIGIN);
    expect(r.ok && r.story).toEqual(s);
  });
  it("import refuses bad JSON, bad shape, bad URLs and long text; keeps fixable errors", () => {
    expect(importStory("{nope", ORIGIN).ok).toBe(false);
    expect(importStory("[]", ORIGIN).ok).toBe(false);
    expect(importStory('{"meta":1}', ORIGIN).ok).toBe(false);
    const evil = blankStory();
    evil.assets = { images: { x: "javascript:alert(1)" } };
    expect(importStory(JSON.stringify(evil), ORIGIN).ok).toBe(false);
    const svg = blankStory();
    svg.assets = { images: { x: "data:image/svg+xml;base64,PHN2Zz4=" } };
    expect(importStory(JSON.stringify(svg), ORIGIN).ok).toBe(false);
    const long = blankStory();
    long.nodes.start = { lines: [{ text: "x".repeat(601) }], next: "fork" };
    expect(importStory(JSON.stringify(long), ORIGIN).ok).toBe(false);
    const dangling = blankStory();
    dangling.nodes.start = { lines: [{ text: "hi" }], next: "nowhere" };
    const r = importStory(JSON.stringify(dangling), ORIGIN);
    expect(r.ok && r.diagnostics.some((d) => d.code === "E001")).toBe(true);
  });
});

describe("undo history", () => {
  it("undoes, redoes and caps at the limit", () => {
    let h = initHistory(0);
    for (let i = 1; i <= 40; i++) h = commit(h, i, 30);
    expect(h.past).toHaveLength(30);
    h = undo(undo(h));
    expect(h.present).toBe(38);
    h = redo(h);
    expect(h.present).toBe(39);
    expect(commit(h, 99, 30).future).toEqual([]);
  });
  it("coalesces typing into one step", () => {
    let h = commit(initHistory(0), 1, 30);
    h = commit(h, 2, 30, true);
    h = commit(h, 3, 30, true);
    expect(undo(h).present).toBe(0);
  });
});

describe("template modules", () => {
  it("each has a title, description, cover and a loader returning a fresh story", async () => {
    for (const t of TEMPLATES) {
      expect(t.title.length).toBeGreaterThan(0);
      expect(t.description.length).toBeGreaterThan(0);
      expect(t.cover).toMatch(/^covers\/.+\.svg$/);
      const a = await t.load();
      const b = await t.load();
      expect(a).toEqual(b);
      expect(a).not.toBe(b);
    }
  });
});

describe("story map layout", () => {
  const overlaps = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) < NODE_W && Math.abs(a.y - b.y) < NODE_H;

  it("puts scenes in columns by distance from the start, with no overlaps", async () => {
    for (const id of ["blank", "hollow", "dungeon"]) {
      const g = layoutGraph(await loadTemplate(id));
      expect(g.nodes.length).toBe(Object.keys((await loadTemplate(id)).nodes).length);
      for (let i = 0; i < g.nodes.length; i++) for (let j = i + 1; j < g.nodes.length; j++) expect(overlaps(g.nodes[i]!, g.nodes[j]!)).toBe(false);
    }
    const g = layoutGraph(blankStory());
    const col = (id: string) => g.nodes.find((n) => n.id === id)!.layer;
    expect([col("start"), col("fork"), col("left"), col("right")]).toEqual([0, 1, 2, 2]);
  });

  it("marks loops as back edges and unreachable scenes as orphans", () => {
    const s = blankStory();
    s.nodes.right = { lines: [{ text: "Back again." }], next: "start" };
    s.nodes.island = { lines: [{ text: "Alone." }], ending: { title: "Alone" } };
    const g = layoutGraph(s);
    expect(g.edges.find((e) => e.from === "right" && e.to === "start")?.back).toBe(true);
    expect(g.edges.filter((e) => e.back)).toHaveLength(1);
    expect(g.nodes.find((n) => n.id === "island")?.orphan).toBe(true);
    expect(g.nodes.find((n) => n.id === "fork")?.orphan).toBe(false);
  });

  it("colours endings by kind and ignores dangling links", () => {
    const s = blankStory();
    s.nodes.start = { lines: [{ text: "x" }], next: "nowhere" };
    const g = layoutGraph(s);
    expect(g.nodes.find((n) => n.id === "left")?.kind).toBe("good");
    expect(g.nodes.find((n) => n.id === "right")?.kind).toBe("bad");
    expect(g.edges.some((e) => e.to === "nowhere")).toBe(false);
  });
});

describe("undo labels", () => {
  it("names the edit that undo and redo step over", () => {
    let h = commit(initHistory(0), 1, 30, false, "add asset");
    h = commit(h, 2, 30, false, "add scene");
    expect(h.presentLabel).toBe("add scene");
    h = undo(h);
    expect(h.presentLabel).toBe("add asset");
    expect(h.futureLabels).toEqual(["add scene"]);
    h = redo(h);
    expect(h.presentLabel).toBe("add scene");
    h = commit(h, 3, 30, true, "ignored");
    expect(h.presentLabel).toBe("add scene");
  });
});

describe("fix round: edge cases", () => {
  it("deleting the start scene moves the start to a remaining scene", () => {
    const r = deleteNode(blankStory(), "start");
    if (!r.ok) throw new Error(r.message);
    expect(r.value.nodes.start).toBeUndefined();
    expect(r.value.meta.start in r.value.nodes).toBe(true);
    expect(deleteNode({ ...blankStory(), nodes: { only: blankStory().nodes.left! }, meta: { title: "t", start: "only" } }, "only").ok).toBe(false);
  });

  it("absolutizeAssets leaves data: and blob: URLs alone and rewrites relative paths", () => {
    const s = blankStory();
    s.assets = { images: { a: "data:image/png;base64,iVBORw0KGgo=", b: "blob:http://x/1", c: "img/c.png", d: "/img/d.png" }, music: { m: "audio/m.ogg" } };
    s.speakers = { x: { name: "X", sprite: "data:image/png;base64,iVBORw0KGgo=" }, y: { name: "Y", sprite: "s/y.png" } };
    const out = absolutizeAssets(s, "https://site.example/the-hollow/");
    expect(out.assets?.images).toEqual({ a: "data:image/png;base64,iVBORw0KGgo=", b: "blob:http://x/1", c: "https://site.example/the-hollow/img/c.png", d: "https://site.example/the-hollow/img/d.png" });
    expect(out.assets?.music?.m).toBe("https://site.example/the-hollow/audio/m.ogg");
    expect(out.speakers?.x?.sprite).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(out.speakers?.y?.sprite).toBe("https://site.example/the-hollow/s/y.png");
  });

  it("detectVars takes the type from a typed use, whichever comes first", () => {
    const later: Story = { meta: { title: "T", start: "a" }, variables: {}, nodes: { a: { lines: [{ text: "Hi {mood}" }], choices: [{ text: "x", go: "b", effects: [{ op: "set", var: "mood", value: "ok" }] }] }, b: { lines: [{ text: "e" }], ending: { title: "E" } } } };
    expect(detectVars(later).get("mood")).toBe("string");
    const earlier: Story = { ...later, nodes: { ...later.nodes, a: { lines: [{ text: "Hi {mood}" }], onEnter: [{ op: "set", var: "mood", value: "ok" }], next: "b" } } };
    expect(detectVars(earlier).get("mood")).toBe("string");
  });

  it("accepts an upload exactly at the size limit and refuses one byte more", () => {
    expect(checkUpload("background", 2 * 1024 * 1024, PNG).ok).toBe(true);
    expect(checkUpload("background", 2 * 1024 * 1024 + 1, PNG).ok).toBe(false);
    expect(checkUpload("sprite", 1024 * 1024, PNG).ok).toBe(true);
    expect(checkUpload("music", 3 * 1024 * 1024, text("OggS")).ok).toBe(true);
    expect(checkUpload("music", 3 * 1024 * 1024 + 1, text("OggS")).ok).toBe(false);
    const big = checkUpload("background", 3.3 * 1024 * 1024, PNG);
    expect(!big.ok && big.message).toMatch(/3\.\d MB/);
  });

  it("import accepts only #rrggbb speaker colours", () => {
    const ok = blankStory();
    ok.speakers = { a: { name: "A", color: "#C9a227" } };
    expect(importStory(JSON.stringify(ok), ORIGIN).ok).toBe(true);
    for (const color of ["red", "red;background:url(https://example.com/c)", "#fff", "#12345g", "rgb(0,0,0)"]) {
      const bad = blankStory();
      bad.speakers = { a: { name: "A", color } };
      expect(importStory(JSON.stringify(bad), ORIGIN).ok).toBe(false);
    }
  });

  it("stored projects get the same checks as an import", () => {
    expect(checkStored(blankStory(), ORIGIN).ok).toBe(true);
    const evil = blankStory();
    evil.assets = { images: { x: "javascript:alert(1)" } };
    expect(checkStored(evil, ORIGIN).ok).toBe(false);
    expect(checkStored({ meta: 1 }, ORIGIN).ok).toBe(false);
    expect(checkStored(undefined, ORIGIN).ok).toBe(false);
  });

  it("import errors are in plain words", () => {
    const r = importStory('{"meta":1}', ORIGIN);
    expect(!r.ok && r.message).toMatch(/does not look like a Grimoire story/);
    expect(!r.ok && r.message).not.toMatch(/structurally malformed/);
    const t = importStory("{nope", ORIGIN);
    expect(!t.ok && t.message).toMatch(/not valid JSON/);
  });
});

describe("preview Escape message", () => {
  const frame = {};
  const ok = { source: frame, origin: "null", data: { type: "studio:escape" } };
  it("accepts Escape only from the frame, with an opaque origin and the right shape", () => {
    expect(isEscapeFrom(ok, frame)).toBe(true);
    expect(isEscapeFrom({ ...ok, source: {} }, frame)).toBe(false);
    expect(isEscapeFrom({ ...ok, origin: "https://evil.example" }, frame)).toBe(false);
    expect(isEscapeFrom({ ...ok, data: { type: "studio:ready" } }, frame)).toBe(false);
    expect(isEscapeFrom({ ...ok, data: "studio:escape" }, frame)).toBe(false);
    expect(isEscapeFrom({ ...ok, data: null }, frame)).toBe(false);
  });
});

describe("quiz backdrop", () => {
  it("is the Studio's own art, not the dungeon's", async () => {
    const { ownAppUrl } = await import("../src/lib/urls.ts");
    expect(ownAppUrl("https://x.example/studio/", "/studio/")).toBe("https://x.example/studio/");
    const story = await (TEMPLATES.find((t) => t.id === "quiz") as (typeof TEMPLATES)[number]).load();
    const urls = Object.values(story.assets?.images ?? {});
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) {
      expect(u).toMatch(/quiz\/bg_study_hall\.svg$/);
      expect(u).not.toContain("exam-dungeon");
    }
  });
});
