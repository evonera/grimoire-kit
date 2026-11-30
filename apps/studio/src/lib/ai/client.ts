/**
 * Page side of the AI worker. It sends requests and gets results; it never
 * holds a key after handing it over, except when the user ticks "Remember on
 * this device", in which case the key is also kept in localStorage under its
 * own name (never with projects) so it can be handed to the worker again.
 */
import { textCost, imageCost } from "./cost.ts";
import { redact } from "./redact.ts";
import { SpendGuard } from "./spend.ts";
import type { FromWorker, ImageRequest, ImageResult, KeyStatus, Provider, TextRequest, TextResult, ToWorker } from "./types.ts";

/** Separate from the `grimoire-studio` IndexedDB and its stash keys. */
export const REMEMBER_KEY = (p: Provider) => `grimoire-studio-ai-key:${p}`;

/** A worker message without its id; the client numbers messages itself. */
type Msg = ToWorker extends infer T ? (T extends { id: number } ? Omit<T, "id"> : never) : never;

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

export class AiError extends Error {
  constructor(
    message: string,
    public cancelled = false,
  ) {
    super(message);
  }
}

export interface WorkerLike {
  postMessage(m: ToWorker): void;
  onmessage: ((e: MessageEvent<FromWorker>) => void) | null;
}

export class AiClient {
  private seq = 0;
  private pending = new Map<number, Pending>();
  status: KeyStatus = { gemini: false, fal: false, fake: false };
  readonly spend = new SpendGuard();
  private listeners = new Set<() => void>();

  constructor(
    private worker: WorkerLike,
    fake: boolean,
    private storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null = globalThis.localStorage ?? null,
  ) {
    worker.onmessage = (e) => {
      const m = e.data;
      const p = this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id);
      if (m.ok) p.resolve(m.value);
      else p.reject(new AiError(redact(m.error), m.cancelled));
    };
    void this.send<KeyStatus>({ op: "init", fake }).then((s) => this.setStatus(s));
    // Keys the user chose to remember on this device.
    for (const p of ["gemini", "fal"] as const) {
      const k = this.read(p);
      if (k) void this.setKey(p, k, true).catch(() => {});
    }
    this.spend.subscribe(() => this.emit());
  }

  private read(p: Provider): string | null {
    try {
      return this.storage?.getItem(REMEMBER_KEY(p)) ?? null;
    } catch {
      return null;
    }
  }

  remembered(p: Provider): boolean {
    return !!this.read(p);
  }

  private send<T>(m: Msg, id = ++this.seq): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.worker.postMessage({ ...m, id } as ToWorker);
    });
  }

  private setStatus(s: KeyStatus): void {
    this.status = s;
    this.emit();
  }

  async setKey(p: Provider, key: string, remember: boolean): Promise<void> {
    const s = await this.send<KeyStatus>({ op: "setKey", provider: p, key });
    try {
      if (remember) this.storage?.setItem(REMEMBER_KEY(p), key.trim());
      else this.storage?.removeItem(REMEMBER_KEY(p));
    } catch {
      /* storage blocked: memory only */
    }
    this.setStatus(s);
  }

  /** Forget a key everywhere: the worker's memory and this device. */
  async forget(p?: Provider): Promise<void> {
    for (const q of p ? [p] : (["gemini", "fal"] as const)) {
      try {
        this.storage?.removeItem(REMEMBER_KEY(q));
      } catch {
        /* ignore */
      }
    }
    this.setStatus(await this.send<KeyStatus>({ op: "forget", provider: p }));
  }

  /** True when this provider can be used now (a key is set, or the fake switch is on). */
  ready(p: Provider): boolean {
    return this.status.fake || this.status[p];
  }

  private async run<T>(kind: "image" | "story", cost: number, m: Msg, signal?: AbortSignal): Promise<T> {
    const r = this.spend.reserve(kind, this.status.fake ? 0 : cost);
    if (!r.ok) throw new AiError(r.message);
    const id = ++this.seq;
    const onAbort = () => this.worker.postMessage({ id: ++this.seq, op: "cancel", target: id });
    signal?.addEventListener("abort", onAbort);
    try {
      const v = await this.send<T>(m, id);
      r.release(true);
      return v;
    } catch (e) {
      // A cancelled or refused request is not counted; a failed provider call may still have cost, so count it.
      r.release(!(e instanceof AiError && e.cancelled) && !/Add your|does not look|Write a prompt|Keep the prompt/.test(String((e as Error).message)));
      throw e;
    } finally {
      signal?.removeEventListener("abort", onAbort);
    }
  }

  image(req: ImageRequest, signal?: AbortSignal): Promise<ImageResult> {
    return this.run("image", imageCost(req.provider, req.kind, req.removeBackground), { op: "image", req }, signal);
  }

  text(req: TextRequest, signal?: AbortSignal): Promise<TextResult> {
    return this.run("story", textCost(req.purpose), { op: "text", req }, signal);
  }

  subscribe(f: () => void): () => void {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  }

  private emit(): void {
    for (const f of this.listeners) f();
  }
}
