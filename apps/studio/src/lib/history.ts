/** Snapshot undo/redo. Edits are immutable, so a snapshot is just a reference. */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** Name of the edit that produced each state, so undo can say what it undid. Parallel to past, present, future. */
  pastLabels: string[];
  presentLabel: string;
  futureLabels: string[];
}

export const initHistory = <T>(present: T): History<T> => ({ past: [], present, future: [], pastLabels: [], presentLabel: "", futureLabels: [] });

export function commit<T>(h: History<T>, next: T, limit: number, coalesce = false, label = "edit"): History<T> {
  if (next === h.present) return h;
  // Coalesced edits (typing in one field) replace the present without a new undo step.
  const merge = coalesce && h.past.length > 0;
  return {
    past: merge ? h.past : [...h.past, h.present].slice(-limit),
    present: next,
    future: [],
    pastLabels: merge ? h.pastLabels : [...h.pastLabels, h.presentLabel].slice(-limit),
    presentLabel: merge ? h.presentLabel : label,
    futureLabels: [],
  };
}

export function undo<T>(h: History<T>): History<T> {
  const prev = h.past[h.past.length - 1];
  if (prev === undefined) return h;
  return {
    past: h.past.slice(0, -1),
    present: prev,
    future: [h.present, ...h.future],
    pastLabels: h.pastLabels.slice(0, -1),
    presentLabel: h.pastLabels[h.pastLabels.length - 1] ?? "",
    futureLabels: [h.presentLabel, ...h.futureLabels],
  };
}

export function redo<T>(h: History<T>): History<T> {
  const next = h.future[0];
  if (next === undefined) return h;
  return {
    past: [...h.past, h.present],
    present: next,
    future: h.future.slice(1),
    pastLabels: [...h.pastLabels, h.presentLabel],
    presentLabel: h.futureLabels[0] ?? "edit",
    futureLabels: h.futureLabels.slice(1),
  };
}
