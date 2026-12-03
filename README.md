# Grimoire Kit

Kiroween 2026, Skeleton Crew category.

Grimoire Kit is a skeleton for story games. A story is one JSON file. A small typed engine with no runtime dependencies plays it, and a React shell draws it. Three apps stand on the same public APIs: **The Hollow**, a horror story; **Exam Dungeon**, a study game; and **Grimoire Studio**, a no-code editor where a teacher or writer picks a template, edits it, checks it, plays it and exports it in the browser, as `story.json` or as one playable HTML file. The Studio can draft a story, make art and make sound with AI if you bring your own key. The key stays in memory only.

## Built with Kiro: what the repo shows

| Kiro feature | Where | What the repo can show | Status |
|---|---|---|---|
| Specs | `.kiro/specs/story-format/` (requirements, design, tasks) | It drove the engine (PR #1); every task is ticked and its properties became tests in `packages/engine/` | Used |
| Steering | `.kiro/steering/` (5 files) | `skeleton-boundary.md` is enforced by `tools/boundary.test.ts` | Used |
| Validator MCP server | `tools/mcp-validator.mjs`, `.kiro/settings/mcp.json` | 6 tests in `tools/mcp-validator.test.ts` talk to it over JSON-RPC | Server tested. Not shown connecting inside Kiro |
| Hooks | `.kiro/hooks/` (4 hooks: validate on save, engine tests on save, tests after a spec task, a `PreToolUse` guard that blocks genre words in the skeleton) | 10 tests in `tools/kiro-hook.test.ts` feed them sample events; each run logs to `docs/kiro-evidence/hooks.log` | Tested. Not shown firing inside Kiro |
| Custom agent | `.kiro/agents/story-writer.json` | The file only | Never run |
| Power | `.kiro/powers/grimoire-story-tools/` | The files only | Not installed |
| Kiro Crew (build process) | `KIRO.md`, [`docs/reviews/`](docs/reviews/README.md) | A session log, and the review and audit reports that led to fixes | Used for all merged PRs |

Details and the gaps are in `docs/KIRO-WRITEUP.md`.

## Live demo (no login)

- Landing page: [grimoire-kit.pages.dev](https://grimoire-kit.pages.dev/)
- Grimoire Studio: [grimoire-kit.pages.dev/studio](https://grimoire-kit.pages.dev/studio/) (desktop; add `?ai=fake` to see the AI flow with no key: [grimoire-kit.pages.dev/studio/?ai=fake](https://grimoire-kit.pages.dev/studio/?ai=fake))
- The Hollow: [grimoire-kit.pages.dev/the-hollow](https://grimoire-kit.pages.dev/the-hollow/) (has sound: open it with sound on)
- Exam Dungeon: [grimoire-kit.pages.dev/exam-dungeon](https://grimoire-kit.pages.dev/exam-dungeon/) (no audio)

[![Grimoire Studio editing the Mystery template](docs/screenshots/studio-templates-mystery.png)](https://grimoire-kit.pages.dev/studio/)
[![The Hollow, a choice](docs/screenshots/ux-after-hollow-choice-1280x800.jpg)](https://grimoire-kit.pages.dev/the-hollow/)
[![Exam Dungeon, a question room](docs/screenshots/ux-after-dungeon-choice-1280x800.jpg)](https://grimoire-kit.pages.dev/exam-dungeon/)

## What the skeleton is

```
                story.json   (the only thing an app must write)
                     |
                     v
  +--------------------------------------+
  | packages/engine   (no runtime deps)  |   validate, play, save, rollback
  |   1,606 lines of src                 |
  +--------------------------------------+
                     |  events
                     v
  +--------------------------------------+
  | packages/ui   (React)                |   dialogue, choices, audio,
  |   <GrimoirePlayer story theme />     |   history, saves, story map
  |   1,935 lines of src                 |
  +--------------------------------------+
        ^                ^                 ^                 ^
        |                |                 |                 |
  apps/the-hollow   apps/exam-dungeon   apps/studio        apps/<yours>
  118 lines of src  110 lines of src    (editor: uses      (pnpm create-app)
  (story + theme)   (compiler + story   validate(), the
                     + theme)            player and the
                                         public exports
                                         only)
```

Line counts are `.ts` and `.tsx` files under each `src/` folder, measured with `find <dir> -type f \( -name '*.ts' -o -name '*.tsx' \) | xargs cat | wc -l`. They leave out `packages/ui/src/theme.css` (1,089 lines), `apps/exam-dungeon/scripts/compile.mjs` and `apps/studio/src` (12,375 lines, the editor).

The engine is a state machine: you call `step()` or `choose(i)` and get events back (line, scene, choices, ending, variables changed). It knows nothing about genre. The UI turns events into screens. Apps configure both with data, CSS variables and one optional HUD slot. The Studio imports only `@grimoire/engine` and `@grimoire/ui` (by package name, never by file path into `packages/`), and no Studio PR changed the engine. The genre-word test `tools/boundary.test.ts` still covers the engine and UI sources.

## Grimoire Studio

A story editor that runs in the browser. Nothing is uploaded: projects live in your browser (IndexedDB) and export as one `story.json`.

**Make a game**
- **8 starting points.** Six starters: Blank (4 scenes), Mystery (13), Romance (10), Adventure (10), Sci-fi (11) and Study quiz (12). Their text is `[fill-in]` guidance. Two full games open as templates: The Hollow (27 scenes) and Exam Dungeon (46).
- **Scene editor.** Lines with speakers, choices with targets, conditions and effects in plain words, backdrop, music, sound effect and effects per scene. Renaming a scene rewrites every link.
- **Snippets.** Insert a dialogue exchange, a choice fork, a gated choice, a quiz question, a score-check ending or an explore-and-return hub after the current scene.
- **Cast presets.** Detective, Rival, Mentor, Companion, Antagonist and Ship AI, with names to fill in.
- **Quiz builder.** Paste questions as CSV (quoted cells and line breaks inside quotes work, errors are listed with row numbers) or type them in. It writes a quiz game with lives, retry rooms that show your explanation, a score and one ending per passing score.
- **Assets.** Upload backdrops, sprites and audio. Files are checked by their first bytes, and SVG is refused.
- **Variables, Map, Jump.** A variables table, a story map, and a Jump palette (Ctrl or Cmd + K) to any scene.
- **Validator, live.** The engine's `validate()` runs as you type: broken links, unreachable scenes, dead ends. A Studio-only check counts `[guidance]` text you have not replaced, and Export asks you to confirm if any is left.
- **Play from here.** The preview restarts at the scene you are editing, or play it full window. Undo and redo work for 30 steps.
- **Theme and status bars.** A Theme tab sets `meta.theme` (a preset, or your own colours and font) and `meta.hud` (up to 6 bars). The players use them. See "Story format" below.
- **Export** `story.json` (the same format the games use; `pnpm validate` takes it).
- **Export as playable HTML** (File menu). One `.html` file that plays offline from a double-click, with the story's assets inside it. It uses system fonts and the story's own theme. Its own CSP allows no network. Played to an ending from `file://` in Chrome, Firefox and WebKit (Playwright's build, not Safari).
- **Back up all projects** (File menu and Home). Projects live only in this browser, so this saves them all to one JSON file, and **Restore from backup** adds them back. A project with the same id as one here is kept as a second copy. The file holds no AI key. The Studio also asks the browser not to clear its storage (`navigator.storage.persist()`); the browser may say no, and the Studio shows the answer.

**Draft with AI (your own key)**
- **Draft a story** from a one-line idea (Gemini). The Studio checks the draft with `validate()` and sends the problems back to the model for a fix, up to 3 drafts in all. You see the result before it is used.
- **Improve this scene.** The rewrite is refused if it adds a validator error anywhere in the story.
- **Generate art:** backdrops and character sprites with Gemini (`gemini-nano-banana-2.1`) or fal (`fal-ai/flux/schnell`, with `fal-ai/birefnet/v2` to cut out sprites). The story model is `gemini-3.8-flash`. They are named in `apps/studio/src/lib/ai/models.ts`; check that file for the current names and prices.
- **Generate sound:** music or a sound effect, from the Assets tab. You pick the fal model; none is chosen for you. They are `fal-ai/elevenlabs/sound-effects/v2`, `fal-ai/stable-audio-3/medium/text-to-audio` and `fal-ai/elevenlabs/music`, with price and licence notes in `apps/studio/src/lib/ai/models.ts` (`FAL_AUDIO`). Files must be MP3 or OGG up to 3 MB.
- **Not tested against the provider.** No real Gemini or fal request has ever been made, for images, text or sound. The code is tested with a fake provider and mocks.
- Every request shows an estimated cost and waits for you to confirm.
- **Try it with no key:** open `/studio/?ai=fake`. It runs the same flow with placeholder images and sample text, and costs $0.
- **Labelled.** An AI-drafted story is marked in `meta.author`, and exported `meta.description` lists the AI-made assets with model, date and prompt.

**Key safety, in plain words**
- Your key goes into a separate Web Worker and stays in its memory. It is not saved: no localStorage, no IndexedDB, no export, no URL. Reload and you type it again.
- Only the worker talks to Google or fal. It refuses any other host and any key in a URL.
- Spend limits live inside the worker: 20 images, 10 story requests and 10 sound requests per session by default, one request at a time. You can lower the limits, not raise them. Page script cannot get around them.
- Errors are cleaned of anything that looks like a key before you see them.
- **Limit:** browser extensions and other scripts on the same page could still see what you type before it reaches the worker. Use a key with a spending limit and revoke it afterwards.
- **Other limits:** the estimates are estimates; the provider bills the truth. The Studio does not moderate generated content. It is built for desktop (it edits from 1024 px wide; the Home page works on a phone). The fake mode (`?ai=fake`) ships in production on purpose.

## The two games

| | The Hollow | Exam Dungeon |
|---|---|---|
| Content | Written by hand | 20 questions in `questions.json`, compiled by `apps/exam-dungeon/scripts/compile.mjs` |
| Size | 27 nodes, 7 endings, 706 words | 46 nodes, 4 endings, 1,189 words |
| Mechanic | Sanity variable, gated choices, loops, a secret ending | Torch variable, score, keys, retry rooms |
| Theme | Navy and amber, serif | Stone and orange, monospace |
| Art and sound | 9 SVG backdrops, 7 synthesised sounds | 4 SVG backdrops, no audio |
| Engine changes | None | None |

Both use only the public story format. Exam Dungeon shows that the format can carry a different kind of app: the compiler writes ordinary nodes, and `validate()` checks the result like any other story. Both games also open as Studio templates.

## Quickstart

Needs Node 22.18 or later and pnpm 11 or later (the `engines` field in `package.json`). Node 22.18 is the first release that runs the `.ts` engine source from the tools without a flag. CI and the author use Node 24 and pnpm 11; the apps also built on Node 26. Node 22.18 itself was not run.

```bash
pnpm install
pnpm check                      # typecheck, tests, validate, build all three apps
pnpm --filter the-hollow dev    # http://localhost:5173
pnpm --filter exam-dungeon dev
pnpm --filter studio dev        # the editor
```

Other commands:

```bash
pnpm test                       # engine, UI, Studio, app and tool tests (368 in all)
pnpm validate                   # validate every apps/*/story.json
pnpm validate apps/the-hollow/story.json   # validate given files
pnpm typecheck                  # tsc --noEmit in engine, ui and every app (Studio too)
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
- Optional `meta.theme` is an old free-text label, or an object with `preset` (`ink`, `midnight`, `ember`, `parchment` or `paper`), `bg`, `text` and `accent` (each `#rrggbb`, six digits) and `font` (`sans`, `serif`, `book` or `mono`). Text on the background must reach a 4.5:1 contrast ratio. A `theme` prop on the player wins over it.
- Optional `meta.hud` is a list of up to 6 status bars, `{ "label", "var", "max", "color"? }`. `var` is a declared number variable. The player draws them only when the app has no HUD of its own. Neither shipped game uses `meta.hud`.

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
| E012 | `meta.theme` has a bad colour, font, preset or field, or its text colour is too close to its background (under 4.5:1) |
| E013 | A `meta.hud` bar names a missing or non-number variable, has a bad `max`, label or colour, or there are more than 6 bars |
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
- The Studio's quiz builder has its own property test (`apps/studio/test/templates.test.ts`, fast-check): any generated question list must compile to a story that `validate()` accepts and that plays to an ending. While building it (PR #25) a quiz with 0 lives could retry forever; a retry with 0 lives can now only end the run. The brace escaping that fixes `{` can also double a text's length, so the length limits count the escaped text.

## Security

- **Headers** (Cloudflare Pages, from `_headers`, written by `tools/deploy-cloudflare.mjs` and checked in `tools/deploy-cloudflare.test.ts`): on every page `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and no wildcard CORS header (except for the Studio's own built files, which the sandboxed preview needs). Under `/studio/` also a Content-Security-Policy and `X-Frame-Options: DENY`.
- **Studio CSP:** `default-src 'self'; script-src 'self'` (no inline or remote script), `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'none'`, `worker-src 'self'`, and `connect-src` only to `generativelanguage.googleapis.com`, `fal.run` and `fal.media`. (Unchanged by the sound feature; it is the value in the code at `tools/deploy-cloudflare.mjs`, not re-read from the live site.) Read live with `curl -sI https://grimoire-kit.pages.dev/studio/`.
- **Sandboxed preview.** Your story plays inside an iframe with `sandbox="allow-scripts"` and no `allow-same-origin`. It has no network (`connect-src 'none'`), cannot read the Studio's storage and may only be framed by the Studio. Story text is rendered as text, never as HTML.
- **Upload and import checks.** Magic-byte checks (PNG, JPEG, WebP, MP3, OGG), size and pixel limits, SVG refused, decode check for images, import shape check plus the validator, asset URLs restricted, project size cap 8 MB.
- **BYOK.** See "Key safety" above. Review and audit reports for each Studio PR are in [`docs/reviews/`](docs/reviews/README.md).
- The games call no server. Saves use `localStorage`.

## Hosting

The site is on Cloudflare Pages: [grimoire-kit.pages.dev](https://grimoire-kit.pages.dev/) (landing page, `/the-hollow/`, `/exam-dungeon/`, `/studio/`). It moved from GitHub Pages because GitHub Pages cannot set response headers, so the Studio's CSP could only be a meta tag.

```bash
pnpm deploy:cloudflare --dry-run   # build everything into a staging folder, print it, do not deploy
pnpm deploy:cloudflare             # deploy with the wrangler login on your machine
```

The old GitHub Pages address (`evonera.github.io/grimoire-kit/`) now serves a small "moved" page that links to the new site (`pnpm deploy:pages` publishes only those pages). To take the site down, delete the `grimoire-kit` project in the Cloudflare dashboard (Workers & Pages) and delete the `gh-pages` branch.

## Repo layout

```
packages/engine/    story engine, JSON Schema, validator, tests
packages/ui/        React shell: GrimoirePlayer and its parts
apps/the-hollow/    App 1: horror story
apps/exam-dungeon/  App 2: question bank compiler and story
apps/studio/        App 3: the no-code editor (templates, quiz builder, BYOK AI)
tools/              validate, create-app, deploy-cloudflare, deploy-pages,
                    preflight, gen-audio, gen-assets, mcp-validator, and their tests
docs/               submission texts, Kiro write-up, plans, screenshots, reviews/
.kiro/              specs, steering, hooks, agent, power, skills
KIRO.md             log of how Kiro was used
```

## Third-party libraries

Versions are the installed ones (`pnpm-lock.yaml`); licences are from each package's `package.json`.

| Library | Licence | Where | Use |
|---|---|---|---|
| react, react-dom 19 | MIT | UI shell, all apps | Rendering |
| vite 6, @vitejs/plugin-react | MIT | Apps | Dev server and build |
| typescript, @types/* | Apache-2.0, MIT | Dev | Type checking |
| vitest 3, fast-check 4, ajv 8 | MIT | Dev | Tests, property tests, JSON Schema check |
| tailwindcss 4, @tailwindcss/vite | MIT | Studio (build) | Styles |
| radix-ui | MIT | Studio | Accessible dialogs, menus, toggles |
| shadcn (CLI, copied components) | MIT | Studio (dev) | Component source in `apps/studio/src/components/ui` |
| class-variance-authority | Apache-2.0 | Studio | Component variants |
| cn | MIT | Studio | Class-name helper |
| cmdk | MIT | Studio | The Jump palette |
| react-resizable-panels | MIT | Studio | Resizable panes |
| sonner | MIT | Studio | Toasts |
| lucide-react | ISC | Studio | Icons |
| tw-animate-css | MIT | Studio | Animations |
| @fontsource-variable/inter | OFL-1.1 | Studio | Font, served from our own site |
| jsdom | MIT | Studio (dev) | DOM for tests |

`packages/engine` has no runtime dependencies. The Studio calls Google (Gemini) and fal.ai APIs only when the user adds a key; they are services, not libraries.

## Design inspiration, no code copied

- [Tuesday JS](https://github.com/Kirilllive/tuesday-js) (MIT): the idea of a story as a JSON graph of nodes.
- [Vangard Studio](https://github.com/bluemoonfoundry/bmf-vangard-renpy-ide) (AGPL): no code reused. Its diagnostic categories and story-map idea shaped the validator codes and the story-map view.
- [Ren'Py](https://www.renpy.org): the feature checklist (say, menu, jump, variables, save slots, skip, rollback).

## Disclosure: what is AI-made

- **Art in the games.** The 13 scene backdrops (`apps/the-hollow/public/assets/img/`, 9 files, and `apps/exam-dungeon/public/assets/img/`, 4 files; 110,189 bytes together) are SVG written as code by an AI model (Claude) through Kiro Crew on 2026-11-30. The Studio's template covers (`apps/studio/public/covers/*.svg`, 7 files) are SVG written the same way. No external images, fonts or generators were used.
- **Audio.** The 7 Hollow sounds (`apps/the-hollow/public/assets/audio/*.wav`, 1,411,708 bytes) are synthesised by `tools/gen-audio.mjs` (`pnpm gen:audio`). The generator is deterministic and uses no samples or recordings. Exam Dungeon has no audio.
- **No AI image or audio service was used to make any asset in this repo.** (The SVG art was written as code by an AI model, as the first item says.) No fal.ai, ElevenLabs or Gemini content is in it, and no key was used to build it. No real request to any of these providers has ever been made.
- **`tools/gen-assets.mjs` exists but has never been run against fal.** It is a command-line tool that makes one image or one sound with your own `FAL_KEY` and writes the file plus an `ai-credits.json` entry. `--model` is required, and `--dry-run` prints the request and cost and sends nothing. Its tests use a fake `fetch`. No shipped game contains a file made with it.
- `.kiro/specs/asset-pipeline/` is the original design for generating art and sound with fal.ai and ElevenLabs. Hand-authored SVG and synthesis superseded it, because FLUX.2 dev weights are non-commercial and the ElevenLabs free tier is non-commercial and needs attribution. The spec was not edited, and `gen-assets.mjs` is a smaller tool than that spec describes.
- **AI features in the Studio** (story drafts, scene rewrites, generated backdrops and sprites) create content only for a user who enters their own key, in that user's browser, at that user's cost. Output is labelled in the exported story (see above). No demo game made with these features is in the repo yet (the Studio's fake mode, `?ai=fake`, makes placeholder output only). If one is added, it will be listed here with its model and date.
- **Code and story text** were written by Kiro Crew AI agents under the owner's direction.
- **Pre-existing code:** none copied. Libraries are listed above.

## Built with Kiro

See the evidence table at the top. `.kiro/` holds the specs, steering files, hooks, agent, power and skills. `KIRO.md` logs each session and `docs/KIRO-WRITEUP.md` explains it. All merged pull requests before this one were built by Kiro Crew workers, and every Studio PR went through an independent code review and an independent UX and security audit before merge. The reports are in [`docs/reviews/`](docs/reviews/README.md).

## License

MIT. See [LICENSE](./LICENSE).
