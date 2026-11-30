/**
 * Grimoire Kit engine — public API surface.
 */

export { create, MAX_HISTORY } from "./interpreter.ts";
export { validate } from "./validate.ts";
export { stats } from "./stats.ts";
export { loadStoryFromObject } from "./load.ts";
export type { LoadResult } from "./load.ts";
export { createLocalStorageAdapter, createMemoryAdapter } from "./save.ts";
export type {
  Story,
  Node,
  Choice,
  Condition,
  Effect,
  Snapshot,
  HistoryEntry,
  Event,
  LineEvent,
  SceneEvent,
  ChoicesEvent,
  EndingEvent,
  VarsChangedEvent,
  DiagnosticEvent,
  Diagnostic,
  DiagnosticCode,
  Stats,
  SaveAdapter,
  Adapters,
  VarMap,
  Variables,
  VariableDef,
  NumberVariableDef,
  BooleanVariableDef,
  StringVariableDef,
  Scalar,
  Id,
  Meta,
  Speaker,
  Assets,
  Ending,
  Line,
  Scene,
} from "./types.ts";
export type { Engine } from "./interpreter.ts";
export { evaluate } from "./conditions.ts";
export { applyEffect, applyEffects, initialVars } from "./effects.ts";
export { interpolate } from "./interpolate.ts";
