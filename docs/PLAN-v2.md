> This is the original plan, kept as history. The README and `docs/submission/` are current.

# Grimoire Kit — Build Plan v2 (Kiroween 2026, Skeleton Crew)

*November 29, 2026. Supersedes PLAN.md (kept for reference). Submission closes Dec 4, 2:00 PM PT = **Dec 5, 3:30 AM IST**. Internal deadline: **complete draft submission by Dec 3, ~11 PM IST**. Dec 4 is buffer only.*

*This version is grounded in actual code analysis of Tuesday JS, Vangard Studio and inkjs (cloned and read, not guessed). All timestamps below are IST.*

## 1. Verdicts from the repo analysis (what I read in the code)

### Tuesday JS (`Kirilllive/tuesday-js`) — 66 KB single file, zero dependencies

The whole engine is `tuesday.js` (~2000 lines, untyped, DOM-driven). The story is **one JSON document**: `parameters` (UI config, key bindings, variables, sounds) plus named blocks (`scene_1_station`...), each holding an array of dialog entries with `text`/`text_add`, `choice[]` (with `go_to`, `variables` (`set`/`add`), `show_if`, per-choice sound/position), `timer`, `background_music`, `background_color`. Save = `save_stag` storing story/scene/dialog/variables in localStorage. Choices build inline `onclick` strings (we will not do that — React state instead).

**What this proves:** a complete VN engine is a few hundred lines once the data model is right. Our typed interpreter is very achievable in one day.

**What we adopt (as design, not code, MIT or not):** the single-JSON story document; block → dialogs → choices; `go_to` jumps; variable set/add on choices; `show_if` conditions; preview-from-any-scene; percentage-based panel layout.

### Vangard Studio (`bluemoonfoundry/bmf-vangard-renpy-ide`, AGPL — no code reuse)

- Its diagnostics table is our `validate()` spec verbatim: invalid-jump, missing-asset, undefined-variable, unused-variable, unreachable-label, dead-end-label (must be declared intentional), define-mutated.
- `src/lib/playerTreeBuilder.ts` builds a read-only story tree with narrative / convergence / cycle / terminal nodes, plus a layered graph layout with tests. This is exactly our read-only story map, proven feasible in a few hundred lines.
- "Warp to label with variable overrides" → `engine.start({ nodeId, vars })`. Cheap in a headless engine, great for demos and testing.

**What we adopt:** the diagnostics list (as `validate()` + PBT properties), the story-map tree with cycle/convergence detection, warp-to-node.

### inkjs (`y-lohse/inkjs`) — ~25,000 lines of TypeScript

Compiler + runtime for weaves, threads, tunnels, lists. Magnificent, and ~24,900 lines more than a 5-minute horror story needs. The other agent's critique is right: **remove ink.**

- No tag-mapping spec to write (v1's biggest undefined risk — gone).
- No "wrapper around an existing narrative language" for judges to discount.
- PBT becomes trivial: fast-check generates story-graph JSON directly.
- **"Our engine package has zero runtime dependencies"** is a clean Skeleton Crew pitch line.

## 2. Final architecture

```
grimoire-kit/                     # one repo, one license (MIT), /.kiro at root
  packages/
    engine/        # PURE TypeScript. Zero runtime deps. Interpreter + validate() + stats + save model.
                   # The skeleton's heart. Tested with vitest + fast-check.
    ui/            # React 19 + Tailwind 4 shell: dialogue box, choices, history, text speed,
                   # skip, rollback, audio wrapper (~50 lines, browser Audio element), theme tokens,
                   # read-only SVG story map (layered layout), debug warp panel.
  apps/
    the-hollow/      # App 1: horror VN, 5-minute story, glitch theme
    exam-dungeon/    # App 2: question bank -> story JSON -> dungeon-crawl study game
  tools/
    validate.mjs     # node tools/validate.mjs apps/the-hollow/story.json
    gen-assets.mjs   # build-time AI asset pipeline (fal + ElevenLabs), writes manifest.json
  .kiro/             # specs/, steering/, hooks/ — committed, never gitignored
```

**Stack:** plain **Vite SPA + React 19 on Cloudflare Workers** (static assets). No SSR needed — the product is a client-side state machine. This kills the TanStack-Start-on-Workers deploy risk the other agent flagged. The engine is framework-agnostic pure TS, which is itself a skeleton selling point. **Convex: cut.** localStorage saves satisfy the engine contract; a Convex save adapter is a stretch goal only if Dec 3 is clean (it also respects the free-plan constraint).

**Dependency manifest:**

| Dependency | Status | Why |
|---|---|---|
| fast-check | dev only | PBT with shrinking; nothing worth hand-rolling |
| vitest | dev only | unit tests for engine + tools |
| React, Tailwind | apps only | the shell |
| fal / ElevenLabs APIs | build-time only, your machine | assets committed, zero runtime AI spend |

## 3. The story JSON schema (first `.kiro` spec — write it tonight)

Draft to be finalized in `.kiro/specs/story-format/`:

```jsonc
{
  "meta": { "title": "…", "author": "…", "start": "node_id", "theme": "hollow" },
  "variables": { "sanity": { "type": "number", "initial": 10, "min": 0, "max": 10 } },
  "assets": { "images": {...}, "sfx": {...} },          // keys resolve via manifest
  "nodes": {
    "hallway_1": {
      "line": [ { "speaker": "mara", "text": "…" } ],
      "scene": { "image": "bg_hallway", "sfx": "wind", "music": "ambient_low" },
      "choices": [
        { "text": "Open the door", "go": "door_open", "set": { "sanity": "-1" } },
        { "text": "Hide", "go": "closet", "if": { "sanity": ">= 3" } }
      ],
      "next": "hallway_2"                              // linear advance, no choice needed
    },
    "ending_door": { "line": [...], "ending": true }    // declared endings
  }
}
```

Rules the spec fixes now (each becomes a validator rule AND a PBT property):

1. Every `go`/`next` target must exist (Vangard `invalid-jump`).
2. A node with no outgoing edge must declare `"ending": true` (dead-end must be intentional).
3. Every node must be reachable from `meta.start` (Vangard `unreachable-label`).
4. Every variable used in `if`/`set`/text interpolation must be declared (undefined/implicit variable).
5. Every asset reference must resolve to the manifest (missing image/audio).
6. Declared variable types/min/max are enforced on every `set`.
7. `set` on a variable declared constant → error (define-mutated).
8. Unused variables and speakers → info (unused-variable/character).
9. Stats computed for free: word count, node count, endings, branch factor, estimated play time.

The **story map** renders `nodes` as an SVG DAG with layered layout, marks cycles and convergence (Vangard's node types), badges each choice with its `if` condition (Tuesday's choice view), and lets you click a node to warp: `engine.start({ nodeId, vars })` — the debug panel doubles as the editor's read-only replacement.

## 4. Engine contract (the boundary judges read)

```
engine.create(story, adapters?) → instance
  instance.step()                // advance one line/choice; emits events
  instance.choose(index)          // apply set/if, follow go
  instance.save() / load(slot)   // serializable state: {node, line, vars, history}
  instance.rollback(n)           // state is immutable snapshots; undo is trivial
  instance.start({nodeId, vars}) // warp — testing and demos
engine.validate(story) → diagnostics[]   // rules 1–9 above
engine.stats(story) → {words, nodes, endings, branchFactor, estMinutes}
```

Events out: `line`, `scene`, `choices`, `ending`, `stats`. Adapters in: `save` (localStorage default, Convex optional), `audio` (HTMLAudio wrapper with fade/loop/mute), `textSpeed`. Apps customize via theme tokens and asset packs, not engine changes.

## 5. Schedule (IST, internal deadline Dec 3 ~23:00)

**Today, Nov 29 (Sun):**
- Submit the **Kiro credit request form** (closes Dec 1 12:00 PT; ~48 business hours review — today is Sunday, the clock barely runs until Monday).
- Scaffold repo, MIT license, `/.kiro` specs (story-format first) + steering.
- `engine/` skeleton: types, interpreter for the happy path, `validate()` rules 1–3.

**Nov 30 (Mon):**
- Engine complete: conditions, set/add, save/load, rollback, stats. Unit tests.
- UI shell minimal: renders lines, choices, scene background. Ugly but playable.
- **Deploy both apps as hello-worlds to Cloudflare** (the empty story). First deploy is today, not Dec 3. Redeploy on every milestone after.

**Dec 1 (Tue):**
- UI polish: text speed, skip, history, audio wrapper, theme tokens, story map + warp.
- `gen-assets.mjs`: fal FLUX 2 Flash (~$0.005/image — re-verify current price at checkout, v1's pricing note was garbled) + ElevenLabs SFX. Timebox character consistency to **2 hours**, fallback = silhouettes + backgrounds only + openly licensed assets (declared). Budget ~60 images + 20 SFX ≈ $1.50.
- The Hollow story written (5-minute target, ~40–60 nodes), assets generated, committed.

**Dec 2 (Wed):**
- Exam Dungeon: question bank (build one real bank, ~40 questions on a topic you know) → compiler to story JSON → dungeon theme (rooms, torch-light-as-lives, door-unlocks).
- PBT suite green: graph generator → validate() clean; random playthroughs → save/load round-trip identical, rollback restores exactly, no crash on any generated story; warp-to-any-node never throws.
- Kiro-usage gaps closed (see §6).

**Dec 3 (Thu):**
- Freeze features at breakfast.
- Bugs, README (with "build a third app in 10 minutes" walkthrough), disclosure section.
- **Video, 2:40 target** (not 3:00): 15s hook → 35s problem+audience → 40s skeleton (zero-dep engine, validate, story map) → 40s The Hollow → 30s Exam Dungeon → 25s third-app timelapse (pre-recorded, sped-up, scripted — never live) → 15s close. Name the audience on screen: *teachers building study dungeons* (and indie writers as secondary).
- Upload YouTube, fill Devpost, **save as draft, submit before 23:00 IST**.

**Dec 4 (Fri):**
- Buffer. Re-watch the video, verify both URLs on a clean browser, verify `/.kiro` not gitignored, license visible in About. Submit (final) with hours to spare. Sleep at a normal hour; the actual deadline is 3:30 AM Dec 5 IST and nobody should be awake for it.

## 6. Kiro scoring coverage (every judge question needs an artifact)

| Judge asks | Our artifact |
|---|---|
| IDE/CLI/Web/Crew | We use the IDE and Crew; note honestly what we did where. Keep a session log — claim only what the transcript shows. |
| Custom agents | One story-writing custom agent with a system prompt encoding our ink-style→JSON conventions; use it to draft The Hollow's node text. |
| Hooks | One hook: `validate` + targeted tests on story.json save (kept LIGHT — credits are limited). |
| Spec-driven | `.kiro/specs/story-format` written before the engine; the engine is the spec implemented. This is the centerpiece. |
| Steering | `.kiro/steering/engine-conventions.md` (pure TS, no Date.now in engine, immutable state, naming). |
| MCP | Small real use: a story-validator as a tiny MCP server (or GitHub MCP for repo automation). One paragraph in the write-up. |
| PBT | The fast-check suite from Dec 2, with a concrete "bug it caught" story (there will be one — record it). |
| Powers | Try one power (e.g. a testing or docs power) and write what changed. |

Also today: the blog bonus post (dev.to, "part of Kiroween 2026" mentioned) and the `#KiroweenHackathon26` social post — 30 minutes total, two prize pools entered.

## 7. Cut list (pre-authorized — no asking, just cut)

In order, when a day slips: (1) audio wrapper beyond play/mute, (2) story-map prettiness, (3) rollback UI (engine API stays), (4) Exam Dungeon from 40 → 20 questions, (5) The Hollow from 60 → 30 nodes, (6) Convex adapter, (7) third-app timelapse (replace with a README gif). Never cut: `/.kiro`, two working deployed apps, validate(), PBT, the video.

## 8. What stays from v1

Build-time AI assets (no runtime spend, no exposed keys). Exam Dungeon pitch. The third-app demo. The disclosure/checklist discipline. The "skeleton first, apps prove it" story. Everything else was scope, and scope was the enemy.
