# Implementation Plan: Story Format and Engine Core

- [x] 1. Scaffold the workspace
  - Create `packages/engine`, `packages/ui`, `apps/the-hollow`, `apps/exam-dungeon`, `tools`
  - Add MIT licence, `.gitignore` (never ignore `.kiro`), Vitest and fast-check as dev dependencies
  - _Requirements: 8.1, 8.2_

- [x] 2. Types and schema wiring
  - [x] 2.1 Write `src/types.ts` to match `story.schema.json`
  - [x] 2.2 Add `loadStory()` that parses JSON and checks it against the schema, returning diagnostics
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 3. Conditions, effects and interpolation
  - [x] 3.1 `evaluate(condition, vars)` for compare, all, any, not
  - [x] 3.2 `applyEffect` for set and add, with min/max clamping
  - [x] 3.3 `{var}` text interpolation
  - [x] 3.4 Unit tests for all of the above
  - _Requirements: 3.1, 3.2, 3.4_

- [x] 4. Interpreter
  - [x] 4.1 Immutable state model and `create()`
  - [x] 4.2 `step()` and `choose()` with events, `onEnter` effects, hidden choices
  - [x] 4.3 `start({ nodeId, vars })` warp that returns diagnostics instead of throwing
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 5.1, 5.2_

- [x] 5. Save, load and rollback
  - [x] 5.1 Snapshot model and adapter interface
  - [x] 5.2 localStorage adapter
  - [x] 5.3 `rollback(n)` over the history stack
  - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [x] 6. Validator
  - [x] 6.1 Rules E001, E002, E011 (structure)
  - [x] 6.2 Rules E003, E008 (graph traversal)
  - [x] 6.3 Rules E004 to E007, E009, E010
  - [x] 6.4 Warnings W001 to W003
  - [x] 6.5 One minimal failing fixture per code
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 3.3_

- [x] 7. Stats
  - Word count, nodes, endings, branch factor, reading time
  - _Requirements: 7.1_

- [x] 8. Property-based tests
  - [x] 8.1 Story-graph generator (valid by construction, and a mutator that injects one defect)
  - [x] 8.2 Properties 1 to 7 from the design document
  - [x] 8.3 Record any bug the properties catch in `KIRO.md`
  - _Requirements: 2.4, 4.2, 4.3, 5.2, 6.3_

- [x] 9. Tools
  - [x] 9.1 `tools/validate.mjs` CLI that prints diagnostics and exits non-zero on errors
  - [x] 9.2 Add `pnpm validate` script (the hook calls it)
  - [x] 9.3 `tools/mcp-validator.mjs` exposing validate() and stats() as MCP tools (tested in `tools/mcp-validator.test.ts`)
  - _Requirements: 6.1_

- [x] 10. UI shell hand-off
  - Document the engine events and adapters in `packages/engine/README.md` for the `ui` package
  - _Requirements: 8.3_
