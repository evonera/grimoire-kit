import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { validate } from "@grimoire/engine";
import { AiCore } from "../src/lib/ai/core.ts";
import { AiClient, AiError, LEGACY_KEY_PREFIX, purgeLegacyKeys } from "../src/lib/ai/client.ts";
import { checkRequestUrl, NETWORK_ERROR } from "../src/lib/ai/core.ts";
import type { WorkerLike } from "../src/lib/ai/client.ts";
import { redact, looksLikeKey } from "../src/lib/ai/redact.ts";
import { estimate, formatUsd, imageCost, textCost } from "../src/lib/ai/cost.ts";
import { SpendGuard, DEFAULT_CAPS } from "../src/lib/ai/spend.ts";
import { draftPrompt, draftStory, plainProblem, improveScene, problemsOf, sanitize, sceneDiff, MAX_ROUNDS } from "../src/lib/ai/agent.ts";
import type { Idea } from "../src/lib/ai/agent.ts";
import { fakeHero, fakeStory, fakeTitle, parseDraftPrompt } from "../src/lib/ai/fake.ts";
import { STORY_SCHEMA } from "../src/lib/ai/schema.ts";
import { falImageCall, geminiImageCall, geminiTextCall, parseFalImage, parseGeminiImage, parseGeminiText } from "../src/lib/ai/providers.ts";
import { isAllowedHost } from "../src/lib/ai/models.ts";
import type { FromWorker, ToWorker } from "../src/lib/ai/types.ts";
import { exportStory, importStory } from "../src/lib/io.ts";
import { CREDITS_HEADING, nameFromPrompt, withCredits } from "../src/lib/ai/disclosure.ts";
import { addAsset } from "../src/lib/addAsset.ts";
import { blankStory } from "../src/lib/ops.ts";

const FAKE_GEMINI = "AIzaSyD-fakefakefakefakefakefakefake12345";
const FAKE_FAL = "0123abcd-0123-4567-89ab-0123456789ab:0123456789abcdef0123456789abcdef";
const PNG_DATA = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** A worker shim: the page client talks to an in-process core, like the real worker. */
function wire(fetchImpl: typeof fetch = vi.fn() as unknown as typeof fetch, fake = false, delay = 5) {
  const core = new AiCore({ fetch: fetchImpl, fakeImage: async () => PNG_DATA, fakeDelayMs: delay });
  const posted: ToWorker[] = [];
  const replies: FromWorker[] = [];
  const worker: WorkerLike = {
    onmessage: null,
    postMessage(m) {
      posted.push(m);
      void core.handle(m).then((r) => {
        replies.push(r);
        worker.onmessage?.({ data: r } as MessageEvent<FromWorker>);
      });
    },
  };
  const store = new Map<string, string>();
  const storage = {
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    removeItem: (k: string) => void store.delete(k),
  };
  const client = new AiClient(worker, fake, storage);
  return { core, client, posted, replies, store };
}

const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body, blob: async () => new Blob() }) as unknown as Response;

const BOTH = () => json({ candidates: [{ content: { parts: [{ text: '{"a":1}' }, { inlineData: { mimeType: "image/png", data: "iVBORw0KGgo=" } }] } }] });
const idea: Idea = { idea: "a lighthouse", genre: "mystery", setting: "coast", length: "short", scenes: 5, endings: 2, quizQuestions: 0 };

describe("redaction", () => {
  it("hides Google keys, fal keys and Authorization values", () => {
    const t = `failed with ${FAKE_GEMINI} and ${FAKE_FAL}; header Authorization: Key ${FAKE_FAL}`;
    const r = redact(t);
    expect(r).not.toContain(FAKE_GEMINI);
    expect(r).not.toContain(FAKE_FAL);
    expect(looksLikeKey(r)).toBe(false);
    expect(redact("my secret sk-123456789", ["sk-123456789"])).toBe("my secret [key hidden]");
    expect(redact("nothing here")).toBe("nothing here");
  });
});

describe("cost estimate", () => {
  it("prices images per provider and text by token budget", () => {
    expect(imageCost("gemini", "backdrop")).toBeCloseTo(0.0336, 4);
    expect(imageCost("fal", "backdrop")).toBeCloseTo((1344 * 768 * 0.003) / 1e6, 6);
    expect(textCost("draft")).toBeCloseTo((4000 * 0.75 + 8000 * 3.75) / 1e6, 6);
    expect(formatUsd(0)).toBe("$0");
    expect(formatUsd(0.003)).toBe("under $0.01");
    expect(formatUsd(0.0336)).toBe("$0.034");
    expect(formatUsd(1.5)).toBe("$1.50");
    expect(estimate(0.0336)).toBe("about $0.034");
    expect(estimate(0.003)).toBe("under $0.01");
    expect(estimate(0.0336, true)).toBe("$0 (fake)");
  });
});

describe("spend guard", () => {
  it("allows one request at a time and stops at the cap", () => {
    const g = new SpendGuard({ image: 2 });
    const a = g.reserve("image", 0.03);
    expect(a.ok).toBe(true);
    expect(g.reserve("image", 0.03).ok).toBe(false); // busy
    if (a.ok) a.release(true);
    const b = g.reserve("image", 0.03);
    if (b.ok) b.release(true);
    const c = g.reserve("image", 0.03);
    expect(c.ok).toBe(false);
    expect(!c.ok && c.message).toMatch(/limit of 2 images/);
    expect(g.total).toBeCloseTo(0.06, 6);
  });
  it("gives the unit back when nothing was spent, and settings can only lower caps", () => {
    const g = new SpendGuard();
    const a = g.reserve("story", 0.03);
    if (a.ok) a.release(false);
    expect(g.left("story")).toBe(DEFAULT_CAPS.story);
    g.setCap("image", 100);
    expect(g.caps.image).toBe(20);
    g.setCap("image", 3);
    expect(g.caps.image).toBe(3);
    g.setCap("image", 10);
    expect(g.caps.image).toBe(3);
  });
});

describe("provider requests", () => {
  const req = { provider: "gemini" as const, kind: "backdrop" as const, prompt: "a crypt", style: "dark_fantasy" as const };
  it("Gemini uses the x-goog-api-key header, never ?key=", () => {
    const c = geminiImageCall(req, FAKE_GEMINI);
    expect(c.init.headers["x-goog-api-key"]).toBe(FAKE_GEMINI);
    expect(c.url).not.toContain("key=");
    expect(c.url).toContain("gemini-nano-banana-2.1:generateContent");
    expect(JSON.parse(c.init.body).generationConfig.imageConfig).toEqual({ aspectRatio: "16:9", imageSize: "1K" });
    const t = geminiTextCall({ prompt: "x", schema: STORY_SCHEMA, attempt: 1, purpose: "draft" }, FAKE_GEMINI);
    // REST shape from the structured-output docs (generateContent): responseFormat.text.{mimeType, schema}
    expect(JSON.parse(t.init.body).generationConfig).toEqual({ responseFormat: { text: { mimeType: "APPLICATION_JSON", schema: STORY_SCHEMA } } });
    expect(JSON.parse(c.init.body).generationConfig.responseModalities).toEqual(["TEXT", "IMAGE"]);
    expect(t.init.body).not.toContain(FAKE_GEMINI);
  });
  it("fal uses Authorization: Key and asks for inline data", () => {
    const c = falImageCall({ ...req, provider: "fal", kind: "sprite" }, FAKE_FAL);
    expect(c.init.headers.authorization).toBe(`Key ${FAKE_FAL}`);
    expect(c.url).toBe("https://fal.run/fal-ai/flux/schnell");
    expect(JSON.parse(c.init.body)).toMatchObject({ sync_mode: true, image_size: { width: 832, height: 1248 }, output_format: "png" });
  });
  it("parses provider answers", () => {
    expect(parseGeminiImage({ candidates: [{ content: { parts: [{ text: "hi" }, { inlineData: { mimeType: "image/png", data: "AAAA" } }] } }] })).toEqual({ ok: true, dataUrl: "data:image/png;base64,AAAA" });
    expect(parseGeminiImage({ promptFeedback: { blockReason: "SAFETY" } }).ok).toBe(false);
    expect(parseGeminiText({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] })).toEqual({ ok: true, json: { a: 1 } });
    expect(parseGeminiText({ candidates: [{ content: { parts: [{ text: "not json" }] } }] }).ok).toBe(false);
    expect(parseFalImage({ images: [{ url: PNG_DATA }] })).toEqual({ ok: true, url: PNG_DATA });
    expect(parseFalImage({ image: { url: PNG_DATA } })).toEqual({ ok: true, url: PNG_DATA });
    expect(parseFalImage({ images: [{ url: "x" }], has_nsfw_concepts: [true] }).ok).toBe(false);
  });
  it("only the provider hosts are allowed", () => {
    for (const h of ["generativelanguage.googleapis.com", "fal.run", "fal.media", "v3.fal.media"]) expect(isAllowedHost(h)).toBe(true);
    for (const h of ["evil.example", "fal.run.evil.example", "googleapis.com", "xfal.media"]) expect(isAllowedHost(h)).toBe(false);
  });
});

describe("the worker core keeps the key", () => {
  it("sends the key only in the header, and no reply contains it", async () => {
    const fetchImpl = vi.fn(async () => json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: "iVBORw0KGgo=" } }] } }] }));
    const { client, replies } = wire(fetchImpl as unknown as typeof fetch);
    await client.setKey("gemini", FAKE_GEMINI);
    expect(client.status.gemini).toBe(true);
    const r = await client.image({ provider: "gemini", kind: "backdrop", prompt: "a crypt", style: "dark_fantasy" });
    expect(r.model).toBe("gemini-nano-banana-2.1");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain("key=");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(FAKE_GEMINI);
    expect(init.credentials).toBe("omit");
    expect(JSON.stringify(replies)).not.toContain(FAKE_GEMINI);
  });

  it("redacts the key from provider errors", async () => {
    const fetchImpl = vi.fn(async () => json({ error: { message: `API key ${FAKE_GEMINI} not valid` } }, 400));
    const { client } = wire(fetchImpl as unknown as typeof fetch);
    await client.setKey("gemini", FAKE_GEMINI);
    const err = await client.image({ provider: "gemini", kind: "backdrop", prompt: "a crypt", style: "anime" }).catch((e: Error) => e);
    expect(err).toBeInstanceOf(AiError);
    expect((err as Error).message).not.toContain(FAKE_GEMINI);
    expect((err as Error).message).toMatch(/answered 400/);
  });

  it("refuses hosts outside the allowlist", async () => {
    const fetchImpl = vi.fn(async () => json({ images: [{ url: "https://evil.example/x.png" }] }));
    const { client } = wire(fetchImpl as unknown as typeof fetch);
    await client.setKey("fal", FAKE_FAL);
    const err = await client.image({ provider: "fal", kind: "backdrop", prompt: "a crypt", style: "anime" }).catch((e: Error) => e);
    expect((err as Error).message).toMatch(/unexpected host/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("without a key it asks for one and spends nothing", async () => {
    const fetchImpl = vi.fn();
    const { client } = wire(fetchImpl as unknown as typeof fetch);
    const err = await client.image({ provider: "fal", kind: "backdrop", prompt: "a crypt", style: "anime" }).catch((e: Error) => e);
    expect((err as Error).message).toMatch(/Add your fal key/);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(client.spend.left("image")).toBe(20);
  });

  it("keys are memory only: setting one writes nothing, and old remembered keys are deleted on load", async () => {
    const store = new Map<string, string>([[`${LEGACY_KEY_PREFIX}fal`, FAKE_FAL], [`${LEGACY_KEY_PREFIX}gemini`, FAKE_GEMINI], ["other-app", "x"]]);
    const storage = { get length() { return store.size; }, key: (i: number) => [...store.keys()][i] ?? null, removeItem: (k: string) => void store.delete(k) };
    expect(purgeLegacyKeys(storage)).toBe(2);
    expect([...store.keys()]).toEqual(["other-app"]);
    const w = wire();
    await w.client.setKey("fal", FAKE_FAL);
    expect(w.client.status.fal).toBe(true);
    expect(w.store.size).toBe(0);
    await w.client.forget();
    expect(w.client.status.fal).toBe(false);
  });

  it("cancel aborts the running request and does not count it", async () => {
    const { client } = wire(undefined, true, 200);
    await new Promise((r) => setTimeout(r, 5));
    const ctl = new AbortController();
    const p = client.image({ provider: "gemini", kind: "backdrop", prompt: "a crypt", style: "anime" }, ctl.signal).catch((e: AiError) => e);
    setTimeout(() => ctl.abort(), 20);
    const err = (await p) as AiError;
    expect(err.cancelled).toBe(true);
    expect(client.spend.left("image")).toBe(20);
    expect(client.spend.busy).toBe(false);
  });

  it("one request at a time, and the session cap holds", async () => {
    const { client } = wire(vi.fn(async () => BOTH()) as unknown as typeof fetch, false, 1);
    await client.setKey("gemini", FAKE_GEMINI);
    client.spend.setCap("image", 2);
    const req = { provider: "gemini" as const, kind: "backdrop" as const, prompt: "a crypt", style: "anime" as const };
    const first = client.image(req);
    await expect(client.image(req)).rejects.toThrow(/Another AI request/);
    await first;
    await client.image(req);
    await expect(client.image(req)).rejects.toThrow(/limit of 2 images/);
  });
});

describe("story agent", () => {
  it("the fake story is broken twice, then clean", () => {
    expect(problemsOf(fakeStory(1)).problems.length).toBe(3);
    expect(problemsOf(fakeStory(2)).problems.length).toBe(1);
    expect(problemsOf(fakeStory(3)).problems).toEqual([]);
  });

  it("repairs through two rounds with the exact diagnostics", async () => {
    const prompts: string[] = [];
    const progress: string[] = [];
    const res = await draftStory(idea, async (req) => {
      prompts.push(req.prompt);
      return { json: fakeStory(req.attempt), provider: "fake", model: "fake-text" };
    }, (p) => progress.push(`${p.round}:${p.status}:${p.problems}`));
    expect(res.ok).toBe(true);
    expect(res.rounds).toBe(3);
    expect(prompts).toHaveLength(3);
    expect(prompts[1]).toContain("FIX THESE PROBLEMS");
    expect(prompts[1]).toContain('choice target "harbour" does not exist');
    expect(prompts[1]).toContain("{fear}");
    expect(progress).toContain("1:fixing:3");
    expect(progress).toContain("2:asking:3");
    expect(progress).toContain("3:done:0");
    if (res.ok) expect(validate(res.story).filter((d) => d.severity === "error")).toEqual([]);
  });

  it("gives up after MAX_ROUNDS and reports what is left", async () => {
    const ask = vi.fn(async () => ({ json: fakeStory(1), provider: "fake" as const, model: "f" }));
    const res = await draftStory(idea, ask);
    expect(ask).toHaveBeenCalledTimes(MAX_ROUNDS);
    expect(res.ok).toBe(false);
    expect(!res.ok && res.problems.length).toBe(3);
  });

  it("applies the import rules to generated stories (limits, colours)", () => {
    const s = fakeStory(3);
    s.speakers!.hero!.color = "red";
    expect(problemsOf(s).problems.join(" ")).toMatch(/#c9a227/);
    const long = fakeStory(3);
    long.nodes.dock!.lines[0]!.text = "x".repeat(700);
    expect(problemsOf(long).problems.join(" ")).toMatch(/600 characters/);
  });

  it("strips assets and sprites from generated text", () => {
    const raw = { ...fakeStory(3), assets: { images: { x: "javascript:1" } }, speakers: { a: { name: "A", sprite: "https://evil.example/s.png" } } };
    const s = sanitize(raw) as Record<string, unknown>;
    expect(s.assets).toBeUndefined();
    expect(JSON.stringify(s)).not.toContain("evil.example");
  });

  it("improve scene returns a checked node and a diff", async () => {
    const story = fakeStory(3);
    const r = await improveScene(story, "dock", "more fog", async () => ({ json: { lines: [{ text: "Thicker fog." }], choices: story.nodes.dock!.choices }, provider: "fake", model: "f" }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const d = sceneDiff(story.nodes.dock!, r.node);
    expect(d.some((x) => x.kind === "added" && x.text === "Thicker fog.")).toBe(true);
    expect(d.some((x) => x.kind === "removed")).toBe(true);
    const bad = await improveScene(story, "dock", "", async () => ({ json: { lines: [{ text: "x" }], next: "nowhere" }, provider: "fake", model: "f" }));
    expect(bad.ok).toBe(false);
  });

  it("the Gemini schema only uses property names the engine schema knows", () => {
    const engine = readFileSync(new URL("../../../packages/engine/schema/story.schema.json", import.meta.url), "utf8");
    const names = new Set<string>();
    const walk = (s: unknown): void => {
      if (!s || typeof s !== "object") return;
      const o = s as Record<string, unknown>;
      if (o.properties) for (const [k, v] of Object.entries(o.properties as object)) {
        names.add(k);
        walk(v);
      }
      walk(o.items);
      if (typeof o.additionalProperties === "object") walk(o.additionalProperties);
    };
    walk(STORY_SCHEMA);
    for (const n of names) expect(engine, n).toContain(`"${n}"`);
  });
});

describe("export after a generation", () => {
  it("has no key-like string in the file", async () => {
    const { client } = wire(undefined, true, 1);
    await new Promise((r) => setTimeout(r, 5));
    await client.setKey("gemini", FAKE_GEMINI);
    await client.setKey("fal", FAKE_FAL);
    const img = await client.image({ provider: "gemini", kind: "backdrop", prompt: "a crypt", style: "anime" });
    const draft = await draftStory(idea, (req) => client.text(req));
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;
    const withArt = addAsset(draft.story, "background", "crypt.png", img.dataUrl).story;
    const file = exportStory(withArt);
    expect(file).not.toContain(FAKE_GEMINI);
    expect(file).not.toContain(FAKE_FAL);
    expect(looksLikeKey(file)).toBe(false);
    expect(looksLikeKey(exportStory(blankStory()))).toBe(false);
  });
});

describe("fix round: fences inside the worker", () => {
  it("the worker enforces the session cap and one-at-a-time even without the page guard", async () => {
    const core = new AiCore({ fetch: vi.fn(async () => BOTH()) as unknown as typeof fetch, fakeImage: async () => PNG_DATA, fakeDelayMs: 1 });
    await core.handle({ id: 1, op: "setKey", provider: "gemini", key: FAKE_GEMINI });
    await core.handle({ id: 2, op: "setCaps", caps: { image: 2 } });
    const req = { provider: "gemini" as const, kind: "backdrop" as const, prompt: "a crypt", style: "anime" as const };
    // Two at once: the second is refused while the first runs.
    const [a, b] = await Promise.all([core.handle({ id: 3, op: "image", req }), core.handle({ id: 4, op: "image", req })]);
    expect(a.ok).toBe(true);
    expect(!b.ok && b.error).toMatch(/Another AI request/);
    expect((await core.handle({ id: 5, op: "image", req })).ok).toBe(true);
    const over = await core.handle({ id: 6, op: "image", req });
    expect(!over.ok && over.error).toMatch(/limit of 2 images/);
    // A page script cannot raise the cap past the default.
    const raised = await core.handle({ id: 7, op: "setCaps", caps: { image: 999, story: 1 } });
    expect(raised.ok && raised.value).toMatchObject({ caps: { image: 2, story: 1 } });
    expect((await core.handle({ id: 8, op: "text", req: { prompt: "x", schema: {}, attempt: 1, purpose: "draft" } })).ok).toBe(true);
    const storyOver = await core.handle({ id: 9, op: "text", req: { prompt: "x", schema: {}, attempt: 1, purpose: "draft" } });
    expect(!storyOver.ok && storyOver.error).toMatch(/limit of 1 story request\./);
  });

  it("a request refused before the network is not counted; a reached one is", async () => {
    const fetchImpl = vi.fn(async () => json({ error: { message: "nope" } }, 500));
    const core = new AiCore({ fetch: fetchImpl as unknown as typeof fetch, fakeImage: async () => PNG_DATA });
    await core.handle({ id: 1, op: "setCaps", caps: { image: 1 } });
    const req = { provider: "gemini" as const, kind: "backdrop" as const, prompt: "a crypt", style: "anime" as const };
    const noKey = await core.handle({ id: 2, op: "image", req });
    expect(!noKey.ok && noKey.counted).toBe(false);
    await core.handle({ id: 3, op: "setKey", provider: "gemini", key: FAKE_GEMINI });
    const failed = await core.handle({ id: 4, op: "image", req });
    expect(!failed.ok && failed.counted).toBe(true);
    const capped = await core.handle({ id: 5, op: "image", req });
    expect(!capped.ok && capped.error).toMatch(/limit of 1 image\./);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("the URL gate refuses http, foreign hosts and keys in the query", () => {
    expect(() => checkRequestUrl("https://fal.run/fal-ai/flux/schnell")).not.toThrow();
    expect(() => checkRequestUrl("https://generativelanguage.googleapis.com/v1/models/x:generateContent")).not.toThrow();
    expect(() => checkRequestUrl("http://fal.run/x")).toThrow(/Blocked/);
    expect(() => checkRequestUrl("https://evil.example/x")).toThrow(/Blocked/);
    expect(() => checkRequestUrl("https://generativelanguage.googleapis.com/v1/models/x?key=abc")).toThrow(/key in a URL/);
    expect(() => checkRequestUrl("https://fal.run/x?a=1&api_key=abc")).toThrow(/key in a URL/);
  });

  it("an odd-format key echoed by the provider is hidden by the exact-key pass, with one mark", async () => {
    const odd = "zz_my-custom.key_9";
    const fetchImpl = vi.fn(async () => json({ error: { message: `bad key ${odd}; Authorization: Key ${odd}` } }, 401));
    const core = new AiCore({ fetch: fetchImpl as unknown as typeof fetch, fakeImage: async () => PNG_DATA });
    await core.handle({ id: 1, op: "setKey", provider: "fal", key: odd });
    const r = await core.handle({ id: 2, op: "image", req: { provider: "fal", kind: "backdrop", prompt: "a crypt", style: "anime" } });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).not.toContain(odd);
    expect(r.error).not.toMatch(/hidden\] hidden\]/);
    expect(r.error.match(/\[key hidden\]/g)?.length).toBe(2);
  });

  it("redaction leaves ordinary words alone and never doubles the mark", () => {
    expect(redact("Key point: use a spending limit")).toBe("Key point: use a spending limit");
    expect(redact("Authorization: Key fal-fake-1234:abcd", ["fal-fake-1234:abcd"])).toBe("Authorization: [key hidden]");
    expect(redact(`x ${FAKE_GEMINI} y`, [FAKE_GEMINI])).toBe("x [key hidden] y");
  });

  it("a fetch that never reaches the server says so in plain words", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const core = new AiCore({ fetch: fetchImpl as unknown as typeof fetch, fakeImage: async () => PNG_DATA });
    await core.handle({ id: 1, op: "setKey", provider: "gemini", key: FAKE_GEMINI });
    const r = await core.handle({ id: 2, op: "text", req: { prompt: "x", schema: {}, attempt: 1, purpose: "draft" } });
    expect(!r.ok && r.error).toBe(NETWORK_ERROR);
  });

  it("the repair loop is capped at exactly 3 rounds", async () => {
    expect(MAX_ROUNDS).toBe(3);
    const ask = vi.fn(async () => ({ json: fakeStory(1), provider: "fake" as const, model: "f" }));
    await draftStory(idea, ask);
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it("improve refuses a rewrite that breaks other scenes", async () => {
    const story = fakeStory(3);
    const r = await improveScene(story, "dock", "end it here", async () => ({ json: { lines: [{ text: "The end, suddenly." }], ending: { title: "Abrupt" } }, provider: "fake", model: "f" }));
    expect(r.ok).toBe(false);
    expect(!r.ok && r.message).toMatch(/new problem/);
    expect(!r.ok && r.message).toMatch(/scene_2|scene_3|ending_1|ending_2/);
  });

  it("the model cannot set the author", () => {
    const s = sanitize({ ...fakeStory(3), meta: { title: "T", start: "dock", author: "Jane Human" } }) as { meta: Record<string, unknown> };
    expect(s.meta.author).toBeUndefined();
  });
});

describe("fix round: a real-mode export has no key", () => {
  it("draft and image through the real code path with a mocked network, then export", async () => {
    const story = JSON.stringify(fakeStory(3));
    const fetchImpl = vi.fn(async (url: string) =>
      url.includes(":generateContent") && url.includes("gemini-3.8-flash")
        ? json({ candidates: [{ content: { parts: [{ text: story }] } }] })
        : json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: PNG_DATA.split(",")[1] } }] } }] }),
    );
    const { client, replies } = wire(fetchImpl as unknown as typeof fetch);
    await client.setKey("gemini", FAKE_GEMINI);
    const img = await client.image({ provider: "gemini", kind: "backdrop", prompt: "a crypt", style: "anime" });
    const draft = await draftStory(idea, (req) => client.text(req));
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;
    const file = exportStory(addAsset(draft.story, "background", "crypt.png", img.dataUrl).story);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(file).not.toContain(FAKE_GEMINI);
    expect(JSON.stringify(replies)).not.toContain(FAKE_GEMINI);
    expect(looksLikeKey(file)).toBe(false);
  });
});

describe("fix round: disclosure travels with the export", () => {
  const meta = { "images:bg_fog": { source: "gemini" as const, model: "gemini-nano-banana-2.1", prompt: "fog [Anime]", createdAt: "2026-11-30T10:00:00.000Z" }, "images:mine": { source: "upload" as const } };
  const story = () => {
    let s = fakeStory(3);
    s = addAsset(s, "background", "bg_fog.png", PNG_DATA).story;
    s = addAsset(s, "background", "mine.png", PNG_DATA).story;
    return s;
  };

  it("adds an AI credits paragraph to meta.description, valid for the engine and the import rules", () => {
    const out = withCredits(story(), meta);
    expect(out.meta.description).toContain("A short drafted story.");
    expect(out.meta.description).toContain(`${CREDITS_HEADING}\n- bg_fog: gemini-nano-banana-2.1, 2026-11-30, prompt "fog [Anime]"`);
    expect(out.meta.description).not.toContain("mine");
    expect(importStory(exportStory(out)).ok).toBe(true);
    // Exporting twice does not stack paragraphs.
    expect(withCredits(out, meta).meta.description).toBe(out.meta.description);
  });

  it("removes a stale credits paragraph when no AI asset is left, and leaves plain stories alone", () => {
    const out = withCredits(story(), meta);
    const s2 = { ...out, assets: { images: {} } };
    expect(withCredits(s2, meta).meta.description).toBe("A short drafted story.");
    const plain = blankStory();
    expect(withCredits(plain, {})).toBe(plain);
  });

  it("asset names from prompts keep visible words only", () => {
    expect(nameFromPrompt('<img src=x onerror=alert(1)><script>alert(2)</script> A misty harbour')).toBe("alert 2 A misty");
    expect(nameFromPrompt("A lighthouse in thick fog at dusk")).toBe("A lighthouse in thick");
    expect(nameFromPrompt("<b></b>")).toBe("generated");
  });
});

describe("fake AI follows the form", () => {
  const prompt = (idea: string, scenes: number, endings: number) => draftPrompt({ ...idea0, idea, scenes, endings });
  const idea0: Idea = { idea: "", genre: "mystery", setting: "", length: "short", scenes: 8, endings: 3, quizQuestions: 0 };
  const endingsOf = (s: ReturnType<typeof fakeStory>) => Object.values(s.nodes).filter((n) => n.ending).length;

  it("titles the story from the idea", () => {
    expect(parseDraftPrompt(prompt("a librarian finds a cursed index card", 8, 3)).idea).toBe("a librarian finds a cursed index card");
    expect(fakeTitle("a librarian finds a cursed index card")).toBe("The Librarian");
    expect(fakeTitle("")).toBe("The Lantern Keeper");
    expect(parseDraftPrompt(prompt("", 8, 3)).idea).toBeUndefined();
  });

  it.each([[3, 1], [3, 2], [8, 3], [12, 6], [30, 6], [30, 1], [4, 5]])("%i scenes, %i endings: exact counts, valid story", (scenes, endings) => {
    const o = parseDraftPrompt(prompt("x", scenes, endings));
    const s = fakeStory(3, o);
    const e = Math.min(endings, scenes - 1, Math.floor((scenes + 2) / 2));
    expect(Object.keys(s.nodes)).toHaveLength(scenes);
    expect(endingsOf(s)).toBe(e);
    expect(problemsOf(s).problems).toEqual([]);
    expect(problemsOf(fakeStory(1, o)).problems).toHaveLength(3);
    expect(problemsOf(fakeStory(2, o)).problems).toHaveLength(1);
  });

  it("the Studio's own defaults (8 scenes, 3 endings) are honoured", () => {
    const s = fakeStory(3, parseDraftPrompt(prompt("x", 8, 3)));
    expect([Object.keys(s.nodes).length, endingsOf(s)]).toEqual([8, 3]);
  });
});

describe("fake AI body follows the idea", () => {
  const form: Idea = { idea: "", genre: "mystery", setting: "", length: "short", scenes: 8, endings: 3, quizQuestions: 0 };
  const texts = (s: ReturnType<typeof fakeStory>) => Object.values(s.nodes).flatMap((n) => n.lines.map((l) => l.text));
  const story = (idea: string, setting = "") => fakeStory(3, parseDraftPrompt(draftPrompt({ ...form, idea, setting })));

  it("two different ideas give different scene text, the same idea gives the same text", () => {
    const a = story("a clockmaker's daughter steals one hour from every clock in town", "a snowy town");
    const b = story("two rival chefs are trapped in a snowed-in diner", "a roadside diner");
    expect(texts(a)).not.toEqual(texts(b));
    expect(texts(a)).toEqual(texts(story("a clockmaker's daughter steals one hour from every clock in town", "a snowy town")));
    expect(texts(a)[0]).toContain("clockmaker's daughter steals one hour");
    expect(texts(a).join(" ")).toContain("a snowy town");
    for (const s of [a, b]) {
      const all = texts(s).join(" ");
      expect(all).not.toMatch(/lighthouse|harbour|Wren|island/i);
      expect(problemsOf(s).problems).toEqual([]);
    }
    expect(a.meta.title).toBe("The Clockmaker's Daughter");
    expect(b.meta.title).toBe("Two Rival Chefs");
    expect(fakeHero("a librarian finds a book")).toBe("librarian");
  });

  it("braces and tags in an idea cannot break the story", () => {
    const s = story("a {fear} <b>hunter</b> finds a door");
    expect(problemsOf(s).problems).toEqual([]);
  });

  it("middle scenes vary", () => {
    const s = fakeStory(3, { idea: "a ghost in the mill", scenes: 12, endings: 2 });
    const mid = Object.entries(s.nodes).filter(([k]) => k.startsWith("scene_")).map(([, n]) => n.lines[0]!.text);
    expect(new Set(mid).size).toBeGreaterThan(2);
  });

  it("plainProblem turns validator codes into words", () => {
    expect(plainProblem('E001 in node "dock": choice target "harbour" does not exist')).toBe("a choice points to a scene that does not exist");
    expect(plainProblem(undefined)).toBeUndefined();
  });

  it("fake requests do not use up the session cap", async () => {
    const { client } = wire(undefined, true, 1);
    await new Promise((r) => setTimeout(r, 5));
    for (let i = 0; i < 4; i++) {
      const res = await draftStory(idea, (req) => client.text(req));
      expect(res.ok).toBe(true);
    }
    expect(client.spend.left("story")).toBe(client.spend.caps.story);
  });
});
