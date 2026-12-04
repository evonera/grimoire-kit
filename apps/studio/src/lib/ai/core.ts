/**
 * The key holder. Runs inside a dedicated Web Worker (see ai.worker.ts); it
 * is a plain class so tests can drive it without a worker. Keys arrive once
 * by `setKey` and stay in this closure. No reply ever contains a key: replies
 * are images, parsed JSON, booleans, or redacted error text.
 */
import { FAL, GEMINI, audioModel, isAllowedHost } from "./models.ts";
import { falAudioCall, falBackgroundCall, falImageCall, geminiImageCall, geminiTextCall, parseFalAudio, parseFalImage, parseGeminiImage, parseGeminiText, providerError } from "./providers.ts";
import type { HttpCall } from "./providers.ts";
import { fakeText } from "./fake.ts";
import { FAKE_MUSIC_MP3, FAKE_SFX_MP3 } from "./fakeAudio.ts";
import { LIMITS } from "../limits.ts";
import { MIME, sniff } from "../sniff.ts";
import { redact } from "./redact.ts";
import { DEFAULT_CAPS, capNoun } from "./spend.ts";
import type { SpendKind } from "./spend.ts";
import type { AudioRequest, AudioResult, FromWorker, ImageKind, ImageRequest, ImageResult, KeyStatus, Provider, TextRequest, TextResult, ToWorker } from "./types.ts";

export interface CoreDeps {
  fetch: typeof fetch;
  /** Draws a placeholder image for the fake provider. */
  fakeImage: (kind: ImageKind, prompt: string) => Promise<string>;
  /** Delay for the fake provider, so Cancel can be tried. */
  fakeDelayMs?: number;
}

/**
 * The worker's own fence for every outgoing request: https, a provider host,
 * no key in the query string. The page CSP is a second fence, but a worker
 * loaded from a file does not inherit the page's meta CSP, so this one counts.
 */
export function checkRequestUrl(url: string): void {
  const u = new URL(url);
  if (u.protocol !== "https:" || !isAllowedHost(u.hostname)) throw new Error(`Blocked a request to ${u.hostname}.`);
  if (/[?&](key|api_key|apikey)=/i.test(u.search)) throw new Error("Refusing to send a key in a URL.");
}

/** A fetch that never reached the server (offline, DNS, CORS) throws a TypeError. */
export const NETWORK_ERROR = "Could not reach Google or fal. Check your connection and try again.";

export class AiCore {
  private keys: Partial<Record<Provider, string>> = {};
  private fake = false;
  private running = new Map<number, AbortController>();
  /**
   * Session caps, enforced here so a script talking to the worker directly
   * cannot skip the page's confirm and cap. The page may only lower them.
   */
  private caps: Record<SpendKind, number> = { ...DEFAULT_CAPS };
  private used: Record<SpendKind, number> = { image: 0, story: 0, audio: 0 };
  /** Set once a request has gone to the provider, so it is counted even if it then fails. */
  private reached = false;

  constructor(private deps: CoreDeps) {}

  private known(): string[] {
    return Object.values(this.keys).filter((k): k is string => typeof k === "string");
  }

  private status(): KeyStatus {
    return { gemini: !!this.keys.gemini, fal: !!this.keys.fal, fake: this.fake };
  }

  /** Handle one message. Never throws; errors come back redacted. */
  async handle(msg: ToWorker): Promise<FromWorker> {
    const id = msg.id;
    try {
      switch (msg.op) {
        case "init":
          this.fake = msg.fake;
          return { id, ok: true, value: this.status() };
        case "setKey": {
          const key = String(msg.key ?? "").trim();
          if (key.length < 8 || key.length > 400 || /\s/.test(key)) return { id, ok: false, error: "That does not look like an API key." };
          this.keys[msg.provider] = key;
          return { id, ok: true, value: this.status() };
        }
        case "forget":
          if (msg.provider) delete this.keys[msg.provider];
          else this.keys = {};
          return { id, ok: true, value: this.status() };
        case "status":
          return { id, ok: true, value: this.status() };
        case "setCaps":
          for (const k of ["image", "story", "audio"] as const) {
            const n = Math.floor(Number(msg.caps?.[k]));
            // One way: a cap can only go down this session, so a script cannot undo the user's lower limit.
            if (Number.isFinite(n)) this.caps[k] = Math.max(0, Math.min(this.caps[k], n));
          }
          return { id, ok: true, value: { caps: { ...this.caps }, used: { ...this.used } } };
        case "cancel":
          this.running.get(msg.target)?.abort();
          return { id, ok: true, value: true };
        case "image":
          return { id, ok: true, counted: true, value: await this.track(id, "image", (signal) => this.image(msg.req, signal)) };
        case "text":
          return { id, ok: true, counted: true, value: await this.track(id, "story", (signal) => this.text(msg.req, signal)) };
        case "audio":
          return { id, ok: true, counted: true, value: await this.track(id, "audio", (signal) => this.audio(msg.req, signal)) };
        default:
          return { id, ok: false, error: "Unknown request." };
      }
    } catch (e) {
      const cancelled = (e as { name?: string })?.name === "AbortError";
      const counted = (e as { counted?: boolean })?.counted === true;
      const raw = e instanceof TypeError && /fetch|network|load failed/i.test(e.message) ? NETWORK_ERROR : e instanceof Error ? e.message : String(e);
      return { id, ok: false, cancelled, counted, error: cancelled ? "Cancelled." : redact(raw, this.known()) };
    }
  }

  /**
   * One request at a time and the session cap, then run. A request counts
   * against the cap once it has reached the provider and was not cancelled;
   * one refused before any network call (no key, bad prompt) is given back.
   */
  private async track<T>(id: number, kind: SpendKind, f: (s: AbortSignal) => Promise<T>): Promise<T> {
    if (this.running.size > 0) throw new Error("Another AI request is running. Wait for it or cancel it.");
    if (this.used[kind] >= this.caps[kind]) {
      throw new Error(`You reached this session's limit of ${this.caps[kind]} ${capNoun(kind, this.caps[kind])}. Reload the page to start a new session.`);
    }
    const ctl = new AbortController();
    this.running.set(id, ctl);
    this.used[kind]++;
    this.reached = false;
    try {
      const v = await f(ctl.signal);
      // The fake provider spends nothing, so it does not use up the session cap.
      if (this.fake) this.used[kind]--;
      return v;
    } catch (e) {
      const counted = this.reached && (e as { name?: string })?.name !== "AbortError";
      if (!counted) this.used[kind]--;
      throw Object.assign(e instanceof Error ? e : new Error(String(e)), { counted });
    } finally {
      this.running.delete(id);
    }
  }

  private needKey(p: Provider): string {
    const k = this.keys[p];
    if (!k) throw new Error(`Add your ${p === "gemini" ? "Gemini" : "fal"} key in AI settings first.`);
    return k;
  }

  private async call(c: HttpCall, signal: AbortSignal): Promise<unknown> {
    checkRequestUrl(c.url);
    this.reached = true;
    const res = await this.deps.fetch(c.url, { ...c.init, signal, credentials: "omit", referrerPolicy: "no-referrer" });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (!res.ok) throw new Error(providerError(res.status, body));
    return body;
  }

  /** Turn a fal answer into a data URL; an https link is fetched (fal.media only). */
  private async falData(url: string, signal: AbortSignal): Promise<string> {
    const max = Math.max(LIMITS.background.bytes, LIMITS.sprite.bytes);
    const tooBig = () => new Error(`The image is over ${(max / 1024 / 1024).toFixed(0)} MB, the Studio's limit. Nothing was added.`);
    const notOk = () => new Error("fal returned an image the Studio cannot use. Only PNG, JPEG and WebP are accepted.");
    let bytes: Uint8Array;
    if (url.startsWith("data:image/")) {
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(url)) throw notOk();
      const b64 = url.slice(url.indexOf(",") + 1);
      if ((b64.length * 3) / 4 > max) throw tooBig();
      bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    } else {
      try {
        checkRequestUrl(url);
      } catch {
        throw new Error("fal returned an image from an unexpected host.");
      }
      const res = await this.deps.fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!res.ok) throw new Error(`Could not download the image (${res.status}).`);
      if (Number(res.headers?.get?.("content-length") ?? 0) > max) throw tooBig();
      bytes = new Uint8Array(await (await res.blob()).arrayBuffer());
    }
    if (bytes.length > max) throw tooBig();
    const kind = sniff(bytes);
    if (kind !== "png" && kind !== "jpeg" && kind !== "webp") throw notOk();
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:${MIME[kind]};base64,${btoa(s)}`;
  }

  private async sleep(ms: number, signal: AbortSignal): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(resolve, ms);
      signal.addEventListener("abort", () => {
        clearTimeout(t);
        reject(Object.assign(new Error("Cancelled."), { name: "AbortError" }));
      });
    });
  }

  private async image(req: ImageRequest, signal: AbortSignal): Promise<ImageResult> {
    if (typeof req.prompt !== "string" || req.prompt.trim().length < 3) throw new Error("Write a prompt of a few words first.");
    if (req.prompt.length > 1000) throw new Error("Keep the prompt under 1000 characters.");
    if (this.fake) {
      this.reached = true;
      await this.sleep(this.deps.fakeDelayMs ?? 1500, signal);
      return { dataUrl: await this.deps.fakeImage(req.kind, req.prompt), provider: "fake", model: "fake-image", transparent: req.kind === "sprite", note: "Fake provider: a placeholder, no network call, no cost." };
    }
    if (req.provider === "gemini") {
      const key = this.needKey("gemini");
      const parsed = parseGeminiImage(await this.call(geminiImageCall(req, key), signal));
      if (!parsed.ok) throw new Error(parsed.message);
      return {
        dataUrl: parsed.dataUrl,
        provider: "gemini",
        model: GEMINI.imageModel,
        transparent: false,
        note: req.kind === "sprite" ? "Gemini cannot make transparent backgrounds, so this sprite has a plain background. Use fal with \"Remove background\" for a cut-out." : undefined,
      };
    }
    const key = this.needKey("fal");
    const first = parseFalImage(await this.call(falImageCall(req, key), signal));
    if (!first.ok) throw new Error(first.message);
    let dataUrl = await this.falData(first.url, signal);
    let transparent = false;
    if (req.kind === "sprite" && req.removeBackground) {
      const cut = parseFalImage(await this.call(falBackgroundCall(dataUrl, key), signal));
      if (!cut.ok) throw new Error(cut.message);
      dataUrl = await this.falData(cut.url, signal);
      transparent = true;
    }
    return {
      dataUrl,
      provider: "fal",
      model: transparent ? `${FAL.imageModel} + ${FAL.bgModel}` : FAL.imageModel,
      transparent,
      note: req.kind === "sprite" && !transparent ? "FLUX does not make transparent backgrounds. Tick \"Remove background\" to cut the character out." : undefined,
    };
  }

  /**
   * Download a fal audio file as a data URL. Refuses a host outside ALLOWED_HOSTS, a file over
   * the Studio's audio cap (checked on the announced size first, then on the real bytes), and WAV.
   */
  private async audioData(url: string, signal: AbortSignal): Promise<string> {
    const max = LIMITS.audio.bytes;
    const mb = (n: number) => (n / 1024 / 1024).toFixed(1);
    if (!url.startsWith("data:audio/")) {
      try {
        checkRequestUrl(url);
      } catch {
        throw new Error("fal returned the sound from a host this Studio does not allow, so it was not downloaded. Nothing was added.");
      }
    }
    let bytes: Uint8Array;
    if (url.startsWith("data:audio/")) {
      const b64 = url.slice(url.indexOf(",") + 1);
      if ((b64.length * 3) / 4 > max) throw new Error(`The sound is over ${mb(max)} MB, the Studio's limit. Ask for a shorter clip.`);
      bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    } else {
      const res = await this.deps.fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!res.ok) throw new Error(`Could not download the sound (${res.status}).`);
      const len = Number(res.headers?.get?.("content-length") ?? 0);
      if (len > max) throw new Error(`The sound is ${mb(len)} MB. The Studio's limit is ${mb(max)} MB. Ask for a shorter clip.`);
      bytes = new Uint8Array(await (await res.blob()).arrayBuffer());
    }
    if (bytes.length > max) throw new Error(`The sound is ${mb(bytes.length)} MB. The Studio's limit is ${mb(max)} MB. Ask for a shorter clip.`);
    const t = String.fromCharCode(...bytes.subarray(0, 12));
    if (t.startsWith("RIFF") && t.slice(8, 12) === "WAVE") throw new Error("The model returned a WAV file. The Studio takes only MP3 or OGG, so it was not added.");
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:${t.startsWith("OggS") ? "audio/ogg" : "audio/mpeg"};base64,${btoa(s)}`;
  }

  private async audio(req: AudioRequest, signal: AbortSignal): Promise<AudioResult> {
    const m = audioModel(String(req?.model));
    if (!m) throw new Error("Pick a sound model from the list.");
    if (req.kind !== m.kind) throw new Error(`${m.label} makes ${m.kind === "sfx" ? "sound effects" : "music"}, not ${req.kind === "sfx" ? "sound effects" : "music"}.`);
    if (typeof req.prompt !== "string" || req.prompt.trim().length < 3) throw new Error("Write a prompt of a few words first.");
    if (req.prompt.length > 600) throw new Error("Keep the prompt under 600 characters.");
    if (!Number.isFinite(req.seconds) || req.seconds < m.minSeconds || req.seconds > m.maxSeconds) throw new Error(`Ask for ${m.minSeconds} to ${m.maxSeconds} seconds with ${m.label}.`);
    if (this.fake) {
      this.reached = true;
      await this.sleep(this.deps.fakeDelayMs ?? 1200, signal);
      return { dataUrl: m.kind === "sfx" ? FAKE_SFX_MP3 : FAKE_MUSIC_MP3, provider: "fake", model: `fake-${m.kind}`, note: "Fake provider: a short test tone, no network call, no cost." };
    }
    const key = this.needKey("fal");
    const parsed = parseFalAudio(await this.call(falAudioCall(req, key), signal));
    if (!parsed.ok) throw new Error(parsed.message);
    return { dataUrl: await this.audioData(parsed.url, signal), provider: "fal", model: m.id };
  }

  private async text(req: TextRequest, signal: AbortSignal): Promise<TextResult> {
    if (typeof req.prompt !== "string" || req.prompt.length > 200_000) throw new Error("The request is too large.");
    if (this.fake) {
      this.reached = true;
      await this.sleep(this.deps.fakeDelayMs ?? 1200, signal);
      return { json: fakeText(req), provider: "fake", model: "fake-text" };
    }
    const key = this.needKey("gemini");
    const parsed = parseGeminiText(await this.call(geminiTextCall(req, key), signal));
    if (!parsed.ok) throw new Error(parsed.message);
    return { json: parsed.json, provider: "gemini", model: GEMINI.textModel };
  }
}
