# How we used Kiro

Every claim points at a file or PR in this repo. What the repo cannot show is listed under "Not used yet" at the end.

## How the work was run

We ran the project from Kiro Crew. One conductor session split the goal into work items and decided what came next after reading each report. One worker session took each item and opened a pull request (35 merged on `evonera/grimoire-kit`, #1 to #36 and #38 except #28 and #30, which are open, between the first commit on 2026-11-29 and the last merge on 2026-12-02). The engine, the UI, the three apps (The Hollow, Exam Dungeon, Grimoire Studio), the art, the audio, the hosting scripts and these documents were built by Crew worker sessions, not in the IDE. The first model hit a usage limit during the UI build, and the work continued on another model. CI was waived by the owner because of GitHub issues, so every merge was gated on local checks (`pnpm check`: typecheck, tests, validate, build all apps). On `main` at `9481d26` that is 492 tests: 141 engine, 44 UI, 227 Studio, 13 in the two games and 67 in the tools run.

## IDE, CLI, Web, Crew: how they differed

We used Crew for everything built so far. We did not use the IDE, the CLI or Web for the code. The `.kiro/` scaffold (specs, steering, skills) was, per the `KIRO.md` log, produced in Kiro IDE; there is no transcript or screenshot of that in the repo.

What Crew gave us in practice: parallel items with a clear acceptance line each, and a reviewer session that did not share the author's blind spots. That reviewer found that the UI used Tailwind classes while Tailwind was never installed (the built CSS was 973 bytes). A self-review had missed it. PR #6 rewrote the styles as plain CSS and added a headless Chromium run through playwright-core, which then found a second bug (the player stalled when you only pressed next).

**Reviewer sessions.** Two reviewers, each a fresh session that wrote no code and had report-only permission. Their reports are in `docs/reviews/` ([`review-1.md`](reviews/review-1.md), [`review-2.md`](reviews/review-2.md)).
- Review 1 (4 blockers, 6 high): Tailwind never installed (973 B of CSS), no way out of an ending, no art or sound files although the README described a generator, and nothing deployed. Fixes: plain CSS and an ending screen (PR #6), the HUD and looks (PRs #10 to #12), GitHub Pages (PR #13).
- Review 2 (no blockers, 3 high, 6 medium): it played the live apps in headless Chromium at 1280x800, 390x844 and reduced motion, and made a fresh clone with a third app. It found no art or sound (98 failed asset requests in one run), a video script too dense for 2:44, and Kiro depth that was mostly claims. It also found save buttons with no feedback, choices shown before the line finished, a clipped story map and sound effects re-requested on every scene entry. Fixes: PR #15 (those four), PRs #16 to #18 (art and audio), and this docs pass (numbers, script, preflight wording).

**Browser-driven checks by workers.** Workers drove headless Chromium through playwright-core. In the UI fix they found the stall when the player only pressed next, and they checked that save and load restore the right line. The review sessions repeated this against the live URLs.

**Art and audio as a build decision.** The asset-pipeline spec (`.kiro/specs/asset-pipeline/`) planned build-time generation with fal.ai and ElevenLabs. Its licence research (FLUX.2 dev is non-commercial; the ElevenLabs free tier is non-commercial and needs attribution) is why we did not use those services for the shipped assets. The 13 scene backdrops are SVG written as code by an AI model through Crew (PRs #16 and #17), and the 7 Hollow sounds are synthesised by `tools/gen-audio.mjs` (PR #18). The generator is deterministic, and `tools/gen-audio.test.ts` checks that two renders give an identical SHA-256. No fal.ai or ElevenLabs content is used and no key was used. After the Studio's AI sound feature (PR #36), `tools/gen-assets.mjs` exists: a smaller tool than the spec describes, for one image or one sound made with your own `FAL_KEY`. It has never been run against fal (its tests use a fake `fetch`), and no shipped game contains a file made with it.

## Review gates on the Studio

For the Studio (PRs #21, #23 and #25) the owner set two gates that ran on every PR before merge. Each used a worker that had written none of the code and had report-only permission. After each gate, one worker did a fix round (three for PR #23). The reports are committed, unchanged, in `docs/reviews/`; the table with verdicts and counts is `docs/reviews/README.md`.

1. **Code review worker.** It followed Addy Osmani's code-review-and-quality (tests first, five axes, mutation experiments, dependency discipline) and the high-signal filter from the Anthropic code-review plugin: keep a finding only if it was re-checked in the code.
2. **UX and security audit worker**, on Opus 5.5, with a real browser through ego-browser (Chromium). It uploaded hostile files, tried script injection, measured contrast, ran keyboard paths and tested a candidate CSP.

Before the Studio was built, a **spec-first reviewer** read the three-PR Studio plan and said it was not realistic in three days. Its cut list ([`review-studio-plan.md`](reviews/review-studio-plan.md)) is why the Studio shipped as an editor with no backend, and the AI came later as bring-your-own-key.

What they caught, with the report that says so:

- **Jump crashed the editor** to a blank page, 3 times out of 3 ([audit of PR #21](reviews/audit-pr21-ux-security.md)). Fixed with an error boundary and the missing wrapper (`f57cf75`).
- **An upload race lost edits.** A title typed while three large PNGs decoded went back to "Untitled story". The code review found it by reading; the audit reproduced it with CPU throttling ([review](reviews/review-pr21-code.md)).
- **Undo in a text field removed an uploaded backdrop** with no feedback (audit of PR #21).
- **The remembered key on a shared origin.** `localStorage` is shared by every page on `evonera.github.io`, so a stored AI key was readable by The Hollow and any other project page ([audit of PR #23](reviews/audit-pr23-ux-security.md)). Fix: keys are memory-only in a Web Worker, and the "Remember" option was removed.
- **Spend caps could be bypassed from page script.** A script that wrapped `Worker.prototype.postMessage` could send an image request to the worker with no confirm and no cap. Fix: the caps and the one-request-at-a-time rule moved inside the worker.
- **A rewrite that broke the story.** "Improve this scene" accepted a rewrite that orphaned four scenes elsewhere ([review of PR #23](reviews/review-pr23-code.md)). It now refuses any new validator error.
- **CSV cells with line breaks** inside quotes were cut in half by a line split ([review of PR #25](reviews/review-pr25-code.md)). Fix: a one-pass reader.
- **Clipped choice menus.** A four-choice menu was cut off at the top of the preview ([audit of PR #25](reviews/audit-pr25-ux.md)). Fix: a player change (`align-items: safe center`) and a taller preview.

Each fix round is in the PR's commit list (`git log --oneline`). The code review of PR #23 said one Gemini request shape was unverified against the docs; the fix round changed it to the documented REST shape. No real Gemini or fal call was made while building this repo, so the live AI path (text, images and sound) is untested against the providers.

**Hosting moved because of an audit.** The key finding above showed that GitHub Pages gives every project page of the account the same origin, and GitHub Pages cannot send response headers. PR #24 moved the site to Cloudflare Pages: its own origin, a `_headers` file with the CSP, `X-Frame-Options` and others, and a redirect page left on GitHub Pages. The audit of PR #25 then tested the Cloudflare layout under `wrangler pages dev`.

**Browser automation.** Workers and the audit sessions used ego-browser and playwright-core (headless Chromium) to play the apps, click through the Studio and take the screenshots in `docs/screenshots/`. Limit: the sandboxed preview iframe runs in a separate process that the page-level tools cannot inspect, so those checks read the page snapshot and used keys to play.

## Custom agents

`.kiro/agents/story-writer.json` is a custom agent for writing story JSON. Its prompt requires the story schema, the steering file and the `write-story-node` skill. Its tools are `read`, `write` and the `grimoire-validator` MCP server. A permission rule denies writes under `packages/`. Its last rule is: run `validate_story` before presenting anything, and only present when it reports `valid: true`. We wrote it to the current configuration reference. It has not been run, and there is no transcript of it.

## Hooks

Four hooks in the current standalone format (`version: "v1"`). All four call one script, `tools/kiro-hook.mjs`, which reads the event Kiro sends on stdin and appends one JSON line per run to `docs/kiro-evidence/hooks.log` (time, hook, trigger, file or tool, result, exit code). That log is how we can show a hook fired.

| # | File | Trigger | Matcher | Does |
|---|---|---|---|---|
| 1 | `.kiro/hooks/validate-story.json` | `PostFileSave` | `apps/.+/story\.json$` | runs the story validator |
| 2 | `.kiro/hooks/engine-tests-on-save.json` | `PostFileSave` | `packages/engine/src/.+\.ts$` | runs the engine tests |
| 3 | `.kiro/hooks/tests-after-spec-task.json` | `PostTaskExec` | none | runs `pnpm test` after each spec task |
| 4 | `.kiro/hooks/guard-skeleton-boundary.json` | `PreToolUse` | `write` | blocks (exit 2) a write to `packages/engine/src` or `packages/ui/src` whose new text has a genre word |

Hook 4 is the steering rule in `skeleton-boundary.md` acting before the write, where `tools/boundary.test.ts` acts after it. Both read the same word list from `tools/genre.mjs`. The guard looks only at the new text of a write, not the text it replaces, so an edit that removes a genre word is allowed. On a block it tells the agent to move the text into the app.

`.kiro/hooks/validate-story.kiro.hook` is the scaffold's original IDE 0.x format of hook 1, now calling the same script. We kept it because we could not confirm which format the installed Kiro version reads. The hooks are shell commands, not agent prompts, so they spend no credits.

`tools/kiro-hook.test.ts` (10 tests) feeds each hook a sample event on stdin and checks the exit code, the block message and the log line. It also checks that every hook file is `v1` and points at a known command. A mutation that turned the block into exit 0 failed 2 of those tests. **Owner to do:** open the repo in Kiro IDE and make hooks 1, 3 and 4 fire (steps in `docs/kiro-evidence/README.md`), then commit `docs/kiro-evidence/hooks.log` and a screenshot. Until then we have not seen any hook fire inside Kiro.

## Spec-driven development, compared with vibe coding

`.kiro/specs/story-format/` has requirements in EARS form (WHEN ... THEN ... SHALL), a design with a rule table (E001 to E013, W001 to W003; E012 and E013, for `meta.theme` and `meta.hud`, were added in PRs #33 and #34) and seven correctness properties, and ordered tasks. The engine worker built from it (PR #1); every task is ticked now, including the validator MCP server (task 9.3). Two things the spec bought us. The properties became the property tests directly. And the validator rule table became the validator's test list, one bad story per code.

What it did not do: the spec did not cover the UI, and the UI was the part with the worst bugs (PR #6). We did not run a vibe-coded control, so we cannot give a measured comparison. `.kiro/specs/asset-pipeline/` was written before any asset code, including a price and licence check dated 2026-11-30. That check changed two decisions: it picked the FLUX schnell model because its licence is permissive, and later it is the reason we dropped the services for hand-authored SVG and synthesis. The full pipeline was never built; only the small `tools/gen-assets.mjs` exists, and it has never run against fal.

## Steering

Five files in `.kiro/steering/`: `engine-conventions.md` and `structure.md` (always on), `story-json.md` and `testing-pbt.md` (file match), and `skeleton-boundary.md` (file match on `packages/engine/**` and `packages/ui/**`). The boundary file says the skeleton contains no genre words. We turned it into a test, `tools/boundary.test.ts`, so the rule fails the build instead of relying on the agent reading it. On first run it found one hit: a comment in `packages/ui/src/GrimoirePlayer.tsx:38` that said "torch bar". We reworded that comment, so the test now has no exceptions. We have not measured which steering file changed the output most.

## MCP

`tools/mcp-validator.mjs` is a stdio MCP server with no npm dependencies. It speaks JSON-RPC 2.0 over lines and offers `validate_story` and `story_stats`, taking a `path` or an inline `story`. `tools/mcp-validator.test.ts` starts it as a child process and checks `tools/list`, both tools on a valid story, an invalid story and malformed input (bad JSON on the wire, a path outside the repo, garbage story objects). It is enabled in `.kiro/settings/mcp.json` and used by the `story-writer` agent. The tests start it as a child process; we have not seen Kiro connect to it.

Context7 and Mobbin were configured as MCP servers in the environment the work ran in, and both were switched off there. We did not use them, so we make no claim about them.

## Property-based testing

`packages/engine/test/pbt.test.ts` has eight properties in nine test cases with fast-check (round-trip save and load, rollback exactness, range clamping, no-throw warp, determinism, validator soundness, generator sanity, and a validator that never throws, which has two cases). They caught real bugs:

1. Rollback exactness failed on its first run. `cloneSnapshot` had been written before the `ended` field existed, so restored state lost it. The shrunk counterexample was a two-node story (PR #1).
2. In Exam Dungeon, a generated question containing `{a}` failed rule E004, because the engine reads braces as a variable. Real quiz text would have hit this (PR #3).
3. A long playthrough ran out of a 4 GB heap, because each history entry held a copy of all earlier history. Fixed by trimming history and capping it at 200 entries (PR #4).
4. Property 8, random and mutated JSON, found an array hole in `choices` and a deleted `meta` that made the validator throw (PR #8).
5. A quiz with 0 lives could retry forever. This was found while building the Studio's quiz builder, which has its own fast-check property (any generated question list must compile to a story the validator accepts and that plays to an ending) in `apps/studio/test/templates.test.ts` (PR #25).

## Powers

`.kiro/powers/grimoire-story-tools/` is a power written to the current format: `plugin.json`, `mcp.json` (the validator server) and `skills/write-story-node/` with the story rules as a reference file. It is authored, not installed, and it needs `GRIMOIRE_REPO` set. We did not confirm that `${VAR}` expands in `args`.

## Not used yet

- Kiro Web.
- Kiro IDE and CLI for the code: no transcript or screenshot of either is in the repo.
- The `story-writer` agent: never run.
- The four hooks: tested with sample events, never seen firing inside Kiro.
- The power: never installed.
- The validator MCP server inside Kiro: tested only as a child process.
- Context7 and Mobbin: configured, switched off.
- Any real call to a Gemini or fal API, for text, images or sound: no key was used while building. The same goes for `tools/gen-assets.mjs`.
- IDE-only features: no Autopilot, vibe or spec mode run in the IDE.

## Docs we followed (read 2026-11-30)

- Custom agents: https://kiro.dev/docs/custom-agents/configuration-reference/
- Hooks: https://kiro.dev/docs/hooks/ and https://kiro.dev/docs/hooks/types/
- Steering: https://kiro.dev/docs/steering/
- MCP configuration: https://kiro.dev/docs/mcp/configuration/
- Powers: https://kiro.dev/docs/powers/create/
- MCP protocol: https://modelcontextprotocol.io/specification
