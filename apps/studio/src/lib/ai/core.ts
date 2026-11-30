/**
 * The key holder. Runs inside a dedicated Web Worker (see ai.worker.ts); it
 * is a plain class so tests can drive it without a worker. Keys arrive once
 * by `setKey` and stay in this closure. No reply ever contains a key: replies
 * are images, parsed JSON, booleans, or redacted error text.
 */
import { FAL, GEMINI, isAllowedHost } from "./models.ts";
import { falBackgroundCall, falImageCall, geminiImageCall, geminiTextCall, parseFalImage, parseGeminiImage, parseGeminiText, providerError } from "./providers.ts";
import type { HttpCall } from "./providers.ts";
import { fakeText } from "./fake.ts";
import { redact } from "./redact.ts";
import type { FromWorker, ImageKind, ImageRequest, ImageResult, KeyStatus, Provider, TextRequest, TextResult, ToWorker } from "./types.ts";

export interface CoreDeps {
  fetch: typeof fetch;
  /** Draws a placeholder image for the fake provider. */
  fakeImage: (kind: ImageKind, prompt: string) => Promise<string>;
  /** Delay for the fake provider, so Cancel can be tried. */
  fakeDelayMs?: number;
}

export class AiCore {
  private keys: Partial<Record<Provider, string>> = {};
  private fake = false;
  private running = new Map<number, AbortController>();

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
        case "cancel":
          this.running.get(msg.target)?.abort();
          return { id, ok: true, value: true };
        case "image":
          return { id, ok: true, value: await this.track(id, (signal) => this.image(msg.req, signal)) };
        case "text":
          return { id, ok: true, value: await this.track(id, (signal) => this.text(msg.req, signal)) };
      }
    } catch (e) {
      const cancelled = (e as { name?: string })?.name === "AbortError";
      return { id, ok: false, cancelled, error: cancelled ? "Cancelled." : redact(e instanceof Error ? e.message : String(e), this.known()) };
    }
  }

  private async track<T>(id: number, f: (s: AbortSignal) => Promise<T>): Promise<T> {
    if (this.running.size > 0) throw new Error("Another AI request is running. Wait for it or cancel it.");
    const ctl = new AbortController();
    this.running.set(id, ctl);
    try {
      return await f(ctl.signal);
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
    const u = new URL(c.url);
    // Second fence after the page CSP: only the provider hosts, only https.
    if (u.protocol !== "https:" || !isAllowedHost(u.hostname)) throw new Error(`Blocked a request to ${u.hostname}.`);
    if (u.search.includes("key=")) throw new Error("Refusing to send a key in a URL.");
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
    if (url.startsWith("data:image/")) return url;
    const u = new URL(url);
    if (u.protocol !== "https:" || !isAllowedHost(u.hostname)) throw new Error("fal returned an image from an unexpected host.");
    const res = await this.deps.fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!res.ok) throw new Error(`Could not download the image (${res.status}).`);
    const blob = await res.blob();
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return `data:${blob.type || "image/png"};base64,${btoa(s)}`;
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

  private async text(req: TextRequest, signal: AbortSignal): Promise<TextResult> {
    if (typeof req.prompt !== "string" || req.prompt.length > 200_000) throw new Error("The request is too large.");
    if (this.fake) {
      await this.sleep(this.deps.fakeDelayMs ?? 1200, signal);
      return { json: fakeText(req), provider: "fake", model: "fake-text" };
    }
    const key = this.needKey("gemini");
    const parsed = parseGeminiText(await this.call(geminiTextCall(req, key), signal));
    if (!parsed.ok) throw new Error(parsed.message);
    return { json: parsed.json, provider: "gemini", model: GEMINI.textModel };
  }
}
