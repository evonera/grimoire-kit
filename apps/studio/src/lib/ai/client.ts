/**
 * Page side of the AI worker. It sends requests and gets results. Keys are
 * memory-only: handed to the worker once and gone when the tab closes. They
 * are never written to localStorage, IndexedDB or anywhere else.
 */
import { textCost, imageCost, audioCost } from "./cost.ts";
import { redact } from "./redact.ts";
import { SpendGuard } from "./spend.ts";
import type { SpendKind } from "./spend.ts";
import type { AudioRequest, AudioResult, FromWorker, ImageRequest, ImageResult, KeyStatus, Provider, TextRequest, TextResult, ToWorker } from "./types.ts";

/** Where an older build kept "remembered" keys. Deleted on load. */
export const LEGACY_KEY_PREFIX = "grimoire-studio-ai-key:";

/** Remove keys an older build may have left in localStorage. */
export function purgeLegacyKeys(storage: Pick<Storage, "length" | "key" | "removeItem"> | null): number {
  if (!storage) return 0;
  const doomed: string[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k?.startsWith(LEGACY_KEY_PREFIX)) doomed.push(k);
    }
    for (const k of doomed) storage.removeItem(k);
  } catch {
    /* storage blocked: nothing to purge */
  }
  return doomed.length;
}

/** A worker message without its id; the client numbers messages itself. */
type Msg = ToWorker extends infer T ? (T extends { id: number } ? Omit<T, "id"> : never) : never;

type Reply = { value: unknown; counted: boolean };
type Pending = { resolve: (v: Reply) => void; reject: (e: Error) => void };

export class AiError extends Error {
  constructor(
    message: string,
    public cancelled = false,
    public counted = false,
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
    storage: Pick<Storage, "length" | "key" | "removeItem"> | null = globalThis.localStorage ?? null,
  ) {
    purgeLegacyKeys(storage);
    worker.onmessage = (e) => {
      const m = e.data;
      const p = this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id);
      if (m.ok) p.resolve({ value: m.value, counted: m.counted === true });
      else p.reject(new AiError(redact(m.error), m.cancelled, m.counted === true));
    };
    void this.send<KeyStatus>({ op: "init", fake }).then((s) => this.setStatus(s));
    this.spend.subscribe(() => this.emit());
  }

  private async send<T>(m: Msg, id = ++this.seq): Promise<T> {
    return (await this.sendRaw(m, id)).value as T;
  }

  private sendRaw(m: Msg, id = ++this.seq): Promise<Reply> {
    return new Promise<Reply>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ ...m, id } as ToWorker);
    });
  }

  private setStatus(s: KeyStatus): void {
    this.status = s;
    this.emit();
  }

  async setKey(p: Provider, key: string): Promise<void> {
    this.setStatus(await this.send<KeyStatus>({ op: "setKey", provider: p, key }));
  }

  /** Forget a key in the worker's memory (or every key). */
  async forget(p?: Provider): Promise<void> {
    this.setStatus(await this.send<KeyStatus>({ op: "forget", provider: p }));
  }

  /** Lower a session cap on the page and in the worker, which enforces it. */
  setCap(kind: SpendKind, n: number): void {
    this.spend.setCap(kind, n);
    void this.send({ op: "setCaps", caps: { [kind]: this.spend.caps[kind] } });
  }

  /** True when this provider can be used now (a key is set, or the fake switch is on). */
  ready(p: Provider): boolean {
    return this.status.fake || this.status[p];
  }

  private async run<T>(kind: SpendKind, cost: number, m: Msg, signal?: AbortSignal): Promise<T> {
    const r = this.spend.reserve(kind, this.status.fake ? 0 : cost);
    if (!r.ok) throw new AiError(r.message);
    const id = ++this.seq;
    const onAbort = () => this.worker.postMessage({ id: ++this.seq, op: "cancel", target: id });
    signal?.addEventListener("abort", onAbort);
    try {
      const v = await this.sendRaw(m, id);
      r.release(!this.status.fake); // fake requests are free, so they do not use up the cap
      return v.value as T;
    } catch (e) {
      // The worker says whether the request reached the provider; the page count follows it.
      r.release(e instanceof AiError && e.counted);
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

  audio(req: AudioRequest, signal?: AbortSignal): Promise<AudioResult> {
    return this.run("audio", audioCost(req.model, req.seconds), { op: "audio", req }, signal);
  }

  subscribe(f: () => void): () => void {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  }

  private emit(): void {
    for (const f of this.listeners) f();
  }
}
