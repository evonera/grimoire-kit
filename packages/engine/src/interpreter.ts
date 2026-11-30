/**
 * Grimoire Kit engine interpreter.
 * Pure state machine: (story, state, input) -> (state', events).
 * Never mutates state. No I/O, no random numbers, no clock.
 *
 * History rule: every state-changing engine call (step, choose, start)
 * pushes exactly one snapshot of the state as it was BEFORE the call,
 * so rollback(1) always undoes exactly one call.
 */
import type {
  Story,
  Snapshot,
  HistoryEntry,
  Event,
  VarMap,
  Adapters,
  Id,
  Choice,
} from "./types.ts";
import { evaluate } from "./conditions.ts";
import { applyEffects, initialVars, cloneEntry } from "./effects.ts";
import { interpolate } from "./interpolate.ts";

/** Most past entries kept; the oldest are dropped first. */
export const MAX_HISTORY = 200;

// ─── Internal state ───────────────────────────────────────────────────────────

interface InternalState {
  nodeId: Id;
  /** Index of the next line to emit; 0 = node not yet played. */
  lineIndex: number;
  vars: VarMap;
  /** Past snapshots, oldest first; one entry per state-changing call. */
  history: HistoryEntry[];
  /** True once an ending event has been emitted. */
  ended: boolean;
}

function snap(s: InternalState): Snapshot {
  return { ...cloneEntry(s), history: s.history.map(cloneEntry) };
}

/** Restore from a snapshot; an over-long saved history is trimmed to the cap. */
function fromSnap(sn: Snapshot): InternalState {
  return { ...cloneEntry(sn), history: sn.history.slice(-MAX_HISTORY).map(cloneEntry) };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Enter a node: apply its onEnter effects, reset lineIndex. No history push. */
function enterNode(story: Story, s: InternalState, targetId: Id): InternalState {
  const node = story.nodes[targetId];
  const nextVars = node
    ? applyEffects(node.onEnter, s.vars, story.variables)
    : s.vars;
  return { ...s, nodeId: targetId, lineIndex: 0, vars: nextVars };
}

/** Choices visible under the current variables, in display order. */
function visibleChoices(node: { choices?: Choice[] }, vars: VarMap): Choice[] {
  return (node.choices ?? []).filter((c) => !c.if || evaluate(c.if, vars));
}

/** Merge overrides (already type-checked) into the initial variable map. */
function makeInitialVars(story: Story, overrides?: VarMap): VarMap {
  const base = initialVars(story.variables);
  if (!overrides) return base;
  const merged: VarMap = { ...base };
  for (const [k, v] of Object.entries(overrides)) {
    const def = story.variables[k];
    if (!def) continue; // unknown variables are ignored
    if (def.type === "number" && typeof v === "number") {
      let n = v;
      if (def.min !== undefined && n < def.min) n = def.min;
      if (def.max !== undefined && n > def.max) n = def.max;
      merged[k] = n;
    } else if (def.type === typeof v) {
      merged[k] = v;
    }
  }
  return merged;
}

// ─── Engine interface ─────────────────────────────────────────────────────────

export interface Engine {
  /**
   * Advance one step:
   *  - if lines remain: emit the current line (and the scene, on the first)
   *  - if all lines are shown: emit the choices, follow `next` into the
   *    target node (events: varsChanged only), or emit the ending.
   * No-op (empty events) once the story has ended.
   */
  step(): Event[];

  /**
   * Accept a choice by its position among the currently visible choices
   * (the same order the choices event lists). Applies the choice's effects
   * in order, then moves to the target node. The target's first line is
   * emitted by the next `step()`.
   * Throws for programmer errors: no choices at this node, index out of range.
   */
  choose(index: number): Event[];

  /**
   * Warp to any node with variable overrides (clamped to declared ranges).
   * If the node does not exist, returns a diagnostic event and changes nothing.
   */
  start(opts: { nodeId: Id; vars?: VarMap }): Event[];

  /** Snapshot the current state (serialisable). */
  save(): Snapshot;

  /** Restore a state previously captured with save(). */
  load(snapshot: Snapshot): void;

  /** Undo n steps (default 1); stops at the beginning if history is short. */
  rollback(n?: number): void;

  /** Read-only view of the current state. */
  readonly state: Snapshot;
}

// ─── Factory ─────────────────────────────────────────────────────────────────

/**
 * Programmer error: `story` must have passed validate() without errors.
 * A malformed story may throw TypeError here; create() does not re-check shape.
 */
export function create(story: Story, _adapters?: Adapters): Engine {
  let st: InternalState = enterNode(story, {
    nodeId: story.meta.start,
    lineIndex: 0,
    vars: makeInitialVars(story),
    history: [],
    ended: false,
  }, story.meta.start);

  /** Push the current state onto history, then apply the mutation. */
  function commit(mutation: (s: InternalState) => InternalState): void {
    const history = [...st.history, cloneEntry(st)].slice(-MAX_HISTORY);
    st = mutation({ ...st, history });
  }

  function doStep(): Event[] {
    if (st.ended) return [];

    const node = story.nodes[st.nodeId];
    if (!node) {
      // Invalid story at runtime: surface a diagnostic and stop.
      commit((s) => ({ ...s, ended: true }));
      return [{
        type: "diagnostic",
        diagnostic: {
          code: "E001",
          severity: "error",
          message: `Node "${st.nodeId}" not found`,
        },
      }];
    }

    // Lines remain: emit one line (scene first, on the node's first line).
    if (st.lineIndex < node.lines.length) {
      const events: Event[] = [];
      if (st.lineIndex === 0 && node.scene) {
        events.push({ type: "scene", scene: node.scene });
      }
      const line = node.lines[st.lineIndex];
      if (line) {
        const speakerDisplay = line.speaker
          ? (story.speakers?.[line.speaker]?.name ?? line.speaker)
          : undefined;
        events.push({
          type: "line",
          text: interpolate(line.text, st.vars),
          speaker: speakerDisplay,
        });
      }
      commit((s) => ({ ...s, lineIndex: s.lineIndex + 1 }));
      return events;
    }

    // All lines shown: surface the exit.
    if (node.choices) {
      const visible = visibleChoices(node, st.vars);
      return [{
        type: "choices",
        choices: visible.map((c, i) => ({ text: c.text, index: i })),
      }];
    }

    if (node.next !== undefined) {
      const target = node.next;
      const events: Event[] = [];
      commit((s) => {
        const entered = enterNode(story, s, target);
        if (entered.vars !== s.vars) {
          events.push({ type: "varsChanged", vars: { ...entered.vars } });
        }
        return entered;
      });
      return events;
    }

    if (node.ending) {
      commit((s) => ({ ...s, ended: true }));
      return [{ type: "ending", ending: node.ending }];
    }

    return [];
  }

  function doChoose(index: number): Event[] {
    const node = story.nodes[st.nodeId];
    if (!node?.choices) {
      throw new Error(
        `choose() called but node "${st.nodeId}" has no choices`,
      );
    }
    const visible = visibleChoices(node, st.vars);
    const choice = visible[index];
    if (!choice) {
      throw new Error(
        `choose(${index}) out of range: ${visible.length} choice(s) visible`,
      );
    }

    const events: Event[] = [];
    commit((s) => {
      const newVars = applyEffects(choice.effects, s.vars, story.variables);
      if (newVars !== s.vars) {
        events.push({ type: "varsChanged", vars: { ...newVars } });
      }
      const entered = enterNode(story, { ...s, vars: newVars }, choice.go);
      return entered;
    });
    return events;
  }

  return {
    step: doStep,

    choose: doChoose,

    start(opts): Event[] {
      if (!story.nodes[opts.nodeId]) {
        return [{
          type: "diagnostic",
          diagnostic: {
            code: "E001",
            severity: "error",
            message: `start(): node "${opts.nodeId}" does not exist`,
          },
        }];
      }
      const events: Event[] = [];
      commit((s) => {
        const merged = makeInitialVars(story, opts.vars);
        const entered = enterNode(
          story,
          { ...s, vars: merged, ended: false },
          opts.nodeId,
        );
        if (entered.vars !== s.vars) {
          events.push({ type: "varsChanged", vars: { ...entered.vars } });
        }
        return entered;
      });
      return events;
    },

    save(): Snapshot {
      return snap(st);
    },

    load(snapshot: Snapshot): void {
      st = fromSnap(snapshot);
    },

    rollback(n = 1): void {
      let cur: InternalState = st;
      for (let i = 0; i < n; i++) {
        if (cur.history.length === 0) break;
        const prev = cur.history[cur.history.length - 1];
        if (!prev) break;
        cur = { ...cloneEntry(prev), history: cur.history.slice(0, -1) };
      }
      st = cur;
    },

    get state(): Snapshot {
      return snap(st);
    },
  };
}
