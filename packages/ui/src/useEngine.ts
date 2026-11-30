/**
 * useEngine: owns one Engine instance for a story and translates its
 * event stream into React state. All dispatch (step / choose / warp /
 * rollback / skip) goes through here.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { create } from "@grimoire/engine";
import type {
  Engine,
  Event,
  Scene,
  Ending,
  VarMap,
  Story,
} from "@grimoire/engine";

export interface HistoryEntry {
  key: number;
  speaker?: string;
  text: string;
}

export interface LineView {
  text: string;
  speaker?: string;
}

export interface ChoiceView {
  text: string;
  index: number;
}

export interface EngineView {
  engine: Engine;
  line: LineView | null;
  scene: Scene | null;
  choices: ChoiceView[] | null;
  ending: Ending | null;
  vars: VarMap;
  history: HistoryEntry[];
  /** True when at least one engine call can be undone. */
  canRollback: boolean;
  step: () => void;
  choose: (index: number) => void;
  warp: (nodeId: string) => void;
  rollback: () => void;
  /** Fast-forward until choices or an ending appear. */
  skipAhead: () => void;
}

interface ViewState {
  line: LineView | null;
  scene: Scene | null;
  choices: ChoiceView[] | null;
  ending: Ending | null;
  vars: VarMap;
  history: HistoryEntry[];
  canRollback: boolean;
}

const MAX_STEPS_PER_DISPATCH = 500;

export function useEngine(story: Story, autoStart: boolean): EngineView {
  const engine = useMemo(() => create(story), [story]);
  const [view, setView] = useState<ViewState>(() => ({
    line: null,
    scene: null,
    choices: null,
    ending: null,
    vars: engine.state.vars,
    history: [],
    canRollback: false,
  }));
  const keyRef = useRef(0);

  /** Fold engine events into view state. */
  const applyEvents = useCallback(
    (events: Event[], dropHistory: boolean) => {
      setView((v) => {
        const next: ViewState = {
          ...v,
          line: v.line,
          scene: v.scene,
          choices: v.choices,
          ending: v.ending,
          vars: v.vars,
          history: dropHistory ? [] : v.history,
          canRollback: engine.state.history.length > 0,
        };
        for (const ev of events) {
          if (ev.type === "line") {
            next.line = { text: ev.text, speaker: ev.speaker };
            next.choices = null;
            next.ending = null;
            keyRef.current += 1;
            next.history = [
              ...next.history,
              {
                key: keyRef.current,
                speaker: ev.speaker,
                text: ev.text,
              },
            ];
          } else if (ev.type === "scene") {
            next.scene = ev.scene;
          } else if (ev.type === "choices") {
            next.choices = ev.choices.map((c) => ({ text: c.text, index: c.index }));
            next.line = null;
          } else if (ev.type === "ending") {
            next.ending = ev.ending;
            next.line = null;
            next.choices = null;
          } else if (ev.type === "varsChanged") {
            next.vars = ev.vars;
          }
          // diagnostics: surfaced by the story validator, not the player.
        }
        return next;
      });
    },
    [engine],
  );

  /**
   * Run engine steps until something user-visible appears
   * (a line, the choices, or an ending). Handles `next`-only nodes,
   * which produce no visible event on the step that follows them.
   */
  const runUntilVisible = useCallback(
    (dropHistory: boolean) => {
      const events: Event[] = [];
      let visible = false;
      for (let i = 0; i < MAX_STEPS_PER_DISPATCH; i++) {
        const batch = engine.step();
        events.push(...batch);
        visible =
          batch.some(
            (e) => e.type === "line" || e.type === "choices" || e.type === "ending",
          );
        if (visible || batch.length === 0) break;
      }
      applyEvents(events, dropHistory);
    },
    [applyEvents, engine],
  );

  const step = useCallback(() => {
    runUntilVisible(false);
  }, [runUntilVisible]);

  const choose = useCallback(
    (index: number) => {
      if (view.choices === null) return;
      const events = engine.choose(index);
      applyEvents(events, false);
      runUntilVisible(false);
    },
    [applyEvents, engine, runUntilVisible, view.choices],
  );

  const warp = useCallback(
    (nodeId: string) => {
      const events = engine.start({ nodeId });
      applyEvents(events, true);
      if (events.some((e) => e.type === "diagnostic")) return;
      runUntilVisible(true);
    },
    [applyEvents, engine, runUntilVisible],
  );

  const rollback = useCallback(() => {
    if (engine.state.history.length === 0) return;
    engine.rollback(1);
    setView((v) => {
      const hadLine = v.line !== null;
      return {
        ...v,
        line: null,
        choices: null,
        ending: null,
        canRollback: engine.state.history.length > 0,
        history: hadLine ? v.history.slice(0, -1) : v.history,
      };
    });
    runUntilVisible(false);
  }, [engine, runUntilVisible]);

  const skipAhead = useCallback(() => {
    const events: Event[] = [];
    for (let i = 0; i < MAX_STEPS_PER_DISPATCH; i++) {
      const batch = engine.step();
      events.push(...batch);
      if (
        batch.some((e) => e.type === "choices" || e.type === "ending") ||
        batch.length === 0
      ) {
        break;
      }
    }
    applyEvents(events, false);
  }, [applyEvents, engine]);

  const startedRef = useRef(false);
  useEffect(() => {
    if (autoStart && !startedRef.current) {
      startedRef.current = true;
      runUntilVisible(false);
    }
  }, [autoStart, runUntilVisible]);

  return {
    engine,
    line: view.line,
    scene: view.scene,
    choices: view.choices,
    ending: view.ending,
    vars: view.vars,
    history: view.history,
    canRollback: view.canRollback,
    step,
    choose,
    warp,
    rollback,
    skipAhead,
  };
}
