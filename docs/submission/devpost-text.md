# Devpost text: Grimoire Kit

Ready to paste. Checked against `origin/main` at `9481d26` (PRs #1 to #36 and #38, without the open #28 and #30), on 2026-12-02. Field names are inferred from the rules and from typical Devpost forms, so match them to the real form when you open it. I could not fetch the Devpost pages (HTTP 403).

Numbers below were recomputed on 2026-12-02: `stats()` on each story, `pnpm test` output, the files under `apps/*/public/assets/`, `gh pr list`, a `curl -sI` of the live site. Re-read them on the day you submit (`pnpm check`, `pnpm validate`, `pnpm preflight`).

## Owner to do (everything that is not yet done or not mine to say)

Fill or remove each of these before you submit. Every one is also marked in place below.

1. **Video URL.** Record, upload as Public, paste the YouTube link into the form. See `docs/submission/video-script.md`.
2. **A real AI demo (optional).** No real Gemini or fal call has ever been made while building this repo: not for text, images or sound, and not through `tools/gen-assets.mjs`. The video can use `?ai=fake` (placeholder output, no key) if it says so. If you want a real draft, art or sound, run it once with your own key and decide what to show. The sound path and `gen-assets.mjs` are not tested against the provider. If you add a game made that way, add it to the disclosure below.
3. **Listen to The Hollow with sound on.** The 7 sounds are synthesised and nobody has listened to them yet.
4. **Kiro IDE and CLI to-dos from `docs/KIRO-WRITEUP.md`** (5 open tasks: IDE/CLI notes, run the custom agent, see a hook fire, confirm MCP connects, install the power). Do them, then update the Kiro section here and in the write-up, or keep the "not run" wording.
5. **Redeploy.** PRs #31 to #36 are merged on `main` but were not deployed by this PR. After this PR merges, run `pnpm deploy:cloudflare` so the live site matches `main`. Until then the live Studio does not have backup, HTML export, the Theme tab or AI sound, and the live site has no favicon or social card. Then paste the landing URL into a social-card preview tool and look at the card.
6. **Team members and roles.** Not stated anywhere in the repo.
7. **Owner-only facts for the extra prizes:** Kiroween 2025 registration (Ghost of Kiroween Past), startup, student status. See `checklist.md`.
8. **Blog URL and social post URL**, if you enter those bonuses.
9. **Final look at the four live URLs** on submission day.
10. **Crew screen capture** for the Kiro section of the video (no copy in the repo).

---

## Project name

Grimoire Kit

## Tagline (under 60 characters)

`A story-game skeleton with a no-code Studio on top` (50 characters)

## Category

Skeleton Crew

## Elevator pitch (if the form asks for a short description)

Grimoire Kit is a skeleton for story games. A story is one JSON file. A small typed engine with no runtime dependencies plays it, and a React shell draws it. Three apps stand on it with no engine changes: a horror story, a study game, and Grimoire Studio, a no-code editor in the browser with story templates, a quiz builder and optional AI that uses your own key.

## What it does

Grimoire Kit lets someone make a story game, or a study game, by writing or clicking data instead of building an engine.

- A story is one JSON file: scenes with lines, and exactly one exit each (choices, a next scene, or an ending). Variables, conditions and effects are structured data, not code.
- `packages/engine` plays the story. You call `step()` or `choose(i)` and get events back. It supports variables with limits, gated choices, save slots, rollback (the last 200 steps) and warping to any scene. It has no runtime dependencies.
- A validator checks a story before anyone plays it: 14 error codes (E000 to E013) and 3 warnings (W001 to W003). Broken links, unreachable scenes, scenes that can never reach an ending, choices that could soft-lock the player, undeclared variables, and more.
- `packages/ui` is a React shell: dialogue box, choices, history, settings, save slots, an SVG story map, audio with a mute switch, a title screen and one HUD slot an app can fill.
- An app is a thin folder. `pnpm create-app my-game` writes one in under a second.

**Grimoire Studio** (`apps/studio`, live at `/studio/`) is the third app, built only on the public engine and UI exports. It runs in the browser; projects stay in the browser and export as one `story.json` or one playable HTML file.

- 6 starters (Blank, Mystery, Romance, Adventure, Sci-fi, Study quiz) with `[fill-in]` guidance, plus The Hollow and Exam Dungeon as templates.
- A scene editor with lines, speakers, choices, conditions and effects in plain words; a cast, assets, variables and a story map; a Jump palette (Ctrl or Cmd + K); undo and redo.
- Snippets (dialogue exchange, choice fork, gated choice, quiz question, score-check ending, explore-and-return hub) and 6 cast presets.
- A quiz builder: paste questions as CSV or type them; it writes a quiz game with lives, retry rooms, a score and one ending per passing score.
- A live validator, a Studio-only check for `[guidance]` you have not replaced, a live preview with Play from here, and Export.
- A Theme tab for `meta.theme` (a preset, or your own colours and font, checked for contrast) and `meta.hud` (up to 6 status bars). Both are in the story file, so the player uses them.
- **Export as playable HTML.** One file that plays offline from a double-click. Played to an ending from `file://` in Chrome, Firefox and WebKit (Playwright's build, not Safari itself).
- **Back up all projects** to one JSON file and **Restore** it, because projects live only in the browser. The Studio also asks the browser to keep its storage.
- **Draft with AI, bring your own key.** A story draft from one line (Gemini), checked by the validator and repaired up to 3 drafts; Improve this scene; generated backdrops and sprites (Gemini or fal); and generated music or sound effects (fal, you pick one of three models). Every request shows an estimated cost first. The key lives only in a Web Worker's memory and is never saved. Spend caps (20 images, 10 story requests and 10 sound requests per session by default) live inside the worker and can only be lowered. `?ai=fake` shows the whole flow with placeholder output and no key.

Two games prove the skeleton:

| | The Hollow | Exam Dungeon |
|---|---|---|
| What it is | A five-minute horror story, written by hand | A study game compiled from a question list |
| Size | 27 nodes, 7 endings, 706 words | 46 nodes, 4 endings, 20 questions, 1,189 words |
| Mechanic | A sanity variable (shown as a candle) gates choices and swaps in louder scenes with glitch effects. One secret ending. | A wrong answer costs a torch and repeats the room. Every fifth right answer gives a key. The ending shows a rank. |
| Art and sound | 9 SVG backdrops, 7 synthesised sounds | 4 SVG backdrops, no audio |
| Engine changes | None | None |

The target user is a teacher or an indie writer who wants a story or a study game and does not want to write an engine.

## How we built it

- **Engine.** TypeScript, pure functions and an immutable state, written from a spec (`.kiro/specs/story-format/`). The JSON Schema and the validator describe the same format.
- **Tests.** 492 tests in total: `pnpm test` runs 425 in the root run (141 engine, 44 UI, 227 Studio, 4 The Hollow, 9 Exam Dungeon) and 67 in the tools run. They include 8 properties in 9 test cases in `packages/engine/test/pbt.test.ts` (fast-check) and a second property test for the Studio's quiz compiler.
- **Browser and audio checks (2026-12-02, local copy served with the real `_headers`).** Chrome, Firefox 159 and WebKit 27.2 (Playwright's build, not Safari). Landing, Studio, The Hollow and Exam Dungeon showed no CSP errors; both games were played to an ending by mouse and by keyboard; backup, restore, Theme, HUD, the sound dialog (fake mode) and HTML export were exercised. axe-core found 0 serious or critical issues after one fix (6 Studio template cards); it still lists moderate `region` and `landmark-one-main` notes. The 7 Hollow sounds peak between -22 and -9 dB with no clipping; the kettle is the loudest by RMS (-19.6 dB). Not checked: screen readers, real touch devices, listening by ear, the live site, real provider keys.
- **UI.** React 19 with plain CSS and CSS variables for themes. The shell derives its screen from the engine snapshot, so Load, Back and Play again cannot drift.
- **Studio.** React 19, Vite 6, Tailwind 4 and shadcn-style components over Radix. Projects in IndexedDB. The AI client runs in a dedicated Web Worker. The editor's main script is 581 kB (178 kB gzipped) plus a 228 kB shared chunk (71 kB gzipped); The Hollow and Exam Dungeon are about 87 kB gzipped each (`pnpm build:apps` output, 2026-12-02).
- **Art and audio.** The 13 game backdrops are SVG written as code. The 7 Hollow sounds are generated by `tools/gen-audio.mjs`, a deterministic synthesiser. `tools/gen-assets.mjs` can make one image or sound with your own fal key; it has never been run against fal. See Disclosure.
- **Hosting.** Cloudflare Pages at https://grimoire-kit.pages.dev, deployed by `pnpm deploy:cloudflare`, with a `_headers` file. The Studio's CSP allows scripts from the site only and network calls only to Google's Gemini API and fal.ai. The story preview runs in a sandboxed iframe with no network.
- **Process.** All code was built in Kiro Crew: one conductor session and one worker session per work item, 35 merged pull requests (#1 to #36 and #38, except #28 and #30, which are open) before this docs PR. On every Studio PR, an independent code-review worker and a UX and security audit worker (with a real browser) ran before merge, each followed by a fix round. Their reports are committed in `docs/reviews/`. CI was waived by the owner (GitHub Actions was unreliable), so every merge was gated on `pnpm check` run locally.

Timeline from `git log`: first commit 2026-11-29 03:37 IST, engine merged 04:44 the same day, UI shell merged 2026-11-30 10:24 (a monthly usage limit stopped the first model mid-build, and a second model finished it), both games and the Kiro configuration by 12:10, art and audio by 15:59, then the player UX overhaul (PR #20, 17:43), the Studio (PRs #21 to #24, 19:16 to 23:44) and the templates (PR #25, merged 2026-12-01 01:34 IST).

## Challenges

- **A memory bug from exponential growth.** A retry loop in Exam Dungeon ran out of a 4 GB heap after about 50 steps. Every history entry held a copy of all earlier history. Fix: flat history entries, capped at 200. After the fix, 5,000 steps save to 12 KB.
- **A UI that looked fine in review and was not.** The UI was written with Tailwind classes, but Tailwind was never installed (built CSS was 973 bytes). The author's own review missed it. A separate reviewer found it.
- **An AI key on a shared origin.** The audit of the AI PR showed `localStorage` is shared by every page on `evonera.github.io`, so a remembered key was readable by other project pages. We made keys memory-only inside a worker and moved the site to its own origin on Cloudflare Pages, where we can send real security headers.
- **Spend caps bypassed from page script.** The same audit found a script could talk to the worker directly and skip the caps and the cost confirm. The caps moved into the worker.
- **A crash and a race.** Jump crashed the Studio to a blank page, and an upload that finished late overwrote edits typed meanwhile. Found by the code-review and audit workers, fixed before merge.
- **A validator that threw**, and braces in quiz text, both found by property tests (see the Kiro section).
- **No CI.** Gating on local checks meant writing `pnpm check` to cover typecheck, tests, validation and all builds in one command.

## Accomplishments

- A skeleton with three different apps on the same public APIs and no engine change between them.
- A validator with 14 error codes and 3 warnings. Both shipped stories pass with 0 errors and 0 warnings.
- A no-code Studio that makes a playable story, or a quiz from a pasted CSV, in minutes.
- Bring-your-own-key AI with its safety rules enforced and tested: memory-only key, worker-side caps, a host allow-list.
- Review and audit reports, committed unchanged, with the fixes they led to.
- A skeleton boundary enforced by a test: `tools/boundary.test.ts` fails if a genre word appears in the engine or UI source.
- The engine has no runtime dependencies. A fourth app takes about 9 seconds of tooling on a warm machine (README table).
- Live demos with no login, on real security headers.

## What we learned

- A spec is useful when its properties can become tests. It did not cover the UI, where the worst bugs were.
- A reviewer that did not write the code finds different bugs, and an auditor with a real browser finds ones a reader cannot (a crash on a click, a lost edit).
- A "no genre words" rule is only a rule once a test enforces it.
- Where an app is hosted decides what you can promise about security. We moved because of it.

## What's next

- A real, recorded demo game made with the AI features, and a check of the Gemini and fal calls (text, images and sound) against real keys. Not done: no key was used while building.
- Art and sound for Exam Dungeon beyond the four backdrops.
- Sharing stories by link, which would need a backend we chose not to build.
- A mobile layout for the Studio editor (it edits from 1024 px wide).

## Built with

TypeScript, React 19, Vite 6, Tailwind CSS 4, Radix UI, shadcn components, cmdk, react-resizable-panels, sonner, lucide-react, Vitest 3, fast-check 4, Ajv 8 (dev), pnpm 11, Node.js 24, Cloudflare Pages, Google Gemini API and fal.ai API (only when a user adds a key), Kiro (Crew, MCP, specs, steering, hooks, powers, custom agent).

(Read from `package.json` files; full list with licences in `README.md`. The engine has no runtime dependencies.)

## Try it out

- Landing page: https://grimoire-kit.pages.dev/
- Grimoire Studio: https://grimoire-kit.pages.dev/studio/ (AI flow without a key: https://grimoire-kit.pages.dev/studio/?ai=fake)
- The Hollow: https://grimoire-kit.pages.dev/the-hollow/
- Exam Dungeon: https://grimoire-kit.pages.dev/exam-dungeon/
- Source: https://github.com/evonera/grimoire-kit

Video: **[Owner to do: paste the public YouTube URL]**

## Testing instructions for judges

No login. Use a desktop browser, 1280 px wide or more.

1. Open the Studio: https://grimoire-kit.pages.dev/studio/. Click **Mystery**. Edit a line, then click **Play from this scene**.
2. In the Studio, open **Quiz builder** from Home, paste a few questions as CSV or type them, build it and play it.
3. **AI:** it needs your own Gemini or fal key (Settings in the AI dialog), which stays in memory and is gone on reload. Not tested against either provider. To see the flow with no key, open https://grimoire-kit.pages.dev/studio/?ai=fake and use **Draft with AI**: it shows the cost confirm, the validator check and repair, and the result with placeholder output.
4. Play The Hollow (sound on) and Exam Dungeon from the links above. In The Hollow, press the Map button and warp to a node ending in `_loud` to see the low-sanity version.

To run it locally you need Node 24 and pnpm 11:

```bash
git clone https://github.com/evonera/grimoire-kit
cd grimoire-kit
pnpm install
pnpm check                      # typecheck, tests, validate both stories, build all apps
pnpm --filter studio dev        # the editor
pnpm --filter the-hollow dev    # http://localhost:5173
pnpm validate                   # validate every apps/*/story.json
pnpm preflight                  # check the repo against the submission rules
pnpm create-app my-game         # scaffold another app
```

## Repository requirements, where each is met

- Public repo with an OSI licence: MIT, `LICENSE` at the root. (Owner to do: confirm GitHub shows "MIT license" in the About panel.)
- `/.kiro` at the repo root and not in `.gitignore`: `pnpm preflight` checks this.
- Two separate app folders for the two applications: `apps/the-hollow/` and `apps/exam-dungeon/`. The Studio, `apps/studio/`, is a third.
- Skeleton: `packages/engine` and `packages/ui`.
- Project created in the submission period: the first commit is 2026-11-29. No code from before that date.

## How Kiro was used

Adapted from `docs/KIRO-WRITEUP.md`. The "Owner to do" markers are kept so you can see what is not proven. Remove each marker only after you have done it.

**How the work was run.** One Crew conductor session split the goal into work items. One worker session took each item and opened a pull request (35 merged on `evonera/grimoire-kit` before this docs PR: #1 to #36 and #38 except #28 and #30, which are open). The engine, UI, the three apps and the hosting scripts were built by Crew workers, not in the IDE. The first model hit a usage limit during the UI build, and work continued on another model. CI was waived by the owner, so merges were gated on `pnpm check` run locally.

**IDE, CLI, Web, Crew.** Crew for all the code. Per the `KIRO.md` log, the first `.kiro/` scaffold came from Kiro IDE; there is no transcript of that in the repo. CLI and Web were not used. **Owner to do:** if you used the IDE or CLI, say what it was good for and what it was not.

**Review gates on the Studio.** On each Studio PR (#21, #23, #25), before merge, two separate workers that wrote no code ran in report-only mode: a code-review worker (Addy Osmani's code-review-and-quality and the Anthropic code-review filter) and a UX and security audit worker (Opus 5.5, real browser through ego-browser). One fix round followed each (three for the AI PR). A spec-first reviewer also judged the Studio plan before it was built. Reports and a table are in `docs/reviews/`. Real catches: Jump crashed the editor; an upload race lost edits; a remembered AI key was readable on a shared origin (which led to the Cloudflare move); spend caps were bypassable from page script; CSV cells with line breaks broke; choice menus were clipped.

**Earlier reviewers.** Review 1 (4 blockers, 6 high) found Tailwind never installed (973 B of CSS), a dead end at every ending, no art or sound files although the README described a generator, and nothing deployed. Review 2 played the live apps in headless Chromium (1280x800, 390x844, reduced motion) and found no blockers and 3 high items. Fixes landed as PRs #6, #10 to #13, #15 and #16 to #18.

**Browser-driven checks.** Workers and auditors drove Chromium through ego-browser and playwright-core: the stall when the player only pressed next, every Studio screen, and save and load.

**Art and audio.** The asset-pipeline spec planned fal.ai and ElevenLabs. Its licence research (FLUX.2 dev non-commercial; ElevenLabs free tier non-commercial) is why we wrote SVG as code and synthesised the audio instead. A smaller `tools/gen-assets.mjs` was added later (PR #36) and has never run against fal. `tools/gen-audio.test.ts` checks that two renders give an identical SHA-256.

**Custom agents.** `.kiro/agents/story-writer.json` writes story JSON. It must read the schema and steering first, can write only under `apps/**/story.json`, and must run `validate_story` and get `valid: true` before it shows anything. **Owner to do:** run it in Kiro CLI or IDE and add the transcript. It has not been run.

**Hooks.** Four hooks, all shell commands that spend no credits, each logging its run to `docs/kiro-evidence/hooks.log`: validate a `story.json` on save; run the engine tests on save in `packages/engine/src`; run `pnpm test` after each spec task (`PostTaskExec`); and a `PreToolUse` guard that blocks (exit 2) any write that puts a genre word into `packages/engine/src` or `packages/ui/src`, so the skeleton guards its own boundary. `tools/kiro-hook.test.ts` tests them with sample events. **Owner to do:** make them fire in Kiro IDE (steps in `docs/kiro-evidence/README.md`) and commit the log and a screenshot. We have not seen them fire inside Kiro.

**Spec-driven development against vibe coding.** `.kiro/specs/story-format/` has EARS requirements, a design with the rule table and seven correctness properties, and ordered tasks (all ticked). The properties became the property tests; the rule table became the validator's test list. The spec did not cover the UI, and the UI had the worst bugs. We did not run a vibe-coded control, so there is no measured comparison. `.kiro/specs/asset-pipeline/` was written before any asset code and its licence research changed the plan; the full pipeline was never built. Only the small `tools/gen-assets.mjs` exists, and it has never run against fal.

**Steering.** Five files in `.kiro/steering/`. `skeleton-boundary.md` says the engine and UI contain no genre words, and `tools/boundary.test.ts` enforces it.

**MCP.** `tools/mcp-validator.mjs` is a stdio MCP server with no dependencies, with `validate_story` and `story_stats`. Its 6 tests start it as a child process and talk JSON-RPC to it. **Owner to do:** open the repo in Kiro and confirm the server connects. Context7 and Mobbin were configured in the Crew environment and switched off; we did not use them.

**Property-based testing.** 8 properties in 9 test cases in `packages/engine/test/pbt.test.ts`, plus one for the Studio's quiz compiler. Real bugs they found:

1. `cloneSnapshot` dropped the `ended` field, found on the first run of the rollback property (PR #1).
2. A question containing `{a}` failed E004 (PR #3).
3. A long playthrough ran out of a 4 GB heap, from exponential history growth (PR #4).
4. Random and damaged JSON found an array hole in `choices` and a missing `meta` that made the validator throw (PR #8).
5. A quiz with 0 lives could retry forever (PR #25).

**Powers.** `.kiro/powers/grimoire-story-tools/` bundles the validator server and the `write-story-node` skill. **Owner to do:** install it in Kiro (Powers panel, Add Custom Power, Import from a folder) and use it. It is authored, not installed.

**Not used.** Kiro Web. Context7 and Mobbin results. Kiro IDE features such as Autopilot, vibe mode and spec mode. Real Gemini or fal calls, for text, images or sound.

## Disclosure

**Third-party libraries** (full table with licences in `README.md`): react, react-dom, vite, `@vitejs/plugin-react`, typescript, vitest, fast-check, ajv; in the Studio also tailwindcss, radix-ui, shadcn components, class-variance-authority, cn, cmdk, react-resizable-panels, sonner, lucide-react, tw-animate-css, `@fontsource-variable/inter` and jsdom. The licences are MIT except Apache-2.0 (class-variance-authority, typescript), ISC (lucide-react) and OFL-1.1 (Inter), read from each package's `package.json`. `packages/engine` has no runtime dependencies.

**Design inspiration, no code copied.**
- Tuesday JS (MIT): the idea of a story as a JSON graph of nodes.
- Vangard Studio (AGPL): no code was reused. Its diagnostic categories and story-map idea shaped the validator codes and the story-map view.
- Ren'Py: the feature checklist (say, menu, jump, variables, save slots, skip, rollback).

**Pre-existing code.** None copied. The repository's first commit is 2026-11-29. The story text, the engine, the UI and the Studio were written during the submission period, with the help of AI coding agents (Kiro Crew workers).

**AI-assisted code and text.** The code and the story text were written with Kiro Crew AI agents under the owner's direction. **Owner to do:** confirm this wording matches how you want to describe your own part.

**AI-generated art and sound.**

- The 13 game backdrops (9 for The Hollow, 4 for Exam Dungeon) and the 7 Studio template covers are SVG authored as code by an AI model (Claude) through Kiro Crew. No external images, fonts or generators were used.
- The 7 Hollow sounds (2 music loops, 5 sound effects) are synthesised by `tools/gen-audio.mjs`. It is deterministic and uses no samples or recordings.
- No fal.ai, ElevenLabs or Gemini content is in the repo, and no key for any of them was used to build it. No real request to any of these providers has ever been made.
- `tools/gen-assets.mjs` (PR #36) exists. It makes one image or sound with the user's own `FAL_KEY` and writes a credit entry. It has never been run against fal (its tests use a fake `fetch`), and no shipped game contains a file made with it.
- **AI features in the Studio** (story drafts, scene rewrites, generated backdrops, sprites, music and sound effects) create content only for a user who enters their own key, in that user's browser, at that user's cost. Exported stories say so: `meta.author` marks an AI draft and `meta.description` lists AI-made assets with model, date and prompt. The judges' site has no key in it, so judges see no real AI output unless they bring a key. `?ai=fake` shows placeholder output only.
- No AI demo game is in the repo yet. If the owner adds one, list it here with its model and date.
- `.kiro/specs/asset-pipeline/` is the original design (fal.ai and ElevenLabs at build time); hand-authored SVG and synthesis superseded it. `gen-assets.mjs` is a smaller tool than that spec describes.

**Data.** The games send nothing anywhere. The Studio keeps projects in the browser (IndexedDB) and sends data to Google or fal only when the user adds a key and confirms a request. Saves and preferences use `localStorage` and IndexedDB. No analytics.
