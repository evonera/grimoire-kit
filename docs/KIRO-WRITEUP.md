# How we used Kiro (DRAFT)

Draft for the Devpost write-up. Every claim points at a file or PR in this repo. Lines marked **Owner to do** need Kiro IDE or CLI and are not proven yet. Delete this notice and the markers once they are done.

## How the work was run

We ran the project from Kiro Crew. One conductor session split the goal into work items. One worker session took each item and opened a pull request (#1 to #8 on `evonera/grimoire-kit`). The engine, the UI and both apps were built by Crew worker sessions, not in the IDE. The first model hit a usage limit during the UI build, and the work continued on another model. CI was waived by the owner because of GitHub issues, so every merge was gated on local checks (`pnpm check`: typecheck, tests, validate, build both apps).

## IDE, CLI, Web, Crew: how they differed

We used Crew for everything built so far. We did not use the IDE, the CLI or Web for the code. The `.kiro/` scaffold (specs, steering, skills) was, per the `KIRO.md` log, produced in Kiro IDE; there is no transcript or screenshot of that in the repo. **Owner to do:** if you used the IDE or CLI, add what it was good for and what it was not.

What Crew gave us in practice: parallel items with a clear acceptance line each, and a reviewer session that did not share the author's blind spots. That reviewer found that the UI used Tailwind classes while Tailwind was never installed (the built CSS was 973 bytes). A self-review had missed it. PR #6 rewrote the styles as plain CSS and added a headless Chromium run through playwright-core, which then found a second bug (the player stalled when you only pressed next).

## Custom agents

`.kiro/agents/story-writer.json` is a custom agent for writing story JSON. Its prompt requires the story schema, the steering file and the `write-story-node` skill. Its tools are `read`, `write` and the `grimoire-validator` MCP server. A permission rule denies writes under `packages/`. Its last rule is: run `validate_story` before presenting anything, and only present when it reports `valid: true`. We wrote it to the current configuration reference. **Owner to do:** run it in Kiro CLI or the IDE (for example, ask it for a new Hollow scene) and add the transcript. It has not been run.

## Hooks

Two hooks, in the current standalone format (`version: "v1"`, trigger `PostFileSave`):

- `.kiro/hooks/validate-story.json` runs `pnpm validate` when an `apps/**/story.json` is saved.
- `.kiro/hooks/engine-tests-on-save.json` runs the engine tests when a file under `packages/engine/src` is saved.

The first hook also exists in the older format as `.kiro/hooks/validate-story.kiro.hook` (same command). Both files are kept because we could not confirm which format the installed Kiro version reads. Both are shell commands, not agent prompts, so they spend no credits. The scaffold's first hook used an older file format (`validate-story.kiro.hook`); the current docs describe `.kiro/hooks/*.json`, so we replaced it. **Owner to do:** save a story in the IDE, screenshot the hook firing. We have not seen either hook fire. We only checked that the files are valid JSON and match the documented fields.

## Spec-driven development, compared with vibe coding

`.kiro/specs/story-format/` has requirements in EARS form (WHEN ... THEN ... SHALL), a design with a rule table (E001 to E011, W001 to W003) and seven correctness properties, and ordered tasks. The engine worker built from it (PR #1); every task is ticked now, including the validator MCP server (task 9.3). Two things the spec bought us. The properties became the property tests directly. And the validator rule table became the validator's test list, one bad story per code.

What it did not do: the spec did not cover the UI, and the UI was the part with the worst bugs (PR #6). We did not run a vibe-coded control, so we cannot give a measured comparison. `.kiro/specs/asset-pipeline/` was written before any asset code, including a price and licence check dated 2026-11-30. It already changed one decision: it picked the FLUX schnell model because its licence is permissive.

## Steering

Five files in `.kiro/steering/`: `engine-conventions.md` and `structure.md` (always on), `story-json.md` and `testing-pbt.md` (file match), and `skeleton-boundary.md` (file match on `packages/engine/**` and `packages/ui/**`). The boundary file says the skeleton contains no genre words. We turned it into a test, `tools/boundary.test.ts`, so the rule fails the build instead of relying on the agent reading it. On first run it found one hit: a comment in `packages/ui/src/GrimoirePlayer.tsx:38` that said "torch bar". We reworded that comment, so the test now has no exceptions. We have not measured which steering file changed the output most.

## MCP

`tools/mcp-validator.mjs` is a stdio MCP server with no npm dependencies. It speaks JSON-RPC 2.0 over lines and offers `validate_story` and `story_stats`, taking a `path` or an inline `story`. `tools/mcp-validator.test.ts` starts it as a child process and checks `tools/list`, both tools on a valid story, an invalid story and malformed input (bad JSON on the wire, a path outside the repo, garbage story objects). It is enabled in `.kiro/settings/mcp.json` and used by the `story-writer` agent. **Owner to do:** open the repo in Kiro and confirm the server connects (the config path is relative to the repo root).

Context7 is also configured in that file. We did not use it, so we make no claim about it.

## Property-based testing

`packages/engine/test/pbt.test.ts` has eight properties with fast-check (round-trip save and load, rollback exactness, range clamping, no-throw warp, determinism, validator soundness, generator sanity, and a validator that never throws). They caught real bugs:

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
