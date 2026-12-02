import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error plain .mjs tool without types
import { parseArgs, run } from "./gen-assets.mjs";

const KEY = "0123abcd-0123-4567-89ab-0123456789ab:0123456789abcdef0123456789abcdef";
const SFX = "fal-ai/elevenlabs/sound-effects/v2";
const SA3 = "fal-ai/stable-audio-3/medium/text-to-audio";
const FLUX = "fal-ai/flux/schnell";
const MP3 = Uint8Array.from([0x49, 0x44, 0x33, 4, ...new Array(500).fill(9)]);
const WAV = Uint8Array.from([..."RIFF"].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [..."WAVE"].map((c) => c.charCodeAt(0)), [1, 2]));
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

let root: string;
let outs: string[];
let errs: string[];
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "gen-assets-"));
  mkdirSync(join(root, "apps", "the-hollow"), { recursive: true });
  outs = [];
  errs = [];
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const deps = (fetch: unknown, env: Record<string, string> = { FAL_KEY: KEY }) => ({ env, fetch, root, out: (s: string) => outs.push(s), err: (s: string) => errs.push(s), now: () => new Date("2026-12-02T10:00:00Z") });
const body = (b: Uint8Array, headers: Record<string, string> = {}) => ({ ok: true, status: 200, headers: new Headers(headers), blob: async () => new Blob([b as BlobPart]) });
/** A fetch that answers the fal.run call with `{audio:{url}}` and any other URL with `clip`. */
const fal = (answer: unknown, clip: unknown) => vi.fn(async (u: string) => (u.startsWith("https://fal.run/") ? { ok: true, status: 200, json: async () => answer } : clip));
const base = ["--app", "the-hollow", "--name", "creak", "--prompt", "a heavy door creaks open", "--seconds", "4"];

describe("gen-assets arguments", () => {
  it("parses flags and values and rejects unknown or valueless options", () => {
    expect(parseArgs(["--model", "x", "--dry-run"])).toEqual({ model: "x", "dry-run": true });
    expect(() => parseArgs(["--bogus"])).toThrow(/Unknown option/);
    expect(() => parseArgs(["--model"])).toThrow(/needs a value/);
    expect(() => parseArgs(["--model", "--dry-run"])).toThrow(/needs a value/);
    expect(() => parseArgs(["loose"])).toThrow(/Unexpected/);
  });
  it("refuses without --model, listing the choices and picking none", async () => {
    const f = vi.fn();
    expect(await run(base, deps(f))).toBe(1);
    expect(errs.join()).toMatch(/--model is required/);
    expect(errs.join()).toContain(SFX);
    expect(errs.join()).toContain(SA3);
    expect(f).not.toHaveBeenCalled();
    expect(await run([...base, "--dry-run"], deps(f))).toBe(1); // a dry run needs --model too
  });
  it("refuses an unknown model, a model left out (WAV only), bad names and paths", async () => {
    const f = vi.fn();
    for (const m of ["nope", "fal-ai/stable-audio-25/text-to-audio"]) expect(await run(["--model", m, ...base], deps(f))).toBe(1);
    expect(await run(["--model", SFX, ...base.map((x) => (x === "creak" ? "../evil" : x))], deps(f))).toBe(1);
    expect(await run(["--model", SFX, ...base.map((x) => (x === "the-hollow" ? "../../etc" : x))], deps(f))).toBe(1);
    expect(await run(["--model", SFX, ...base.map((x) => (x === "the-hollow" ? "no-such-app" : x))], deps(f))).toBe(1);
    expect(await run(["--model", SFX, ...base.map((x) => (x === "4" ? "23" : x))], deps(f))).toBe(1);
    expect(await run(["--model", SFX, ...base.map((x) => (x === "4" ? "NaN" : x))], deps(f))).toBe(1);
    expect(await run(["--model", SFX, "--app", "the-hollow", "--name", "a", "--prompt", "hi", "--seconds", "4"], deps(f))).toBe(1);
    expect(f).not.toHaveBeenCalled();
  });
});

describe("gen-assets --dry-run", () => {
  it("prints the request and the cost for the model's own unit, and sends nothing", async () => {
    const f = vi.fn();
    expect(await run(["--model", SFX, ...base, "--dry-run"], deps(f, {}))).toBe(0); // no key needed
    const o = outs.join("\n");
    expect(o).toContain(`POST https://fal.run/${SFX}`);
    expect(o).toContain('"duration_seconds": 4');
    expect(o).toMatch(/about \$0\.008|under \$0\.01/);
    expect(o).toContain("<FAL_KEY hidden>");
    expect(f).not.toHaveBeenCalled();
    expect(readdirSync(join(root, "apps", "the-hollow"))).toEqual([]);
    outs.length = 0;
    await run(["--model", "fal-ai/elevenlabs/music", ...base.map((x) => (x === "4" ? "61" : x)), "--dry-run"], deps(f, {}));
    expect(outs.join()).toContain("about $1.20"); // rounded up to 2 minutes
  });
  it("never prints the key, even when one is set", async () => {
    await run(["--model", SFX, ...base, "--dry-run"], deps(vi.fn()));
    expect(outs.join() + errs.join()).not.toContain(KEY);
  });
  it("needs --kind and --style for an image", async () => {
    const img = ["--model", FLUX, "--app", "the-hollow", "--name", "bg1", "--prompt", "a foggy harbour", "--dry-run"];
    expect(await run(img, deps(vi.fn()))).toBe(1);
    expect(await run([...img, "--kind", "backdrop"], deps(vi.fn()))).toBe(1);
    expect(await run([...img, "--kind", "backdrop", "--style", "pixel_art"], deps(vi.fn()))).toBe(0);
    expect(outs.join()).toContain(`https://fal.run/${FLUX}`);
  });
});

describe("gen-assets real run, with a fake fetch", () => {
  it("refuses without FAL_KEY and without calling anything", async () => {
    const f = vi.fn();
    expect(await run(["--model", SFX, ...base], deps(f, {}))).toBe(1);
    expect(errs.join()).toMatch(/FAL_KEY/);
    expect(await run(["--model", SFX, ...base], deps(f, { FAL_KEY: "  " }))).toBe(1);
    expect(f).not.toHaveBeenCalled();
  });
  it("writes the MP3 and a credit entry, replaces an entry of the same file, and sends the key only in the header", async () => {
    const f = fal({ audio: { url: "https://v3.fal.media/x/a.mp3" } }, body(MP3));
    expect(await run(["--model", SFX, ...base], deps(f))).toBe(0);
    const file = join(root, "apps/the-hollow/public/assets/audio/creak.mp3");
    expect(readFileSync(file).length).toBe(MP3.length);
    const credits = JSON.parse(readFileSync(join(root, "apps/the-hollow/public/assets/ai-credits.json"), "utf8"));
    expect(credits).toHaveLength(1);
    expect(credits[0]).toMatchObject({ file: "assets/audio/creak.mp3", kind: "sfx", model: SFX, seconds: 4, createdAt: "2026-12-02T10:00:00.000Z" });
    expect(credits[0].licence).toMatch(/commercial/);
    const [url, init] = f.mock.calls[0] as [string, { headers: Record<string, string>; body: string }];
    expect(url).toBe(`https://fal.run/${SFX}`);
    expect(init.headers.authorization).toBe(`Key ${KEY}`);
    expect(init.body).not.toContain(KEY);
    expect(outs.join() + errs.join()).not.toContain(KEY);
    // Running again refuses to overwrite; --force replaces the file and its one credit entry.
    expect(await run(["--model", SFX, ...base], deps(f))).toBe(1);
    expect(errs.join()).toMatch(/already exists/);
    expect(await run(["--model", SFX, ...base, "--force"], deps(f))).toBe(0);
    expect(JSON.parse(readFileSync(join(root, "apps/the-hollow/public/assets/ai-credits.json"), "utf8"))).toHaveLength(1);
  });
  it("refuses a WAV, a too-big file, a wrong type and a host outside fal, and writes nothing", async () => {
    const big = new Uint8Array(3 * 1024 * 1024 + 1);
    big.set(MP3);
    const cases: Array<[string, unknown, RegExp]> = [
      ["https://v3.fal.media/a.wav", body(WAV), /WAV/],
      ["https://v3.fal.media/a.mp3", body(big), /limit/],
      ["https://v3.fal.media/a.mp3", body(MP3, { "content-length": String(big.length) }), /limit/],
      ["https://v3.fal.media/a.mp3", body(PNG), /not a MP3 or OGG/],
      ["https://v3.fal.media/a.mp3", body(new Uint8Array(0)), /not a MP3 or OGG/],
      ["https://evil.example.com/a.mp3", body(MP3), /host this tool does not allow/],
      ["http://v3.fal.media/a.mp3", body(MP3), /host this tool does not allow/],
    ];
    for (const [url, clip, re] of cases) {
      errs.length = 0;
      expect(await run(["--model", SFX, ...base], deps(fal({ audio: { url } }, clip)))).toBe(1);
      expect(errs.join()).toMatch(re);
    }
    expect(existsSync(join(root, "apps/the-hollow/public"))).toBe(false);
  });
  it("shows fal's error without the key in it", async () => {
    const f = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({ detail: `bad key ${KEY}` }) }));
    expect(await run(["--model", SFX, ...base], deps(f))).toBe(1);
    expect(errs.join()).toMatch(/key was refused/);
    expect(errs.join()).not.toContain(KEY);
  });
  it("makes an image and checks its type", async () => {
    const f = fal({ images: [{ url: "https://v3.fal.media/i.png" }] }, body(PNG));
    const args = ["--model", FLUX, "--app", "the-hollow", "--name", "sprite_a", "--prompt", "a keeper in a coat", "--kind", "sprite", "--style", "flat_silhouette"];
    expect(await run(args, deps(f))).toBe(0);
    expect(existsSync(join(root, "apps/the-hollow/public/assets/img/sprite_a.png"))).toBe(true);
    expect(JSON.parse(readFileSync(join(root, "apps/the-hollow/public/assets/ai-credits.json"), "utf8"))[0]).toMatchObject({ kind: "sprite", model: FLUX });
  });
});
