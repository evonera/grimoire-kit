# Grimoire Kit

Kiroween 2026, Skeleton Crew category.

Grimoire Kit is a skeleton for story games. A story is one JSON file. A small typed engine with no runtime dependencies plays it, a React shell draws it, and an app is a thin folder that supplies a story, a theme and its art. Two apps share the same foundation with no engine changes between them: **The Hollow**, a hand-written horror story with synthesised sound, and **Exam Dungeon**, a study game compiled from a list of questions.

## Live demo

- Landing page: [evonera.github.io/grimoire-kit](https://evonera.github.io/grimoire-kit/)
- The Hollow: [evonera.github.io/grimoire-kit/the-hollow](https://evonera.github.io/grimoire-kit/the-hollow/) (has sound: open it with sound on)
- Exam Dungeon: [evonera.github.io/grimoire-kit/exam-dungeon](https://evonera.github.io/grimoire-kit/exam-dungeon/) (no audio)
- Grimoire Studio: [evonera.github.io/grimoire-kit/studio](https://evonera.github.io/grimoire-kit/studio/) (make your own story game in the browser, desktop)

[![The Hollow, a scene](docs/screenshots/hollow-scene-1280x800.png)](https://evonera.github.io/grimoire-kit/the-hollow/)
[![Exam Dungeon, a question room](docs/screenshots/art-dungeon-question-1280x800.png)](https://evonera.github.io/grimoire-kit/exam-dungeon/)

Published with `pnpm deploy:pages`: both apps are built locally with a per-app `--base` and pushed to the `gh-pages` branch (no CI). To take it down, delete the `gh-pages` branch or disable Pages in the repo settings.

## What the skeleton is

```
                story.json   (the only thing an app must write)
                     |
                     v
  +--------------------------------------+
  | packages/engine   (no runtime deps)  |   validate, play, save, rollback
  +--------------------------------------+
                     |  events
                     v
  +--------------------------------------+
  | packages/ui   (React)                |   dialogue, choices, audio,
  |   <GrimoirePlayer story theme />     |   history, saves, story map
  +--------------------------------------+
            ^                    ^
            |                    |
   apps/the-hollow       apps/exam-dungeon       apps/<yours>
   (story + theme)       (compiler + story       (pnpm create-app)
                          + theme)
```

The engine is a state machine: you call `step()` or `choose(i)` and get events back (line, scene, choices, ending, variables changed). It knows nothing about genre. The UI turns events into screens. Apps configure both with data, CSS variables and one optional HUD slot.

## The two apps

| | The Hollow | Exam Dungeon |
|---|---|---|
| Content | Written by hand | 20 questions in `questions.json`, compiled by `apps/exam-dungeon/scripts/compile.mjs` |
| Size | 27 nodes, 7 endings, 706 words | 46 nodes, 4 endings, 1,189 words |
| Mechanic | Sanity variable, gated choices, loops, a secret ending | Torch variable, score, keys, retry rooms |
| Theme | Navy and amber, serif | Stone and orange, monospace |
| Art and sound | 9 SVG backdrops, 7 synthesised sounds | 4 SVG backdrops, no audio |
| Engine changes | None | None |

Both use only the public story format. Exam Dungeon shows that the format can carry a different kind of app: the compiler writes ordinary nodes, and `validate()` checks the result like any other story.

## Quickstart

Needs Node 22.18 or later and pnpm 11 or later (the `engines` field in `package.json`). Node 22.18 is the first release that runs the `.ts` engine source from the tools without a flag. CI and the author use Node 24 and pnpm 11; the apps also built on Node 26. Node 22.18 itself was not run.

```bash
pnpm install
pnpm check                      # typecheck, tests, validate, build both apps
pnpm --filter the-hollow dev    # http://localhost:5173
pnpm --filter exam-dungeon dev
```

Other commands:

```bash
pnpm test                       # engine, UI and tool tests
pnpm validate                   # validate every apps/*/story.json
pnpm validate apps/the-hollow/story.json   # validate given files
pnpm typecheck                  # tsc --noEmit in engine, ui and every app
pnpm build:apps                 # vite build in every app
pnpm --filter exam-dungeon compile   # rebuild its story.json from questions.json
```

## Build a third app in 10 minutes

```bash
pnpm create-app my-game
pnpm install
pnpm --filter my-game dev
```

`create-app` writes `apps/my-game/` with `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx` (mounts `GrimoirePlayer` with a theme object), `src/theme.css` and a valid 4-node `story.json`. The name must match `^[a-z][a-z0-9-]*$`, and the folder must not exist.

Measured on 2026-11-30 on a laptop with a warm pnpm store, for a fresh app:

| Step | Seconds |
|---|---|
| `pnpm create-app demo-third` | 0.9 |
| `pnpm install` | 1.9 |
| `npx tsc --noEmit` | 2.7 |
| `npx vite build` | 2.3 |
| `pnpm validate` | 1.5 |
| Total | 9.3 |

Commit `pnpm-lock.yaml` after `pnpm create-app` and `pnpm install`: the install changes it.

The tooling takes seconds. The rest of the 10 minutes is for editing `story.json` and the theme colours in `src/main.tsx`. A cold install on a new machine takes longer. Run `pnpm validate` after each edit.

## Engine API

`import { create, validate, stats, loadStoryFromObject } from "@grimoire/engine"`

| Call | What it does |
|---|---|
| `create(story)` | Returns an engine. |
| `engine.step()` | Advances one line, choice list, jump or ending. Returns events. |
| `engine.choose(index)` | Takes a visible choice, applies its effects, moves to its target. |
| `engine.start({ nodeId, vars })` | Warps to any node. Unknown node returns a diagnostic event. |
| `engine.save()` / `engine.load(snapshot)` | Serialisable snapshot in and out. |
| `engine.rollback(n)` | Undoes `n` steps (default 1). History keeps the last 200 (`MAX_HISTORY`). |
| `engine.state` | Read-only current snapshot. |
| `validate(story)` | Returns diagnostics (rules below). Does not throw on bad story data. |
| `stats(story)` | Word, node and ending counts, average branching, estimated minutes. |
| `loadStoryFromObject(obj)` | Shape check of a parsed JSON object. Returns `{ story, diagnostics }`. |
| `createLocalStorageAdapter()` / `createMemoryAdapter()` | Save slots. |
| `evaluate`, `applyEffect`, `applyEffects`, `initialVars`, `interpolate` | The pure helpers the interpreter uses. |

`@grimoire/engine/node` adds `loadStory` and `loadStoryFile`, which read files. They live in a separate entry so browser builds never see `node:fs`.

## Story format

The JSON Schema is `packages/engine/schema/story.schema.json`. Every node has `lines` and exactly one exit: `choices`, `next` or `ending`.

```json
{
  "$schema": "../../packages/engine/schema/story.schema.json",
  "meta": { "title": "Tiny", "version": 1, "start": "door" },
  "variables": { "brave": { "type": "boolean", "initial": false } },
  "nodes": {
    "door": {
      "lines": [{ "text": "A door. It is open." }],
      "choices": [
        { "text": "Step in", "go": "inside", "effects": [{ "op": "set", "var": "brave", "value": true }] },
        { "text": "Walk away", "go": "away" }
      ]
    },
    "inside": {
      "lines": [{ "text": "Warm light. Someone is waiting." }],
      "ending": { "title": "Welcome", "kind": "good" }
    },
    "away": {
      "lines": [{ "text": "You never learn what was inside." }],
      "ending": { "title": "Unknown", "kind": "neutral" }
    }
  }
}
```

- Variables are `number` (optional `min`, `max`), `boolean` or `string`, with an optional `constant` flag.
- Choices can carry `if` (compare with `==`, `!=`, `>`, `>=`, `<`, `<=`, combined with `all`, `any`, `not`) and `effects` (`set` or `add`).
- Nodes can have `onEnter` effects and a `scene` (`image`, `music`, `sfx`, `fx`).
- Text can read variables with `{name}`.
- Optional `speakers` and `assets` tables declare names and file paths used by lines and scenes.

## Validator rules

`pnpm validate` runs the JSON Schema, then `validate()`. Errors fail the run; warnings do not.

| Code | Meaning |
|---|---|
| E000 | The story is structurally malformed (wrong top-level shape, missing `nodes`, `lines` not an array, and so on) |
| E001 | A `next`, choice `go` target is not a node |
| E002 | A node does not have exactly one of `choices`, `next`, `ending` |
| E003 | A node is unreachable from `meta.start` |
| E004 | Undeclared variable or speaker (in effects, conditions or `{text}`) |
| E005 | Scene uses an image, music or sfx key missing from `assets` |
| E006 | `set` has the wrong type, or a number outside `min`/`max` |
| E007 | An effect changes a `constant` variable |
| E008 | A node cannot reach any ending |
| E009 | Every choice in a node has an `if`, so a player could be stuck |
| E010 | `add` on a non-number variable or with a non-number value |
| E011 | `meta.start` is missing or not a node |
| W001 | Variable declared but never used |
| W002 | Speaker declared but never used |
| W003 | Asset declared but never referenced |

## Property-based tests

`packages/engine/test/pbt.test.ts` uses [fast-check](https://github.com/dubzzz/fast-check) to generate random stories and check eight properties (nine test cases, because property 8 has two):

1. Validator soundness: a story `validate()` accepts always plays to an ending with defined state.
2. Save and load round-trip: `load(save(s))` equals `s` at any point.
3. Rollback exactness: `rollback(k)` restores the state from before `k` calls.
4. Range invariant: numeric variables stay within `min` and `max` under any effect sequence.
5. Warp safety: `start()` never throws, for valid or invalid node ids.
6. Determinism: the same story and choices give the same events.
7. Generator sanity: every generated story passes the JSON Schema.
8. Validator never throws: for any JSON value, and for stories with random keys deleted or replaced, `validate()` and `stats()` return results instead of throwing.

Real bugs found while writing these and the apps:

- Property 3 failed on its second run: `cloneSnapshot` dropped the `ended` field.
- A long retry-loop playthrough ran out of a 4 GB heap. Each history entry held a copy of all earlier history, so size roughly doubled every 1.4 steps. History entries are now flat and capped at 200. Tests are in `packages/engine/test/history.test.ts`.
- `validate()` threw `TypeError` on stories without `variables` or `nodes`. Found by reading the worker report, fixed with Property 8. Property 8 also caught a deleted array element (a hole in `choices`) that crashed the validator.
- A generated question containing `{a}` failed E004, because the engine reads it as a variable. The Exam Dungeon compiler now inserts an invisible U+2060 after `{`.

## Repo layout

```
packages/engine/    story engine, JSON Schema, validator, tests
packages/ui/        React shell: GrimoirePlayer and its parts
apps/the-hollow/    App 1: horror story
apps/exam-dungeon/  App 2: question bank compiler and story
tools/              validate, create-app, deploy-pages, preflight, gen-audio,
                    mcp-validator, and their tests
docs/               submission texts, Kiro write-up, plans, screenshots
.kiro/              specs, steering, hooks, agent, power, skills
KIRO.md             log of how Kiro was used
```

## Third-party libraries

| Library | Where | Use |
|---|---|---|
| react, react-dom | UI shell and apps | Rendering |
| vite, @vitejs/plugin-react | Apps | Dev server and build |
| typescript, @types/react, @types/react-dom, @types/node | Dev | Type checking |
| vitest | Dev | Test runner |
| fast-check | Dev | Property-based tests |
| ajv | Dev | JSON Schema check in `tools/validate.mjs`, `@grimoire/engine/node` and the property tests |

`packages/engine` has no runtime dependencies.

## Design inspiration, no code copied

- [Tuesday JS](https://github.com/Kirilllive/tuesday-js) (MIT): the idea of a story as a JSON graph of nodes.
- [Vangard Studio](https://github.com/bluemoonfoundry/bmf-vangard-renpy-ide) (AGPL): no code reused. Its diagnostic categories and story-map idea shaped the validator codes and the story-map view.
- [Ren'Py](https://www.renpy.org): the feature checklist (say, menu, jump, variables, save slots, skip, rollback).

## Art and audio, and what is AI-made

- **Art.** The 13 scene backdrops (`apps/the-hollow/public/assets/img/`, 9 files, and `apps/exam-dungeon/public/assets/img/`, 4 files; 110,189 bytes together) are SVG written as code by an AI model (Claude) through Kiro Crew on 2026-11-30. No external images, fonts or generators were used.
- **Audio.** The 7 Hollow sounds (`apps/the-hollow/public/assets/audio/*.wav`, 1,411,708 bytes) are synthesised by `tools/gen-audio.mjs` (`pnpm gen:audio`). The generator is deterministic and uses no samples or recordings. Exam Dungeon has no audio.
- **No fal.ai or ElevenLabs content is used, and no key for either was ever used.** `.kiro/specs/asset-pipeline/` is the original design for generating art and sound with those services. It is superseded for art and audio by hand-authored SVG and synthesis. Its licence research is why: FLUX.2 dev weights are non-commercial, and the ElevenLabs free tier is non-commercial and needs attribution. The spec was not edited.
- **Code and story text** were written by Kiro Crew AI agents under the owner's direction.
- **Pre-existing code:** none copied. Libraries are listed above. Tuesday JS, Ren'Py and Vangard Studio were read for ideas only (Vangard Studio is AGPL, so no code was taken).

## Built with Kiro

`.kiro/` holds the specs, steering files, hooks and skills used during development. `KIRO.md` logs each session.

## License

MIT. See [LICENSE](./LICENSE).
