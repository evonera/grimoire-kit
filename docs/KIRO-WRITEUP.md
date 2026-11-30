# How we used Kiro (DRAFT)

Draft for the Devpost write-up. Every claim points at a file or PR in this repo. Lines marked **Owner to do** need Kiro IDE or CLI and are not proven yet. Delete this notice and the markers once they are done.

Open owner tasks: 5 (IDE/CLI notes, run the custom agent, see a hook fire, confirm MCP connects, install the power). The marker phrase appears 6 times in this file: once in this notice and once per task.

## How the work was run

We ran the project from Kiro Crew. One conductor session split the goal into work items. One worker session took each item and opened a pull request (18 merged on `evonera/grimoire-kit`, #1 to #18). The engine, the UI, both apps, the art, the audio and these documents were built by Crew worker sessions, not in the IDE. The first model hit a usage limit during the UI build, and the work continued on another model. CI was waived by the owner because of GitHub issues, so every merge was gated on local checks (`pnpm check`: typecheck, tests, validate, build both apps).

## IDE, CLI, Web, Crew: how they differed

We used Crew for everything built so far. We did not use the IDE, the CLI or Web for the code. The `.kiro/` scaffold (specs, steering, skills) was, per the `KIRO.md` log, produced in Kiro IDE; there is no transcript or screenshot of that in the repo. **Owner to do:** if you used the IDE or CLI, add what it was good for and what it was not.

What Crew gave us in practice: parallel items with a clear acceptance line each, and a reviewer session that did not share the author's blind spots. That reviewer found that the UI used Tailwind classes while Tailwind was never installed (the built CSS was 973 bytes). A self-review had missed it. PR #6 rewrote the styles as plain CSS and added a headless Chromium run through playwright-core, which then found a second bug (the player stalled when you only pressed next).

**Reviewer sessions.** Two reviewers, each a fresh session that wrote no code and had report-only permission.
- Review 1 (4 blockers, 6 high): Tailwind never installed (973 B of CSS), no way out of an ending, no art or sound files although the README described a generator, and nothing deployed. Fixes: plain CSS and an ending screen (PR #6), the HUD and looks (PRs #10 to #12), GitHub Pages (PR #13).
- Review 2 (no blockers, 3 high, 6 medium): it played the live apps in headless Chromium at 1280x800, 390x844 and reduced motion, and made a fresh clone with a third app. It found no art or sound (98 failed asset requests in one run), a video script too dense for 2:44, and Kiro depth that was mostly claims. It also found save buttons with no feedback, choices shown before the line finished, a clipped story map and sound effects re-requested on every scene entry. Fixes: PR #15 (those four), PRs #16 to #18 (art and audio), and this docs pass (numbers, script, preflight wording).

**Browser-driven checks by workers.** Workers drove headless Chromium through playwright-core. In the UI fix they found the stall when the player only pressed next, and they checked that save and load restore the right line. The review sessions repeated this against the live URLs.

**Art and audio as a build decision.** The asset-pipeline spec (`.kiro/specs/asset-pipeline/`) planned build-time generation with fal.ai and ElevenLabs. Its licence research (FLUX.2 dev is non-commercial; the ElevenLabs free tier is non-commercial and needs attribution) is why we did not use those services. The 13 scene backdrops are SVG written as code by an AI model through Crew (PRs #16 and #17), and the 7 Hollow sounds are synthesised by `tools/gen-audio.mjs` (PR #18). The generator is deterministic, and `tools/gen-audio.test.ts` checks that two renders give an identical SHA-256. No fal.ai or ElevenLabs content is used and no key was used. We did not build the spec's `gen-assets` tool.

## Custom agents

`.kiro/agents/story-writer.json` is a custom agent for writing story JSON. Its prompt requires the story schema, the steering file and the `write-story-node` skill. Its tools are `read`, `write` and the `grimoire-validator` MCP server. A permission rule denies writes under `packages/`. Its last rule is: run `validate_story` before presenting anything, and only present when it reports `valid: true`. We wrote it to the current configuration reference. **Owner to do:** run it in Kiro CLI or the IDE (for example, ask it for a new Hollow scene) and add the transcript. It has not been run.

## Hooks

Two hooks, three files. The first two files are the current standalone format (`version: "v1"`, trigger `PostFileSave`):

- `.kiro/hooks/validate-story.json` runs `pnpm validate` when an `apps/**/story.json` is saved.
- `.kiro/hooks/engine-tests-on-save.json` runs the engine tests when a file under `packages/engine/src` is saved.

The third file, `.kiro/hooks/validate-story.kiro.hook`, is the scaffold's original format of the first hook (same command). The current docs describe `.kiro/hooks/*.json`, but we could not confirm which format the installed Kiro version reads, so we kept both. The hooks are shell commands, not agent prompts, so they spend no credits. **Owner to do:** save a story in the IDE, screenshot the hook firing. We have not seen either hook fire. We only checked that the files are valid JSON and match the documented fields.

## Spec-driven development, compared with vibe coding

`.kiro/specs/story-format/` has requirements in EARS form (WHEN ... THEN ... SHALL), a design with a rule table (E001 to E011, W001 to W003) and seven correctness properties, and ordered tasks. The engine worker built from it (PR #1); every task is ticked now, including the validator MCP server (task 9.3). Two things the spec bought us. The properties became the property tests directly. And the validator rule table became the validator's test list, one bad story per code.

What it did not do: the spec did not cover the UI, and the UI was the part with the worst bugs (PR #6). We did not run a vibe-coded control, so we cannot give a measured comparison. `.kiro/specs/asset-pipeline/` was written before any asset code, including a price and licence check dated 2026-11-30. That check changed two decisions: it picked the FLUX schnell model because its licence is permissive, and later it is the reason we dropped the services for hand-authored SVG and synthesis. The pipeline itself was never built.

## Steering

Five files in `.kiro/steering/`: `engine-conventions.md` and `structure.md` (always on), `story-json.md` and `testing-pbt.md` (file match), and `skeleton-boundary.md` (file match on `packages/engine/**` and `packages/ui/**`). The boundary file says the skeleton contains no genre words. We turned it into a test, `tools/boundary.test.ts`, so the rule fails the build instead of relying on the agent reading it. On first run it found one hit: a comment in `packages/ui/src/GrimoirePlayer.tsx:38` that said "torch bar". We reworded that comment, so the test now has no exceptions. We have not measured which steering file changed the output most.

## MCP

`tools/mcp-validator.mjs` is a stdio MCP server with no npm dependencies. It speaks JSON-RPC 2.0 over lines and offers `validate_story` and `story_stats`, taking a `path` or an inline `story`. `tools/mcp-validator.test.ts` starts it as a child process and checks `tools/list`, both tools on a valid story, an invalid story and malformed input (bad JSON on the wire, a path outside the repo, garbage story objects). It is enabled in `.kiro/settings/mcp.json` and used by the `story-writer` agent. **Owner to do:** open the repo in Kiro and confirm the server connects (the config path is relative to the repo root).

Context7 is also configured in that file. We did not use it, so we make no claim about it.

## Property-based testing

`packages/engine/test/pbt.test.ts` has eight properties in nine test cases with fast-check (round-trip save and load, rollback exactness, range clamping, no-throw warp, determinism, validator soundness, generator sanity, and a validator that never throws, which has two cases). They caught real bugs:

1. Rollback exactness failed on its first run. `cloneSnapshot` had been written before the `ended` field existed, so restored state lost it. The shrunk counterexample was a two-node story (PR #1).
2. In Exam Dungeon, a generated question containing `{a}` failed rule E004, because the engine reads braces as a variable. Real quiz text would have hit this (PR #3).
3. A long playthrough ran out of a 4 GB heap, because each history entry held a copy of all earlier history. Fixed by trimming history and capping it at 200 entries (PR #4).
4. Property 8, random and mutated JSON, found an array hole in `choices` and a deleted `meta` that made the validator throw (PR #8).

## Powers

`.kiro/powers/grimoire-story-tools/` is a power written to the current format: `plugin.json`, `mcp.json` (the validator server) and `skills/write-story-node/` with the story rules as a reference file. **Owner to do:** install it in Kiro (Powers panel, Add Custom Power, Import from a folder) and use it. It is authored, not installed, and it needs `GRIMOIRE_REPO` set. We did not confirm that `${VAR}` expands in `args`. If installing it fails, say so, or remove this section.

## Not used

Kiro Web. Context7 results. Any IDE-only feature (we did not run Autopilot, vibe or spec mode in the IDE).

## Docs we followed (read 2026-11-30)

- Custom agents: https://kiro.dev/docs/custom-agents/configuration-reference/
- Hooks: https://kiro.dev/docs/hooks/ and https://kiro.dev/docs/hooks/types/
- Steering: https://kiro.dev/docs/steering/
- MCP configuration: https://kiro.dev/docs/mcp/configuration/
- Powers: https://kiro.dev/docs/powers/create/
- MCP protocol: https://modelcontextprotocol.io/specification
