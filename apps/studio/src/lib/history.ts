/** Snapshot undo/redo. Edits are immutable, so a snapshot is just a reference. */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

export const initHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] });

export function commit<T>(h: History<T>, next: T, limit: number, coalesce = false): History<T> {
  if (next === h.present) return h;
  // Coalesced edits (typing in one field) replace the present without a new undo step.
  const past = coalesce && h.past.length > 0 ? h.past : [...h.past, h.present].slice(-limit);
  return { past, present: next, future: [] };
}

export function undo<T>(h: History<T>): History<T> {
  const prev = h.past[h.past.length - 1];
  if (prev === undefined) return h;
  return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  const next = h.future[0];
  if (next === undefined) return h;
  return { past: [...h.past, h.present], present: next, future: h.future.slice(1) };
}
