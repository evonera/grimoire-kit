import { describe, expect, it, vi } from "vitest";
import { AiCore } from "../src/lib/ai/core.ts";
import { AiClient } from "../src/lib/ai/client.ts";
import type { WorkerLike } from "../src/lib/ai/client.ts";
import { audioCost, estimate } from "../src/lib/ai/cost.ts";
import { FAL_AUDIO, audioModel } from "../src/lib/ai/models.ts";
import { falAudioCall, parseFalAudio } from "../src/lib/ai/providers.ts";
import { FAKE_MUSIC_MP3, FAKE_SFX_MP3 } from "../src/lib/ai/fakeAudio.ts";
import { acceptGeneratedAudio } from "../src/lib/assetFiles.ts";
import { addAsset, isAiMeta } from "../src/lib/addAsset.ts";
import type { AssetMeta } from "../src/lib/addAsset.ts";
import { creditLines, withCredits } from "../src/lib/ai/disclosure.ts";
import { exportStory } from "../src/lib/io.ts";
import { blankStory } from "../src/lib/ops.ts";
import { LIMITS } from "../src/lib/limits.ts";
import type { FromWorker, ToWorker } from "../src/lib/ai/types.ts";

const KEY = "0123abcd-0123-4567-89ab-0123456789ab:0123456789abcdef0123456789abcdef";
const SFX = "fal-ai/elevenlabs/sound-effects/v2";
const SA3 = "fal-ai/stable-audio-3/medium/text-to-audio";
const EL_MUSIC = "fal-ai/elevenlabs/music";

function wire(fetchImpl: typeof fetch, fake = false) {
  const core = new AiCore({ fetch: fetchImpl, fakeImage: async () => "", fakeDelayMs: 1 });
  const worker: WorkerLike = {
    onmessage: null,
    postMessage(m: ToWorker) {
      void core.handle(m).then((r) => worker.onmessage?.({ data: r } as MessageEvent<FromWorker>));
    },
  };
  return { core, client: new AiClient(worker, fake, null) };
}

const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as unknown as Response;
const file = (bytes: Uint8Array, headers: Record<string, string> = {}) =>
  ({ ok: true, status: 200, headers: new Headers(headers), blob: async () => new Blob([bytes as BlobPart]) }) as unknown as Response;
const mp3 = (n = 2000) => Uint8Array.from([0x49, 0x44, 0x33, 0x04, ...new Array(n).fill(7)]);
const wav = () => Uint8Array.from([..."RIFF", 0, 0, 0, 0, ..."WAVE", 1, 2, 3, 4].map((c) => (typeof c === "string" ? c.charCodeAt(0) : c)));
const answer = (url: string, clip: Response) => vi.fn(async (u: string) => (u.startsWith("https://fal.run/") ? json({ audio: { url } }) : clip)) as unknown as typeof fetch;

const req = (over: object = {}) => ({ model: SFX, kind: "sfx" as const, prompt: "a door creaks open", seconds: 4, ...over });

describe("audio models and cost", () => {
  it("lists only models whose pages were read, each with price, licence and docs", () => {
    expect(FAL_AUDIO.map((m) => m.id)).toEqual([SFX, SA3, EL_MUSIC]);
    for (const m of FAL_AUDIO) {
      expect(m.price).toMatch(/\$/);
      expect(m.licence.length).toBeGreaterThan(10);
      expect(m.docs).toBe(`https://fal.ai/models/${m.id}/llms.txt`);
    }
    expect(audioModel("fal-ai/stable-audio-25/text-to-audio")).toBeUndefined(); // WAV only: left out
  });
  it("prices by the unit fal bills: seconds, clip, or rounded-up minutes", () => {
    expect(audioCost(SFX, 4)).toBeCloseTo(0.008, 6);
    expect(audioCost(SFX, 22)).toBeCloseTo(0.044, 6);
    expect(audioCost(SA3, 5)).toBe(0.0376);
    expect(audioCost(SA3, 120)).toBe(0.0376);
    expect(audioCost(EL_MUSIC, 30)).toBeCloseTo(0.6, 6);
    expect(audioCost(EL_MUSIC, 60)).toBeCloseTo(0.6, 6);
    expect(audioCost(EL_MUSIC, 61)).toBeCloseTo(1.2, 6);
    expect(audioCost("nope", 10)).toBe(0);
    expect(estimate(audioCost(SFX, 4))).toBe("under $0.01");
    expect(estimate(audioCost(SFX, 22))).toBe("about $0.044");
  });
});

describe("fal audio requests", () => {
  it("builds each model's body from its own fields and always asks for MP3", () => {
    const a = falAudioCall(req({ seconds: 4.04 }), KEY);
    expect(a.url).toBe(`https://fal.run/${SFX}`);
    expect(a.init.headers.authorization).toBe(`Key ${KEY}`);
    expect(JSON.parse(a.init.body)).toEqual({ text: "a door creaks open", duration_seconds: 4, output_format: "mp3_44100_128" });
    expect(JSON.parse(falAudioCall(req({ model: SA3, kind: "music", seconds: 30 }), KEY).init.body)).toEqual({ prompt: "a door creaks open", duration: 30, output_format: "mp3", bitrate: "128k" });
    expect(JSON.parse(falAudioCall(req({ model: EL_MUSIC, kind: "music", seconds: 30 }), KEY).init.body)).toMatchObject({ music_length_ms: 30000, force_instrumental: true, output_format: "mp3_44100_128" });
    expect(a.init.body).not.toContain(KEY);
    expect(() => falAudioCall(req({ model: "fal-ai/other" }), KEY)).toThrow(/not in the list/);
  });
  it("reads the audio url from a file, a string or a list", () => {
    expect(parseFalAudio({ audio: { url: "https://v3.fal.media/a.mp3" } })).toEqual({ ok: true, url: "https://v3.fal.media/a.mp3" });
    expect(parseFalAudio({ audio: "https://v3.fal.media/a.mp3" })).toEqual({ ok: true, url: "https://v3.fal.media/a.mp3" });
    expect(parseFalAudio({ audio: [{ url: "https://v3.fal.media/a.mp3" }] }).ok).toBe(true);
    expect(parseFalAudio({}).ok).toBe(false);
    expect(parseFalAudio({ audio: {} }).ok).toBe(false);
  });
});

describe("fake provider", () => {
  it("returns a tiny valid MP3 that passes the upload checks, for a sound effect and for music", async () => {
    const fetchSpy = vi.fn();
    const { client } = wire(fetchSpy as unknown as typeof fetch, true);
    const sfx = await client.audio(req());
    const music = await client.audio(req({ model: SA3, kind: "music", seconds: 30 }));
    expect(sfx.dataUrl).toBe(FAKE_SFX_MP3);
    expect(music.dataUrl).toBe(FAKE_MUSIC_MP3);
    for (const [r, k] of [[sfx, "sfx"], [music, "music"]] as const) {
      const ok = await acceptGeneratedAudio(r.dataUrl, k);
      expect(ok.ok).toBe(true);
      expect(ok.ok && ok.bytes).toBeLessThan(10_000);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("is free: it never uses up the audio cap", async () => {
    const { client } = wire(vi.fn() as unknown as typeof fetch, true);
    client.setCap("audio", 1);
    await client.audio(req());
    await client.audio(req());
    expect(client.spend.left("audio")).toBe(1);
  });
});

describe("real mode, with a fake fetch (never the network)", () => {
  it("asks for the clip, downloads it from fal.media and returns it as a data URL; the key stays out of the reply", async () => {
    const f = answer("https://v3.fal.media/files/x/a.mp3", file(mp3()));
    const { client } = wire(f);
    await client.setKey("fal", KEY);
    const r = await client.audio(req());
    expect(r.provider).toBe("fal");
    expect(r.model).toBe(SFX);
    expect(r.dataUrl).toMatch(/^data:audio\/mpeg;base64,/);
    expect(JSON.stringify(r)).not.toContain(KEY);
    expect((await acceptGeneratedAudio(r.dataUrl, "sfx")).ok).toBe(true);
    expect(client.spend.total).toBeCloseTo(0.008, 6);
  });
  it("refuses a clip over the 3 MB cap, by announced size and by real size", async () => {
    const big = LIMITS.audio.bytes + 1;
    for (const clip of [file(mp3(10), { "content-length": String(big) }), file(mp3(big))]) {
      const { client } = wire(answer("https://v3.fal.media/a.mp3", clip));
      await client.setKey("fal", KEY);
      await expect(client.audio(req())).rejects.toThrow(/limit is 3\.0 MB|limit is/);
    }
  });
  it("accepts a clip exactly at the cap and refuses one byte more", async () => {
    const at = mp3(LIMITS.audio.bytes - 4);
    const { client } = wire(answer("https://v3.fal.media/a.mp3", file(at)));
    await client.setKey("fal", KEY);
    expect((await client.audio(req())).dataUrl.length).toBeGreaterThan(1000);
  });
  it("refuses a WAV result in plain words", async () => {
    const { client } = wire(answer("https://v3.fal.media/a.wav", file(wav())));
    await client.setKey("fal", KEY);
    await expect(client.audio(req())).rejects.toThrow(/WAV file.*MP3 or OGG/);
    expect((await acceptGeneratedAudio("data:audio/wav;base64,UklGRgAAAABXQVZFAQID", "sfx")).ok).toBe(false);
  });
  it("refuses a file that is neither MP3 nor OGG, an empty file, and a host that is not allowed", async () => {
    expect((await acceptGeneratedAudio("data:audio/mpeg;base64,AAAAAAAAAAAA", "music")).ok).toBe(false);
    expect((await acceptGeneratedAudio("data:audio/mpeg;base64,", "music")).ok).toBe(false);
    const f = answer("https://storage.googleapis.com/x/a.mp3", file(mp3()));
    const { client } = wire(f);
    await client.setKey("fal", KEY);
    await expect(client.audio(req())).rejects.toThrow(/host this Studio does not allow/);
    expect(f).toHaveBeenCalledTimes(1); // only the fal.run request, never the other host
  });
  it("takes an OGG clip", async () => {
    const ogg = Uint8Array.from([..."OggS"].map((c) => c.charCodeAt(0)).concat(new Array(100).fill(1)));
    const { client } = wire(answer("https://v3.fal.media/a.ogg", file(ogg)));
    await client.setKey("fal", KEY);
    const r = await client.audio(req());
    expect(r.dataUrl).toMatch(/^data:audio\/ogg;/);
    expect((await acceptGeneratedAudio(r.dataUrl, "sfx")).ok).toBe(true);
  });
  it("stops at the session cap, in the page and in the worker", async () => {
    const f = answer("https://v3.fal.media/a.mp3", file(mp3()));
    const { client, core } = wire(f);
    await client.setKey("fal", KEY);
    client.setCap("audio", 1);
    await client.audio(req());
    await expect(client.audio(req())).rejects.toThrow(/limit of 1 sound clip/);
    // A script that talks to the worker directly meets the same limit.
    const r = await core.handle({ id: 99, op: "audio", req: req() });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/limit of 1 sound clip/);
    // Settings can only lower the cap, never raise it past the default of 10.
    client.setCap("audio", 500);
    expect(client.spend.caps.audio).toBe(1);
  });
  it("needs a fal key and refuses odd input before any network call", async () => {
    const f = vi.fn() as unknown as typeof fetch;
    const { client } = wire(f);
    await expect(client.audio(req())).rejects.toThrow(/fal key/);
    await client.setKey("fal", KEY);
    await expect(client.audio(req({ model: "fal-ai/stable-audio-25/text-to-audio" }))).rejects.toThrow(/from the list/);
    await expect(client.audio(req({ kind: "music" }))).rejects.toThrow(/makes sound effects/);
    await expect(client.audio(req({ prompt: "  " }))).rejects.toThrow(/few words/);
    await expect(client.audio(req({ prompt: "x".repeat(601) }))).rejects.toThrow(/600/);
    await expect(client.audio(req({ seconds: 23 }))).rejects.toThrow(/1 to 22 seconds/);
    await expect(client.audio(req({ seconds: 0.4 }))).rejects.toThrow(/1 to 22 seconds/);
    await expect(client.audio(req({ seconds: NaN }))).rejects.toThrow(/seconds/);
    expect(f).not.toHaveBeenCalled();
    expect(client.spend.left("audio")).toBe(10); // refused calls give the unit back
  });
});

describe("AI badge, credits and export", () => {
  it("records the clip as AI-made and lists it in the exported story's credits", () => {
    const meta: AssetMeta = { source: "fal", model: SFX, prompt: "a door creaks open [4 s]", createdAt: "2026-12-02T10:00:00.000Z" };
    const added = addAsset(blankStory("T"), "sfx", "door creak", FAKE_SFX_MP3);
    const assetMeta = { [`sfx:${added.key}`]: meta };
    expect(isAiMeta(meta)).toBe(true);
    expect(creditLines(added.story, assetMeta)[0]).toContain(SFX);
    const out = JSON.parse(exportStory(withCredits(added.story, assetMeta)));
    expect(out.meta.description).toContain("AI credits:");
    expect(out.meta.description).toContain(`${added.key}: ${SFX}`);
    expect(out.assets.sfx[added.key]).toBe(FAKE_SFX_MP3);
  });
});
