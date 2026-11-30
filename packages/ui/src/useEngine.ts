/**
 * useEngine: owns one Engine instance for a story. The screen is always
 * derived from the engine snapshot (see deriveView), so step / choose /
 * warp / rollback / load / restart all go through one `sync`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { create } from "@grimoire/engine";
import type { Engine, Event, Ending, Scene, Snapshot, Story, VarMap } from "@grimoire/engine";
import { deriveView } from "./deriveView.ts";
import type { LogLine } from "./deriveView.ts";

export interface HistoryEntry extends LogLine {
  key: number;
}

export type LineView = LogLine;

export interface ChoiceView {
  text: string;
  index: number;
}

export interface EngineView {
  engine: Engine;
  line: LineView | null;
  scene: Scene | null;
  /** Changes once per entry into a node that sets a scene (not on re-render). */
  sceneEntry: string | null;
  choices: ChoiceView[] | null;
  ending: Ending | null;
  vars: VarMap;
  nodeId: string;
  history: HistoryEntry[];
  /** True when at least one engine call can be undone. */
  canRollback: boolean;
  step: () => void;
  choose: (index: number) => void;
  warp: (nodeId: string) => void;
  /** Go back to the previously shown line. */
  rollback: () => void;
  /** Start the story over from `meta.start` with a clean history. */
  restart: () => void;
  /** Restore a saved snapshot and redisplay its line. */
  load: (snap: Snapshot) => void;
}

const MAX_STEPS_PER_DISPATCH = 500;

export function useEngine(story: Story, autoStart: boolean): EngineView {
  const engine = useMemo(() => create(story), [story]);
  const [snap, setSnap] = useState<Snapshot>(() => engine.state);
  const [choices, setChoices] = useState<ChoiceView[] | null>(null);

  const view = useMemo(() => deriveView(story, snap), [story, snap]);
  const history = useMemo<HistoryEntry[]>(
    () => view.log.map((l, i) => ({ ...l, key: i })),
    [view.log],
  );

  const sync = useCallback(
    (nextChoices: ChoiceView[] | null) => {
      setSnap(engine.state);
      setChoices(nextChoices);
    },
    [engine],
  );

  /** Step until a line, the choices or an ending is visible. */
  const runUntilVisible = useCallback(() => {
    let found: ChoiceView[] | null = null;
    const pos = () => {
      const s = engine.state;
      return `${s.nodeId}:${s.lineIndex}:${s.ended}`;
    };
    for (let i = 0; i < MAX_STEPS_PER_DISPATCH; i++) {
      const before = pos();
      const batch: Event[] = engine.step();
      const ch = batch.find((e) => e.type === "choices");
      if (ch && ch.type === "choices") found = ch.choices.map((c) => ({ text: c.text, index: c.index }));
      if (found || batch.some((e) => e.type === "line" || e.type === "ending")) break;
      // A `next` into a node can emit no events at all; keep going while the state moves.
      if (batch.length === 0 && pos() === before) break;
    }
    sync(found);
  }, [engine, sync]);

  const step = useCallback(() => {
    if (choices !== null || engine.state.ended) return;
    runUntilVisible();
  }, [choices, engine, runUntilVisible]);

  const choose = useCallback(
    (index: number) => {
      if (choices === null) return;
      engine.choose(index);
      runUntilVisible();
    },
    [choices, engine, runUntilVisible],
  );

  const warp = useCallback(
    (nodeId: string) => {
      const events = engine.start({ nodeId });
      if (events.some((e) => e.type === "diagnostic")) return;
      runUntilVisible();
    },
    [engine, runUntilVisible],
  );

  const restart = useCallback(() => {
    engine.start({ nodeId: story.meta.start });
    engine.load({ ...engine.state, history: [] });
    runUntilVisible();
  }, [engine, runUntilVisible, story.meta.start]);

  const load = useCallback(
    (saved: Snapshot) => {
      engine.load(saved);
      // A save keeps the line it showed (lineIndex already points past it);
      // only a freshly entered node needs a step to show its first line.
      if (engine.state.lineIndex === 0 && !engine.state.ended) runUntilVisible();
      else sync(null);
    },
    [engine, runUntilVisible, sync],
  );

  const rollback = useCallback(() => {
    if (choices !== null) {
      // Choices sit after the last line: Back just redisplays that line.
      setChoices(null);
      return;
    }
    // Undo calls until a line is on screen again (skips node entries with no line).
    do {
      engine.rollback(1);
    } while (engine.state.lineIndex === 0 && !engine.state.ended && engine.state.history.length > 0);
    if (engine.state.lineIndex === 0 && !engine.state.ended) runUntilVisible();
    else sync(null);
  }, [choices, engine, runUntilVisible, sync]);

  const startedRef = useRef(false);
  useEffect(() => {
    if (autoStart && !startedRef.current) {
      startedRef.current = true;
      runUntilVisible();
    }
  }, [autoStart, runUntilVisible]);

  return {
    engine,
    line: view.line,
    scene: view.scene,
    sceneEntry: view.sceneEntry,
    choices,
    ending: view.ending,
    vars: view.vars,
    nodeId: snap.nodeId,
    history,
    canRollback: choices !== null || view.log.length > (view.ending ? 0 : 1),
    step,
    choose,
    warp,
    rollback,
    restart,
    load,
  };
}
