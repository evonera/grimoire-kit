# Devpost text: Grimoire Kit

Ready to paste. Checked against the repo at `2f35357` (main, PR #18) plus the `docs-final` branch, on 2026-11-30. Field names are inferred from the rules and from typical Devpost forms, so match them to the real form when you open it. I could not fetch the Devpost pages (HTTP 403).

Numbers below were recomputed from the repo on 2026-11-30: `stats()` on each story, `pnpm test` output, the files under `apps/*/public/assets/`, `gh pr list`. Re-read them on the day you submit (`pnpm check`, `pnpm validate`, `pnpm preflight`).

## Owner to do (everything that is not yet done or not mine to say)

Fill or remove each of these before you submit. Every one is also marked in place below.

1. **Video URL.** Record, upload as Public, paste the YouTube link into the form. See `docs/submission/video-script.md`.
2. **Listen to The Hollow with sound on.** The 7 sounds are synthesised and nobody has listened to them yet. If any is bad, say so or replace the file (`pnpm gen:audio` regenerates them). The disclosure block below is already true.
3. **Kiro IDE and CLI to-dos from `docs/KIRO-WRITEUP.md`** (5 open tasks: IDE/CLI notes, run the custom agent, see a hook fire, confirm MCP connects, install the power). Do them, then update the Kiro section here and in the write-up, or keep the "not run" wording.
4. **Team members and roles.** Not stated anywhere in the repo.
5. **Owner-only facts for the extra prizes:** Kiroween 2025 registration (Ghost of Kiroween Past), startup, student status. See `checklist.md`.
6. **Blog URL and social post URL**, if you enter those bonuses.
7. **Final look at the three live URLs** on submission day.
8. **Crew screen capture** for the Kiro section of the video (no copy in the repo).

---

## Project name

Grimoire Kit

## Tagline (under 60 characters)

`Story-game skeleton: two apps, one zero-dependency engine` (57 characters)

Shorter option: `A story-game skeleton with two apps on one engine` (49).

## Category

Skeleton Crew

## Elevator pitch (if the form asks for a short description)

Grimoire Kit is a skeleton for story games. A story is one JSON file. A small typed engine with no runtime dependencies plays it, and a React shell draws it. Two apps use it with no engine changes: a horror story with hand-made SVG art and synthesised sound, and a study game.

## What it does

Grimoire Kit lets someone make a story game, or a study game, by writing data instead of an engine.

- A story is one JSON file: nodes with lines, and exactly one exit each (choices, a next node, or an ending). Variables, conditions and effects are structured data, not code.
- `packages/engine` plays the story. You call `step()` or `choose(i)` and get events back. It supports variables with limits, gated choices, save slots, rollback (the last 200 steps) and warping to any node. It has no runtime dependencies.
- A validator checks a story before anyone plays it. It has 12 error codes (E000 to E011) and 3 warnings (W001 to W003): broken links, unreachable scenes, scenes that can never reach an ending, choices that could soft-lock the player, undeclared variables, and more.
- `packages/ui` is a React shell: dialogue box, choices, history, settings, save slots (with a "Saved" confirmation), an SVG story map, audio with a mute switch that persists, a title screen, and one HUD slot an app can fill.
- An app is a thin folder: a story, a theme, and optionally a HUD. `pnpm create-app my-game` writes one in under a second.

Two apps prove it:

| | The Hollow | Exam Dungeon |
|---|---|---|
| What it is | A five-minute horror story, written by hand | A study game compiled from a question list |
| Size | 27 nodes, 7 endings, 706 words | 46 nodes, 4 endings, 20 questions, 1,189 words |
| Mechanic | A sanity variable (shown as a candle) gates choices and swaps in louder scenes with glitch effects. One secret ending. | A wrong answer costs a torch and repeats the room. Every fifth right answer gives a key. The ending shows a rank. |
| Art and sound | 9 SVG backdrops, 7 synthesised sounds | 4 SVG backdrops, no audio |
| Engine changes | None | None |

The target user is a teacher or an indie writer who wants a story or a study game and does not want to write an engine.

## How we built it

- **Engine.** TypeScript, pure functions and an immutable state, 12 files, written from a spec (`.kiro/specs/story-format/`). The JSON Schema and the validator describe the same format.
- **Tests.** 196 tests (160 in the root `vitest run`, 36 in the tools run; `pnpm test` runs both). They include 8 properties in 9 test cases in `packages/engine/test/pbt.test.ts` (fast-check): random stories always play to an ending, `load(save(s))` equals `s`, `rollback(k)` restores state, numeric variables stay in range, warping never throws, the same choices give the same events, and the validator never throws on random or damaged JSON.
- **UI.** React 19 with plain CSS and CSS variables for themes. The shell derives its screen from the engine snapshot, so Load, Back and Play again cannot drift.
- **Art and audio.** The 13 scene backdrops are SVG written as code. The 7 Hollow sounds are generated by `tools/gen-audio.mjs`, a deterministic synthesiser. See Disclosure.
- **Apps.** The Hollow is hand-written JSON. Exam Dungeon has a compiler (`apps/exam-dungeon/scripts/compile.mjs`) that turns `questions.json` into ordinary nodes, and the same validator checks the result.
- **Tooling.** `tools/validate.mjs`, `tools/create-app.mjs`, `tools/mcp-validator.mjs` (a Kiro MCP server with no dependencies), `tools/deploy-pages.mjs` (publishes both apps to GitHub Pages), `tools/gen-audio.mjs` (synthesises the Hollow sounds) and `tools/preflight.mjs` (checks the repo against the submission rules).
- **Process.** All code was built in Kiro Crew: one conductor session and one worker session per work item, 18 merged pull requests. Two independent reviewer sessions read and played both apps without having written them. CI was waived by the owner (GitHub Actions was unreliable), so every merge was gated on `pnpm check` run locally.

Timeline from `git log`: first commit 2026-11-29 03:37 IST, engine merged 04:44 the same day, UI shell merged 2026-11-30 10:24 (a monthly usage limit stopped the first model mid-build, and a second model finished it), both apps and the Kiro configuration merged by 12:10, the live deploy at 12:32, and art (13:34, 13:50) and audio (15:59) the same day.

## Challenges

- **A memory bug from exponential growth.** A retry loop in Exam Dungeon ran out of a 4 GB heap after about 50 steps. Every history entry held a copy of all earlier history, so size roughly doubled every 1.4 steps. Fix: flat history entries, capped at 200. After the fix, 5,000 steps save to 12 KB.
- **A UI that looked fine in review and was not.** The UI was written with Tailwind classes, but Tailwind was never installed (built CSS was 973 bytes). The author's own review missed it. A separate reviewer found it. The styles were rewritten in plain CSS, which also keeps the "no dependencies" claim honest.
- **A validator that threw.** On stories with no `variables`, with a deleted `meta`, or with a hole in a `choices` array, `validate()` threw instead of returning errors. Property 8 found the last two.
- **Braces in quiz text.** A question containing `{a}` failed rule E004, because the engine reads braces as a variable. The compiler now inserts an invisible U+2060 after `{`.
- **No CI.** Gating on local checks meant writing `pnpm check` to cover typecheck, tests, validation and both builds in one command.

## Accomplishments

- Two different apps, same engine and UI, zero engine changes between them.
- A validator with 12 error codes and 3 warnings. Both shipped stories pass with 0 errors and 0 warnings.
- 8 properties (9 test cases) that found 4 real bugs (listed in the Kiro section).
- A skeleton boundary enforced by a test: `tools/boundary.test.ts` fails if a genre word ("horror", "dungeon", "torch", and so on) appears in the engine or UI source. It found one hit on its first run, a comment, and that was fixed.
- The engine has no runtime dependencies. A third app takes about 9 seconds of tooling (scaffold, install, type check, build, validate) on a warm machine (README table).
- Live demos with no server and no login: GitHub Pages.
- Art and sound with no outside assets: 13 SVG backdrops (110,189 bytes) and 7 synthesised sounds (1,411,708 bytes), all in the repo.

## What we learned

- A spec is useful when its properties can become tests. It was not useful for the UI, where the worst bugs were, because the spec did not cover it.
- A reviewer that did not write the code finds different bugs.
- A "no genre words" rule is only a rule once a test enforces it.
- Property tests found bugs by checking invariants (round trip, range, never throws), not by guessing inputs.

## What's next

- Art for Exam Dungeon beyond the four backdrops, and sound for it.
- Let ending titles and lines read variables.
- An in-app editor for the story map (today it is read-only).
- A dedicated authoring guide for teachers.

## Built with

TypeScript, React 19, Vite 6, `@vitejs/plugin-react`, Vitest 3, fast-check 4, Ajv 8 (dev and optional peer, schema check only), pnpm 11, Node.js 24, GitHub Pages, Kiro (Crew, MCP, specs, steering, hooks, powers, custom agent).

(Read from `package.json`, `apps/*/package.json`, `packages/*/package.json`. The engine has no runtime dependencies. `react` and `react-dom` are used by `packages/ui` and the apps.)

## Try it out

- Landing page: https://evonera.github.io/grimoire-kit/
- The Hollow: https://evonera.github.io/grimoire-kit/the-hollow/
- Exam Dungeon: https://evonera.github.io/grimoire-kit/exam-dungeon/
- Source: https://github.com/evonera/grimoire-kit

Video: **[Owner to do: paste the public YouTube URL]**

## Testing instructions for judges

No login, no keys, no network calls from the apps. Open the two live links above in a desktop browser. To run it locally, you need Node 24 and pnpm 11:

```bash
git clone https://github.com/evonera/grimoire-kit
cd grimoire-kit
pnpm install
pnpm check                      # typecheck, tests, validate both stories, build both apps
pnpm --filter the-hollow dev    # http://localhost:5173
pnpm --filter exam-dungeon dev
pnpm validate                   # validate every apps/*/story.json
pnpm preflight                  # check the repo against the submission rules
pnpm create-app my-game         # scaffold a third app
```

Open The Hollow with sound on. Things to try: in The Hollow, press the Map button and warp to a node ending in `_loud` to see the low-sanity version; in Exam Dungeon, answer a question wrong and watch the torch. To see the skeleton boundary, run `pnpm test` (the test `tools/boundary.test.ts` fails if the engine or UI mentions a genre).

## Repository requirements, where each is met

- Public repo with an OSI licence: MIT, `LICENSE` at the root. (Owner to do: confirm GitHub shows "MIT license" in the About panel.)
- `/.kiro` at the repo root and not in `.gitignore`: the `.gitignore` carries a comment forbidding it. `pnpm preflight` checks this.
- Two separate app folders: `apps/the-hollow/` and `apps/exam-dungeon/`.
- Skeleton: `packages/engine` and `packages/ui`.
- Project created in the submission period: the first commit is 2026-11-29. No code from before that date.

## How Kiro was used

Adapted from `docs/KIRO-WRITEUP.md`. The "Owner to do" markers are kept so you can see what is not proven. Remove each marker only after you have done it.

**How the work was run.** One Crew conductor session split the goal into work items. One worker session took each item and opened a pull request (18 merged on `evonera/grimoire-kit`). The engine, UI and both apps were built by Crew workers, not in the IDE. The first model hit a usage limit during the UI build, and work continued on another model. CI was waived by the owner, so merges were gated on `pnpm check` run locally.

**IDE, CLI, Web, Crew.** Crew for all the code. Per the `KIRO.md` log, the first `.kiro/` scaffold came from Kiro IDE; there is no transcript of that in the repo. CLI and Web were not used. **Owner to do:** if you used the IDE or CLI, say what it was good for and what it was not.

Crew gave parallel items with an acceptance line each, and reviewer sessions that did not share the author's blind spots.

**Reviewer sessions.** Review 1 (a fresh session, report only) found 4 blockers and 6 high items: Tailwind never installed (973 B of CSS), a dead end at every ending, no art or sound files although the README described a generator, and nothing deployed. Review 2 played the live apps in headless Chromium (1280x800, 390x844, reduced motion) and did a fresh clone with a third app. It found no blockers and 3 high items: no art or sound (98 failed asset requests in one run), a video script too dense for the time, and Kiro depth that was mostly claims. Fixes landed as PRs #6, #10 to #13, #15 and #16 to #18.

**Browser-driven checks.** Workers drove headless Chromium through playwright-core. It found the stall when the player only pressed next, and verified that save and load restore the right line.

**Art and audio.** The asset-pipeline spec planned fal.ai and ElevenLabs. Its licence research (FLUX.2 dev non-commercial; ElevenLabs free tier non-commercial) is why we wrote SVG as code and synthesised the audio instead. A deterministic test (`tools/gen-audio.test.ts`, identical SHA-256 on two renders) covers the audio.

**Custom agents.** `.kiro/agents/story-writer.json` writes story JSON. It must read the schema and steering first, it can write only under `apps/**/story.json` (writes under `packages/**` are denied), and it must run `validate_story` and get `valid: true` before it shows anything. **Owner to do:** run it in Kiro CLI or IDE and add the transcript. It has not been run.

**Hooks.** `.kiro/hooks/validate-story.json` runs `pnpm validate` when a `story.json` is saved. `.kiro/hooks/engine-tests-on-save.json` runs the engine tests on save in `packages/engine/src`. Both are shell commands and spend no credits. There are three hook files for two hooks: the third, `validate-story.kiro.hook`, is the scaffold's original format of the first. We kept it because we could not confirm which format the installed IDE reads. **Owner to do:** save a story in the IDE and screenshot the hook firing. We have not seen either fire.

**Spec-driven development against vibe coding.** `.kiro/specs/story-format/` has EARS requirements, a design with the rule table and seven correctness properties, and ordered tasks (all ticked). The properties became the property tests directly. The rule table became the validator's test list. The spec did not cover the UI, and the UI had the worst bugs. We did not run a vibe-coded control, so there is no measured comparison. `.kiro/specs/asset-pipeline/` was written before any asset code. Its licence research changed the plan twice: it chose a permissive model, and then it is why we dropped fal.ai and ElevenLabs for SVG written as code and synthesised audio. The pipeline was never built.

**Steering.** Five files in `.kiro/steering/`. `skeleton-boundary.md` says the engine and UI contain no genre words, and `tools/boundary.test.ts` enforces it. We did not measure which file changed output most.

**MCP.** `tools/mcp-validator.mjs` is a stdio MCP server with no dependencies, with `validate_story` and `story_stats`. 6 tests start it as a child process and talk JSON-RPC to it. **Owner to do:** open the repo in Kiro and confirm the server connects. Context7 is also in `.kiro/settings/mcp.json`; we did not use it.

**Property-based testing.** 8 properties in 9 test cases in `packages/engine/test/pbt.test.ts`. Real bugs they found:

1. `cloneSnapshot` dropped the `ended` field, found on the first run of the rollback property (PR #1).
2. A question containing `{a}` failed E004 (PR #3).
3. A long playthrough ran out of a 4 GB heap, from exponential history growth (PR #4).
4. Random and damaged JSON found an array hole in `choices` and a missing `meta` that made the validator throw (PR #8).

**Powers.** `.kiro/powers/grimoire-story-tools/` bundles the validator server and the `write-story-node` skill. **Owner to do:** install it in Kiro (Powers panel, Add Custom Power, Import from a folder) and use it. It is authored, not installed.

**Not used.** Kiro Web. Context7 results. Kiro IDE features such as Autopilot, vibe mode and spec mode.

## Disclosure

**Third-party libraries** (full table in `README.md`): react, react-dom, vite, `@vitejs/plugin-react`, typescript, `@types/*`, vitest, fast-check, ajv. `packages/engine` has no runtime dependencies. Libraries are used under their own licences. I did not check each licence. Run `pnpm licenses list` if you want to state them.

**Design inspiration, no code copied.**
- Tuesday JS (MIT): the idea of a story as a JSON graph of nodes.
- Vangard Studio (AGPL): no code was reused. Its diagnostic categories and story-map idea shaped the validator codes and the story-map view. We state the licence so that nobody has to wonder.
- Ren'Py: the feature checklist (say, menu, jump, variables, save slots, skip, rollback).

**Pre-existing code.** None copied. The repository's first commit is 2026-11-29. The story text, the engine and the UI were written during the submission period, with the help of AI coding agents (Kiro Crew workers). Libraries are listed above. Tuesday JS, Ren'Py and Vangard Studio were used as ideas only (Vangard Studio is AGPL, so no code was taken).

**AI-assisted code and text.** The code and the story text were written with Kiro Crew AI agents under the owner's direction. **Owner to do:** confirm this wording matches how you want to describe your own part.

**AI-generated art and sound.**

- The 13 scene backdrops (9 for The Hollow, 4 for Exam Dungeon) are SVG authored as code by an AI model (Claude) through Kiro Crew on 2026-11-30. No external images, fonts or generators were used.
- The 7 Hollow sounds (2 music loops, 5 sound effects) are synthesised by `tools/gen-audio.mjs`. It is deterministic and uses no samples or recordings.
- No fal.ai or ElevenLabs content is used, and no key for either was ever used.
- Exam Dungeon has no audio.
- `.kiro/specs/asset-pipeline/` is the original design (fal.ai and ElevenLabs at build time). Hand-authored SVG and synthesis superseded it for art and audio. Its licence research is why: FLUX.2 dev is non-commercial, and the ElevenLabs free tier is non-commercial and needs attribution. The spec was left unedited.
- No AI service is called when the apps run.

**Data.** The apps send nothing anywhere. Saves and preferences use the browser's `localStorage`.
