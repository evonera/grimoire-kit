# @grimoire/engine

Grimoire Kit's headless story engine. Zero runtime dependencies. Runs in Node and the browser.

## Install

This package lives inside the Grimoire Kit monorepo as a workspace package. No separate install is needed.

## API

```ts
import { create, validate, stats, loadStory } from "@grimoire/engine";
```

### create(story, adapters?)

Creates an engine instance for a Story document.

```ts
const engine = create(story);
```

**Methods:**

| Method | Returns | Description |
|--------|---------|-------------|
| `step()` | `Event[]` | Advance one line; surface choices / ending when lines run out. |
| `choose(index)` | `Event[]` | Accept choice `index` among visible choices. |
| `start({ nodeId, vars? })` | `Event[]` | Warp to any node; unknown nodeId returns a diagnostic event (no throw). |
| `save()` | `Snapshot` | Serialisable snapshot of current state. |
| `load(snapshot)` | `void` | Restore from a snapshot. |
| `rollback(n?)` | `void` | Undo `n` steps (default 1). |
| `state` (getter) | `Snapshot` | Read-only view of current state. |

**Events emitted:**

| Type | Fields | When |
|------|--------|------|
| `line` | `text`, `speaker?` | A line is emitted. |
| `scene` | `scene` | Entering a node with a scene declaration. |
| `choices` | `choices[]` | Node's visible choices (filtered by `if` conditions). |
| `ending` | `ending` | An ending node is reached. |
| `varsChanged` | `vars` | Variables changed (effects applied). |
| `diagnostic` | `diagnostic` | A runtime error (e.g. unknown node). |

### validate(story)

Returns `Diagnostic[]` with `code`, `severity`, optional `nodeId`, `message`.

Codes: E000–E011 (errors), W001–W003 (warnings). See `src/validate.ts` for the full rule table.

### stats(story)

Returns `{ wordCount, nodeCount, endingCount, avgBranchFactor, estimatedMinutes }`.

### loadStory(raw, schemaPath?)

Parses and validates a raw story object against the JSON Schema. Returns `{ story, diagnostics }`.

## Adapters

The engine is pure by default. Persistence is handled through adapters:

```ts
import { createLocalStorageAdapter, createMemoryAdapter } from "@grimoire/engine";
```

Implement `SaveAdapter` (`save(key, snapshot)`, `load(key)`) to plug in any storage backend.

## Story format

See `schema/story.schema.json` and `../../apps/the-hollow/story.json` for the reference example.

**Shape:** `meta` (title, start) + `variables` (number/boolean/string with min/max/constant) + `speakers` + `assets` + `nodes` (lines, scene, onEnter effects, choices/next/ending).

## Validation tool (CLI)

```
node tools/validate.mjs <path/to/story.json>
```

Exits 0 on success, 1 on errors, 2 on bad arguments.

## Testing

```
node_modules/.bin/vitest run   # from workspace root
```

7 property-based tests (fast-check), 98 tests total. The reference story (`apps/the-hollow/story.json`) must validate with zero diagnostics.

## Inspiration

- [Tuesday JS](https://github.com/Kirilllive/tuesday-js): compact 66 KB single-file engine; source model for the JSON story graph.
- [Vangard](https://github.com/vangard-ren-py): diagnostics table structure.
- [Ren'Py](https://www.renpy.org/): feature checklist. No code copied from any of these.
