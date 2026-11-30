/**
 * deriveView: a pure function from (story, engine snapshot) to what the
 * player should show. The on-screen line, scene, ending, vars and the
 * line log are all computed from engine state, so Load, Back and Play
 * again can never leave the log out of step with the screen.
 *
 * Reading the snapshot: a step that emits line k goes from an entry with
 * lineIndex k to the next entry (or the current state) with lineIndex k+1
 * in the same node. That pair is the only way a line enters the log.
 *
 * shortcut: a warp from a node whose lines are all shown looks like a
 * plain choose/next, so the log keeps its older lines; upgrade by having
 * the engine tag history entries with the call that made them.
 */
import { evaluate, initialVars, interpolate } from "@grimoire/engine";
import type { Ending, HistoryEntry, Scene, Snapshot, Story, VarMap } from "@grimoire/engine";

export interface LogLine {
  speaker?: string;
  text: string;
}

export interface DerivedView {
  /** The line on screen, or null when none is shown yet (needs a step). */
  line: LogLine | null;
  scene: Scene | null;
  /** Identifies the entry (node + position on the path) that set `scene`; null without a scene. */
  sceneEntry: string | null;
  ending: Ending | null;
  vars: VarMap;
  /** Every line shown on the current path, oldest first. */
  log: LogLine[];
  /** True when the node was entered but nothing was shown: call step(). */
  needsStep: boolean;
}

function lineAt(story: Story, e: HistoryEntry): LogLine | null {
  const l = story.nodes[e.nodeId]?.lines[e.lineIndex];
  if (!l) return null;
  const speaker = l.speaker ? (story.speakers?.[l.speaker]?.name ?? l.speaker) : undefined;
  return { speaker, text: interpolate(l.text, e.vars) };
}

export function deriveView(story: Story, snap: Snapshot): DerivedView {
  const entries: HistoryEntry[] = [...snap.history, snap];
  let log: LogLine[] = [];
  for (let i = 0; i + 1 < entries.length; i++) {
    const h = entries[i] as HistoryEntry;
    const n = entries[i + 1] as HistoryEntry;
    if (h.ended) {
      log = []; // a restart after an ending begins a fresh log
      continue;
    }
    const node = story.nodes[h.nodeId];
    if (!node || h.lineIndex >= node.lines.length) continue; // choose / next / ending
    if (n.nodeId === h.nodeId && n.lineIndex === h.lineIndex + 1) {
      const l = lineAt(story, h);
      if (l) log.push(l);
    } else {
      log = []; // a warp: the old path is gone
    }
  }

  let scene: Scene | null = null;
  let sceneEntry: string | null = null;
  for (let i = entries.length - 1; i >= 0; i--) {
    const id = (entries[i] as HistoryEntry).nodeId;
    const s = story.nodes[id]?.scene;
    if (s) {
      // Entry = start of the run of consecutive entries in this node (one per line shown).
      let first = i;
      while (first > 0 && (entries[first - 1] as HistoryEntry).nodeId === id) first--;
      scene = s;
      sceneEntry = `${id}#${first}`;
      break;
    }
  }

  const node = story.nodes[snap.nodeId];
  const ending = snap.ended ? (node?.ending ?? null) : null;
  // Shown directly from the state, so a save with no history still redisplays its line.
  const shown =
    !snap.ended && snap.lineIndex > 0 ? lineAt(story, { ...snap, lineIndex: snap.lineIndex - 1 }) : null;
  return {
    line: shown,
    scene,
    sceneEntry,
    ending,
    vars: snap.vars,
    log,
    needsStep: !snap.ended && snap.lineIndex === 0,
  };
}

/**
 * Choices to mark "Unlocked by something you did": visible now, with an `if` that is FALSE at the
 * story's starting variables. A condition already true at the start (such as `lives > 0` on a
 * retry) unlocked nothing, so it gets no mark. Choices are matched to their definitions by text,
 * the first match winning, as before.
 */
export function unlockedChoices(story: Story, nodeId: string, choices: ReadonlyArray<{ text: string; index: number }>): Set<number> {
  const set = new Set<number>();
  const defs = story.nodes[nodeId]?.choices ?? [];
  const start = initialVars(story.variables ?? {});
  for (const c of choices) {
    const cond = defs.find((d) => d.text === c.text)?.if;
    if (cond && !evaluate(cond, start)) set.add(c.index);
  }
  return set;
}
