# Design: Story Format and Engine Core

## Overview

The engine is a pure state machine: `(story, state, input) -> (state', events)`. All presentation, audio and storage live outside it. The story document is validated twice: structurally by JSON Schema, and semantically by `validate()`, which checks graph rules JSON Schema cannot express.

## Package layout

```
packages/engine/
  schema/story.schema.json   # structural rules (JSON Schema 2020-12)
  src/types.ts               # Story, Node, Choice, Condition, Effect, State, Event, Diagnostic
  src/interpreter.ts         # create, step, choose, start, rollback
  src/conditions.ts          # evaluate(condition, vars)
  src/effects.ts             # apply(effect, vars, variableDefs) with clamping
  src/interpolate.ts         # {var} substitution
  src/validate.ts            # rules E001-E013, W001-W003
  src/stats.ts
  src/save.ts                # snapshot model + adapter interface
  test/                      # vitest + fast-check
```

## Data model (summary)

See `packages/engine/schema/story.schema.json` for the authoritative shape and `apps/the-hollow/story.json` for a working example.

- **Story**: `meta { title, start, theme?, ... }` (`hud` lists status bars `{ label, var, max, color? }`; `theme` is an old text label, ignored, or an object `{ preset?, bg?, text?, accent?, font? }`; the player puts it under the app's `theme` prop), `variables`, `speakers`, `assets { images, music, sfx }`, `nodes`.
- **Node**: `lines[]`, optional `scene { image, music, sfx, fx[] }`, optional `onEnter` effects, and exactly one of `choices[]`, `next`, `ending`.
- **Choice**: `text`, `go`, optional `if` (condition), optional `effects[]`.
- **Condition**: `{var, op, value}` | `{all: []}` | `{any: []}` | `{not: {}}`. Operators: `== != > >= < <=`.
- **Effect**: `{op: "set" | "add", var, value}`.

`fx` names are free strings. Apps decide what `glitch` or `flicker` look like; the engine never interprets them.

## Engine API

```ts
create(story, adapters?): Engine
engine.step(): Event[]            // advance one line or surface the exit
engine.choose(index): Event[]     // apply effects, move to target
engine.start({ nodeId, vars? }): Event[]   // warp
engine.save(): Snapshot
engine.load(snapshot): void
engine.rollback(n?: number): void
validate(story): Diagnostic[]
stats(story): Stats
```

**State** is immutable: `{ nodeId, lineIndex, vars, history: Snapshot[] }`. Every transition returns a new state, which makes rollback and save/load trivial and testable.

**Events out:** `line`, `scene`, `choices`, `ending`, `varsChanged`.
**Adapters in:** `save` (default localStorage), `audio`, `textSpeed`.

## Validation rules

| Code | Severity | Rule |
|---|---|---|
| E001 | error | `go` / `next` / `meta.start` target does not exist |
| E002 | error | Node has no exit (`choices`, `next` or `ending`), or more than one |
| E003 | error | Node is unreachable from `meta.start` |
| E004 | error | Undeclared variable or speaker used in `if`, effects, text interpolation or lines |
| E005 | error | Asset key referenced in a scene is missing from `assets` |
| E006 | error | `set` literal has the wrong type, or is outside `min`/`max` |
| E007 | error | `set` or `add` targets a `constant` variable |
| E008 | error | Node cannot reach any ending (inescapable loop) |
| E009 | error | Node offers choices but every choice has an `if` (soft-lock) |
| E010 | error | `add` applied to a non-number variable |
| E011 | error | `meta.start` is missing or not a node |
| E012 | error | `meta.theme` object has a colour that is not `#rrggbb`, a font or preset not in the fixed lists, an unknown field, or text on background under 4.5:1 contrast |
| E013 | error | `meta.hud` bar names an undeclared or non-number variable, has no positive `max`, a colour that is not `#rrggbb`, an empty label, or the list is longer than 6 bars |
| W001 | warning | Declared variable never used |
| W002 | warning | Declared speaker never used |
| W003 | warning | Declared asset never referenced |

### Algorithms

- **Reachability (E003):** BFS/DFS from `meta.start` following `go` and `next`.
- **Can reach ending (E008):** build the reverse graph, then BFS backwards from all ending nodes; any node not visited fails.
- **Soft-lock (E009):** a local check per node.
- **Cycles:** permitted. A retry loop (wrong answer returns to the same question) is valid as long as an exit to an ending exists.

## Correctness properties (fast-check)

1. **Validator soundness:** for any generated graph that `validate()` accepts, a random playthrough from `meta.start` always terminates at an ending or runs out of steps without ever reaching an undefined state.
2. **Save/load round-trip:** `load(save(s))` yields a state deep-equal to `s`, at any point of any playthrough.
3. **Rollback exactness:** after `k` steps, `rollback(k)` returns a state deep-equal to the original.
4. **Range invariant:** numeric variables always stay within `min` and `max` after any sequence of effects.
5. **No-throw warp:** `start({ nodeId })` never throws for any node id, valid or not.
6. **Determinism:** the same story and the same choice sequence always produce identical event streams.
7. **Generator sanity:** every story from the graph generator passes JSON Schema.

## Story map (UI)

A read-only SVG map: BFS layers from `meta.start`, back-edges drawn as curved arrows (cycles), nodes with several parents marked as convergence points, endings styled as terminals, choice conditions shown as small badges. Clicking a node opens the warp panel.

## Error handling

The engine returns diagnostics instead of throwing for story-data problems. It throws only for programmer errors (calling `choose` before `start`).

## Testing strategy

Unit tests for conditions, effects and interpolation. Fixture tests for the example stories (must validate with zero errors). Property tests for the seven properties above. Validator tests with one minimal bad story per rule code.
