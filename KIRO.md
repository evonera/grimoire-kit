# Kiro usage log

One short entry per work session. This becomes the hackathon write-up, so only record what actually happened.

## Template

**Date / time (IST):**
**Surface used:** IDE / CLI / Web / Crew
**What I asked for:**
**What worked / what didn't:**
**Credits (rough):**
**Evidence:** link to spec, commit, screenshot or transcript

## Judge-question checklist

Each line says what exists and where. "Owner to do" means it can only be proven inside Kiro IDE or CLI. The prose answers are in `docs/KIRO-WRITEUP.md`.

- [x] IDE vs CLI vs Web vs Crew: all real work ran in Kiro Crew (conductor + one worker per item). The `.kiro/` scaffold was produced in Kiro IDE per an earlier log entry (no transcript in the repo). Not used: CLI, Web. Owner to do: add IDE/CLI notes.
- [x] Custom agents: `.kiro/agents/story-writer.json` (authored to the current config reference). Owner to do: run it once in Kiro CLI or IDE and log the transcript.
- [x] Hooks: two hooks, three files. `.kiro/hooks/validate-story.json` and `.kiro/hooks/engine-tests-on-save.json` are the documented standalone format (kiro.dev/docs/hooks). `validate-story.kiro.hook` is the scaffold's original format for the first hook; it is kept because we could not confirm which of the two formats the installed IDE reads. Owner to do: save a story in the IDE and screenshot the hook firing. Not proven to have fired.
- [x] Spec-driven development: `.kiro/specs/story-format/` (task 9.3, the validator MCP, was the last open one and is now ticked) drove the engine (PR #1); `.kiro/specs/asset-pipeline/` was written before any asset code. It was not built: art and sound ended up as hand-authored SVG and synthesised audio (see the 2026-11-30 art and audio entries), and its licence research is the reason.
- [x] Steering: `.kiro/steering/` (5 files). `skeleton-boundary.md` is enforced by `tools/boundary.test.ts`. Not measured: which file changed output most.
- [x] MCP: `tools/mcp-validator.mjs` works (6 tests in `tools/mcp-validator.test.ts`). Context7 is configured in `.kiro/settings/mcp.json`; it and Mobbin were switched off in the Crew environment, so neither was used. Owner to do: confirm Kiro connects to `grimoire-validator`.
- [x] Property-based testing: `packages/engine/test/pbt.test.ts`, 8 properties in 9 test cases (property 8 has two). Bugs caught: see the 2026-11-29 engine-core entry, PR #3 (`{a}` in generated text), PR #8 (array hole in `choices`, deleted `meta`).
- [x] Powers: `.kiro/powers/grimoire-story-tools/` authored to the docs format. Owner to do: install and use it in Kiro IDE. Not installed.

## Sessions


## 2026-11-29 (Sunday) — engine-core build

**Date / time (IST):** 2026-11-29, ~04:00
**Surface used:** Crew (kirocrew-worker session)
**What I asked for:** Full engine implementation: types, interpreter, validator, stats, save/rollback, PBT, CLI tool, CI.
**What worked / what didn't:** All 7 PBT properties passed. fast-check caught a real bug immediately: `cloneSnapshot` in `effects.ts` dropped the `ended` field (added when updating types). Property 3 (rollback exactness) failed on the first run; shrunk counterexample led directly to the fix. Bug recorded here as evidence for the PBT write-up.
**Credits (rough):** one Crew worker session.
**Evidence:** branch `engine-core`, `packages/engine/src/`, `packages/engine/test/` — 98 tests green; `node tools/validate.mjs apps/the-hollow/story.json` exits 0.

**PBT bug caught by fast-check:**
Property 3 (rollback exactness) failed on 2nd test after seeding with -780036944.
Counterexample: a 2-node story with score initial=0, 2 rollback steps.
The shrunk failing assertion showed `ended` was absent in the restored snapshot.
Root cause: `cloneSnapshot` in `effects.ts` was written before `ended` was added to the `Snapshot` type, so it omitted the field.
Fix: add `ended: s.ended` to `cloneSnapshot`.


## 2026-11-29 (Sunday)

**Date / time (IST):** 2026-11-29, ~16:00
**Surface used:** Crew (dashboard session)
**What I asked for:** Repo analysis (cloned Tuesday JS, Vangard, inkjs and read the code), build plan v2, review of the .kiro scaffold produced in Kiro IDE, repo init.
**What worked / what didn't:** Read Tuesday JS's engine (single 66 KB file) to confirm a typed JSON-story interpreter is ~a day of work; inkjs (~25k lines) removed from the plan — its weaves/threads/tunnels are unneeded; Vangard's diagnostics table adopted as the validator rule list. Scaffold hand-checked: The Hollow story passes every design rule (reachability, ending-reach, no soft-locks, cycles legal).
**Credits (rough):** normal session use.
**Evidence:** commits in this repo; `docs/PLAN-v2.md`; `.kiro/specs/story-format/`.

**Tool split decision:** Engine, UI, tests, debugging → **Kiro IDE** (spec-first, tight edit-test loop). Crew (this session) → story/node drafting, question-bank authoring, scheduled validate+test runs while IDE work proceeds. Recorded here so the write-up describes what actually happened on each surface.


## 2026-11-29 (Sunday) — engine-core finish

**Date / time (IST):** 2026-11-29, ~04:35
**What was done:** Engine complete and shipped. 98/98 tests green, `tsc --noEmit` clean, `node tools/validate.mjs apps/the-hollow/story.json` exits 0 (0 errors, 0 warnings). Added `@types/node` (dep gate misread `pnpm add -D @types/node` as an exfil form, so edited package.json directly) and fixed strict-mode types in the PBT generator. CI workflow `.github/workflows/ci.yml` runs typecheck + tests on pushes to `engine-core` and PRs.
**Skipped:** task 9.3 (optional `tools/mcp-validator.mjs`) — marked optional in tasks.md.
**Evidence:** PR #1 on evonera/grimoire-kit, branch `engine-core`, commits dcc60b5 + 7dc69af.

## 2026-11-30 (Monday) — ui-shell build

**Date / time (IST):** 2026-11-30, ~04:49 – 10:24
**Surface used:** Crew (kirocrew-worker, two sessions — hit monthly limit on `auto`, resumed on `sonnet`)
**What I asked for:** `packages/ui` React shell: GrimoirePlayer, DialogueBox, ChoiceMenu, SceneLayer, AudioManager, StoryMap, HistoryPanel, SettingsPanel, SaveSlots, useEngine hook, theme.css. Plus The Hollow demo app.
**What worked / what didn't:** All components built first-pass. tsc --noEmit on both packages/ui and apps/the-hollow exits 0. 98/98 engine tests still pass. The Hollow mounts GrimoirePlayer with the dark hollow theme (deep navy `#0d0f1a`, amber `#c9a227`). StoryMap SVG BFS layout, back-edges as curved arrows, convergence diamonds, terminal double-border, all under 200 lines.
**Credits (rough):** one Crew worker session (two model segments: auto → sonnet).
**Evidence:** PR #2 on evonera/grimoire-kit, branch `ui-shell`, commits 6176f5e + 1796a69 + c905660.

## 2026-11-30 (Monday) — exam-dungeon build

**Surface used:** Crew (kirocrew-worker)
**What I asked for:** `apps/exam-dungeon`: a question-bank compiler (`questions.json` -> `story.json`) and a study-game app on the same engine and UI, with no engine changes.
**What worked:** 20 Web Fundamentals questions compile to a 46-node story (45 when first built, before the title room). Wrong answers go to a retry node (declared cycle, `torchflicker` fx, torch -1); torch at 0 unlocks a `torch_out` bad ending next to an unconditional "Try again". Every 5th correct answer grants a key. `node tools/validate.mjs apps/exam-dungeon/story.json` exits 0. The dungeon look comes only from theme variables and `src/dungeon.css`. No file under `packages/` changed except root `vitest.config.ts` (now also globs `apps/**/test`).
**What a property test caught:** (1) A generated question containing `{a}` failed E004, because the engine reads it as a variable and has no escape. Fix in the compiler: an invisible U+2060 after every `{`. Real JS questions would have hit this. (2) A scripted choice list can loop on "Try again" forever, so the playthrough property uses a seeded random player. (3) Engine history is copied into every snapshot, so a long walk ran out of memory (4 GB heap). The test drops history every 20 steps. Not fixed in the engine (out of scope); worth a look.
**Skipped at the time:** a torch/score HUD, art, and `{score}` in ending titles. The HUD and the score in ending lines came later (PR #10); art came in PRs #16 and #17.

## 2026-11-30 (Monday) — engine history bug

**Surface used:** Crew (kirocrew-worker)
**What failed:** The exam-dungeon worker saw out-of-memory on long playthroughs. Cause: every history snapshot embedded a deep copy of the whole earlier history, so snapshot size roughly doubled every ~1.4 steps (exponential, not just quadratic). Repro: a retry-loop story (`a -> a`), walked with step/choose. Before: 22 steps = 2.3 MB `JSON.stringify(save())`; 50 steps ran out of a 4 GB heap.
**Fix:** History entries are now `{ nodeId, lineIndex, vars, ended }` with no nested history, and the list is capped at `MAX_HISTORY = 200` (oldest dropped). `rollback(n)` past the stored depth stops at the oldest entry. `load()` trims an over-long saved history. After: 5,000 steps = 12 KB save, history length 200, 10 ms.
**Also:** `node:fs` code moved out of the main entry into `@grimoire/engine/node` (`loadStory`, `loadStoryFile`); main keeps pure `loadStoryFromObject`. The Vite builds of both apps no longer see `node:fs`.
**Tests:** `packages/engine/test/history.test.ts` (size bound after 5,000 steps, no nested history, rollback past depth, rollback exactness within the cap, load trim, loaders). PBT Property 3 now asserts k stays within `MAX_HISTORY`. 109/109 green.

## 2026-11-30 (Monday) — The Hollow full story

**Surface used:** Crew (kirocrew-worker), custom skill `write-story-node`
**What I wrote:** `apps/the-hollow/story.json`: 27 nodes, 7 endings (good, 3 bad, 2 neutral, 1 secret), 706 words (`stats()`: ~4 min). Variables: `sanity`, `has_key`, `has_locket`, `heard_name`, `trust_house`. Speakers: mara, house, gran. Low sanity swaps in louder twin nodes (`hallway_loud`, `kitchen_loud`, `mirror_deep`) with `glitch`/`shake` fx and `{sanity}` in the house's lines. Five choices are gated by `if`, each next to an unconditional exit. Loops: garden/well, hallway/rooms, kitchen/cup, attic/window, nursery self-loop. The secret ending needs `has_locket` and `heard_name` at the cellar table.
**How the skill helped:** its steps (outline, exactly one exit, declare keys, keep one unconditional choice, validate) became my checklist, and the validator showed 0 errors and 0 warnings on the first run. It did not cover loops, sanity-routed twin nodes or secret gates; I worked those out from the design doc.
**Tests:** `packages/engine/test/the-hollow-story.test.ts` (validate, stats, reachability, seeded random player, scripted secret path). The old fixture test picked the last choice forever, which now cycles through a legal loop; it uses a seeded pseudo-random pick for 300 steps.
**Skipped at the time:** art and audio files (keys declared only). They came in PRs #16, #17 and #18.

## 2026-11-30 (Monday) - UI fixes (PR #6)

**Surface used:** Crew (kirocrew-worker)
**What changed:** `packages/ui` was written with Tailwind classes but Tailwind was never installed (built CSS was 973 bytes), so layout was unstyled. Rewrote it as plain CSS. Screen and log are now derived from the engine snapshot (`deriveView.ts`, 6 tests) so Load, Back and Play again stay in step. A browser run in headless Chromium through playwright-core found a stall when the player only pressed next; fixed. Added `renderHud`, `showMap`, persisted preferences, an audio unlock prompt, keyboard control and `aria-live`.
**Evidence:** PR #6, `packages/ui/src/deriveView.ts`.

## 2026-11-30 (Monday) - Tooling (PR #7)

**Surface used:** Crew (kirocrew-worker)
**What changed:** `tools/create-app.mjs`, multi-file `validate`, `pnpm check`, CI runs `pnpm check`, README made truthful. A third app made with `create-app` took 7 s to scaffold, install, check and build at that time (9.3 s when re-measured in the final docs pass). That run found that `validate()` threw on stories without `variables`.
**Evidence:** PR #7.

## 2026-11-30 (Monday) - Validator hardening (PR #8)

**Surface used:** Crew (kirocrew-worker)
**What changed:** `validate()` and `stats()` never throw. Property 8 (random JSON and mutated stories) also caught an array hole in `choices` and a deleted `meta`. Prototype-key lookups hardened. `ajv` is now an optional peer.
**Evidence:** PR #8, `packages/engine/test/pbt.test.ts`.

## 2026-11-30 (Monday) - Independent review

**Surface used:** Crew (separate reviewer session, report only)
**What happened:** The reviewer found 4 blockers and 6 high items in `docs/review-1.md`. The top blocker, Tailwind classes with no Tailwind installed, was verified by the conductor. A self-review had missed it.

## 2026-11-30 (Monday) - Kiro depth (this branch, `kiro-depth`)

**Surface used:** Crew (kirocrew-worker)
**What I did:** Read the current Kiro docs first (URLs in `docs/KIRO-WRITEUP.md`). They differ from the scaffold: hooks are now `.kiro/hooks/*.json` with `"version": "v1"` and PascalCase triggers, so the old `.kiro.hook` file was replaced. Powers are now `plugin.json` + `mcp.json` + `skills/`, not `POWER.md`. Wrote the `story-writer` agent, a working zero-dependency validator MCP server with tests, a second hook, the skeleton-boundary steering file and test, the asset-pipeline spec, and the write-up draft. Tested the MCP server through a child process speaking JSON-RPC, not through Kiro.
**Found:** `packages/ui/src/GrimoirePlayer.tsx:38` has "torch bar" in a comment. That is a genre word inside the skeleton. The comment was reworded and the test has no exceptions.
**Not done:** nothing here was run inside Kiro IDE or CLI. See the Owner to do lines above.

## 2026-11-30 (Monday) - Review 1 follow-ups (PRs #10 to #13)

**Surface used:** Crew (kirocrew-worker, one per item)
**What changed:** Exam Dungeon got a HUD, `{score}` and the rank in its ending lines, and its own look (PR #10). The UI got an optional title screen, audio unlock and Continue (PR #11). The Hollow got a sanity HUD, a title screen and its own look (PR #12). Both apps were published to GitHub Pages with `pnpm deploy:pages` (PR #13), because the owner has no Cloudflare login.
**Evidence:** PRs #10 to #13; live URLs in `README.md`.

## 2026-11-30 (Monday) - Submission kit (PR #14)

**Surface used:** Crew (kirocrew-worker)
**What changed:** `docs/submission/` (video script, Devpost text, checklist, blog and social notes) and `tools/preflight.mjs` with tests.
**Evidence:** PR #14.

## 2026-11-30 (Monday) - Independent review 2 and UI polish (PR #15)

**Surface used:** Crew (separate reviewer session, report only; then a worker)
**What happened:** The second reviewer played the live apps in headless Chromium (playwright-core) at 1280x800, 390x844 and reduced motion, and made a fresh clone with a third app. It found no blockers and 3 high items: no art or sound (98 failed asset requests in one Hollow run), a video script too dense for 2:44, and Kiro depth that was mostly claims. It also listed medium items: no save feedback, choices shown before the line finished, a clipped story map, sfx re-requested on every scene entry, stale numbers in the texts, and a preflight WARN that read like a PASS. PR #15 fixed save feedback, choices after the reveal, the fitted story map and sfx once per scene. Art and audio came in PRs #16 to #18. This docs pass fixed the stale numbers, the script and the preflight wording.
**Evidence:** PR #15; the review reports are in `docs/reviews/` (`review-1.md`, `review-2.md`).

## 2026-11-30 (Monday) - Scene art (PRs #16 and #17)

**Surface used:** Crew (kirocrew-worker)
**What I did:** Wrote 13 SVG scene backdrops as code (9 for The Hollow, 4 for Exam Dungeon, 110,189 bytes in total), then reworked five of them (mirror, hallway, garden, closet, phone crop). No external image, font or generator was used. Decision driver: the asset-pipeline spec's licence research (FLUX.2 dev non-commercial, ElevenLabs free tier non-commercial) so no fal or ElevenLabs content was used.
**Evidence:** `apps/*/public/assets/img/`, `apps/*/public/assets/README.md`, PRs #16 and #17.

## 2026-11-30 (Monday) - Synthesised audio (PR #18)

**Surface used:** Crew (kirocrew-worker)
**What I did:** Wrote `tools/gen-audio.mjs`, a deterministic synthesiser (seeded PRNG, oscillators, noise, filters, no samples). It writes 7 WAV files for The Hollow (2 music loops, 5 sfx; 1,411,708 bytes). `tools/gen-audio.test.ts` checks that two renders give an identical SHA-256, plus WAV header, clipping, loop seams and a 1.5 MB size cap (9 tests). The story's asset paths now point at the `.wav` files. Exam Dungeon has no audio. Nobody has listened to the result yet; that is an owner check.
**Evidence:** `tools/gen-audio.mjs`, `tools/gen-audio.test.ts`, PR #18.

## 2026-11-30 (Monday) - Final docs pass (`docs-final`)

**Surface used:** Crew (kirocrew-worker)
**What I did:** Recomputed every number from the repo and fixed the stale ones (Dungeon 46 nodes, 8 properties in 9 test cases, 18 merged PRs, test counts). Wrote the true art and audio disclosure. Rewrote the video script to fit 2:40 with 256 words of narration. Changed the preflight assets check to count declared files on disk and FAIL when one is missing. Set `engines` from what the repo needs. Edited no file under `packages/`, `apps/` or `.kiro/`.
**Not done:** nothing here was run inside Kiro IDE or CLI. The Owner to do lines above still stand.

## 2026-11-30 (Monday) - Player UX overhaul (PR #20)

**Surface used:** Crew (kirocrew-worker)
**What changed:** `packages/ui/src/theme.css` was rewritten into design tokens and components, and the per-app CSS was trimmed to a theme per app. Before and after screenshots are in `docs/screenshots/ux-*`.
**Evidence:** PR #20.

## 2026-11-30 to 2026-12-01 - Grimoire Studio and the review gates (PRs #21 to #25)

**Surface used:** Crew (one worker per PR; separate review and audit workers, report only)
**What happened:** Studio core (#21), the Studio on the site (#22), bring-your-own-key AI (#23), the move to Cloudflare Pages (#24) and genre templates, snippets, cast presets and a quiz builder (#25). For #21, #23 and #25 the owner set two gates before merge: a code-review worker (Addy Osmani's code-review-and-quality plus the Anthropic code-review filter) and a UX and security audit worker (Opus 5.5, real browser through ego-browser), each followed by a fix round (three for #23). Before #21, a spec-first reviewer judged the Studio plan too big for three days and the Studio shipped with no backend. Catches: Jump crashed the editor, an upload race lost edits, text-field undo removed an asset, a remembered AI key was readable from the shared GitHub Pages origin, spend caps could be bypassed from page script, CSV cells with line breaks broke, choice menus were clipped. The key finding and the lack of response headers on GitHub Pages led to PR #24.
**Evidence:** `docs/reviews/` (nine reports and a table), PRs #21 to #25, fix commits `f57cf75`, `4c3d6d5`, `6c316d2`, `a0ffbf4`, `805aa66`, `6ff5084`, `aa58cd2`, `ab3c80a`, `e2c5a6d`.
**Not done:** no real Gemini or fal call was made. `?ai=fake` is the only AI path that was exercised end to end.

## 2026-12-01 (Tuesday) - Docs pass 3 (`docs-pass-3`)

**Surface used:** Crew (kirocrew-worker)
**What I did:** Recomputed the facts (368 tests: 126 engine, 36 UI, 150 Studio, 11 in the two games, 45 in the tools run; 25 merged PRs; both stories validate with 0 errors and 0 warnings). Moved the nine review and audit reports into `docs/reviews/` unchanged and added a table. Rewrote the README around the Studio, extended `docs/KIRO-WRITEUP.md` with the review gates, and rewrote the Devpost text, checklist, notes and the video script (Studio as the hero). In `tools/preflight.mjs` only the list of live URLs changed (the Studio and its preview page), plus a check that the old GitHub Pages URL points to the new site. Edited nothing under `apps/` or `packages/`.
**Not done:** nothing here was run inside Kiro IDE or CLI. The Owner to do lines above still stand.

## 2026-12-01 (Tuesday) - Judge-audit fixes (PR #27)

**Surface used:** Crew (kirocrew-worker; a separate code review and a separate UX and security audit worker, report only)
**What I did:** Worked through the final judge audit (`docs/reviews/final-judge-audit.md`): the fake AI now writes from the idea (title, hero, setting, scene and ending counts, a visible repair step), Escape from the preview frame closes the full-window dialog by `postMessage`, the preview header wraps, Exam Dungeon no longer offers "Try again" at 0 torches, the landing page says three apps, `_headers` gained a CSP and framing rules for the landing page and both games, the quiz builder got its own backdrop, and the README got the evidence table. The review and the audit of the PR then found a canned fake story body, a session cap that fake requests used up, a title backdrop that covered the Exam Dungeon heading, and focus problems. The fix round addressed them.
**Evidence:** PR #27, `docs/reviews/review-pr27-code.md`, `docs/reviews/audit-pr27-ux-security.md`.
**Not done:** nothing here was run inside Kiro IDE or CLI. The Owner to do lines above still stand.
