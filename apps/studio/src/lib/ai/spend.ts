/**
 * Session spend guard: one request at a time, a per-session cap per kind, and
 * a running total of estimated cost. Lives in memory, so a reload resets it.
 */
export type SpendKind = "image" | "story" | "audio";

export const DEFAULT_CAPS: Record<SpendKind, number> = { image: 20, story: 10, audio: 10 };

/** "1 image", "3 story requests". */
export const capNoun = (kind: SpendKind, n: number): string => (kind === "image" ? (n === 1 ? "image" : "images") : kind === "audio" ? (n === 1 ? "sound clip" : "sound clips") : n === 1 ? "story request" : "story requests");

export type Reservation = { ok: true; release: (spent: boolean) => void } | { ok: false; message: string };

export class SpendGuard {
  caps: Record<SpendKind, number>;
  used: Record<SpendKind, number> = { image: 0, story: 0, audio: 0 };
  total = 0;
  busy = false;
  private listeners = new Set<() => void>();

  constructor(caps: Partial<Record<SpendKind, number>> = {}) {
    this.caps = { ...DEFAULT_CAPS, ...caps };
  }

  /** Settings may only lower a cap during a session (the worker holds the same rule). */
  setCap(kind: SpendKind, n: number): void {
    this.caps[kind] = Math.max(0, Math.min(this.caps[kind], Math.floor(n)));
    this.emit();
  }

  left(kind: SpendKind): number {
    return Math.max(0, this.caps[kind] - this.used[kind]);
  }

  /**
   * Take the single request slot and one unit of the cap. The caller must call
   * `release(spent)`: `spent` false (cancelled or failed before the provider
   * charged) gives the unit back.
   */
  reserve(kind: SpendKind, cost: number): Reservation {
    if (this.busy) return { ok: false, message: "Another AI request is running. Wait for it or cancel it." };
    if (this.left(kind) <= 0) {
      return { ok: false, message: `You reached this session's limit of ${this.caps[kind]} ${capNoun(kind, this.caps[kind])}. Reload the page to start a new session.` };
    }
    this.busy = true;
    this.used[kind]++;
    this.emit();
    let done = false;
    return {
      ok: true,
      release: (spent: boolean) => {
        if (done) return;
        done = true;
        this.busy = false;
        if (spent) this.total += cost;
        else this.used[kind]--;
        this.emit();
      },
    };
  }

  subscribe(f: () => void): () => void {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  }

  private emit(): void {
    for (const f of this.listeners) f();
  }
}
