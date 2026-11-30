# Implementation Plan: Asset Pipeline

None of these tasks is done. Order matters: the dry run comes first so cost is visible before any key is used.

- [ ] 1. Decide the open questions (owner)
  - Image format: change story paths from `.webp` to `.jpg`, or add a conversion step
  - ElevenLabs plan: paid tier, or free tier with attribution in the README
  - _Requirements: 1.5, 4_

- [ ] 2. Prompt files
  - [ ] 2.1 `apps/the-hollow/assets.prompts.json` (9 images, sfx)
  - [ ] 2.2 `apps/exam-dungeon/assets.prompts.json` (4 images)
  - _Requirements: 1.2_

- [ ] 3. Planner (pure functions, no network)
  - [ ] 3.1 `plan(story, prompts, appDir, opts)` with missing-prompt, extra-prompt, path-escape, skip-existing, `--only`, `--force`
  - [ ] 3.2 `estimateCost(plan)` using the price table in `design.md`
  - [ ] 3.3 Unit tests and the path-containment property test
  - _Requirements: 1.1 to 1.6, 2.3, 3.1 to 3.3, 7.2_

- [ ] 4. CLI and dry run
  - [ ] 4.1 Argument parsing, `--dry-run`, `--max-cost`
  - [ ] 4.2 Test: dry run needs no keys and never calls `fetch`
  - _Requirements: 2.1, 2.2, 7.2_

- [ ] 5. Providers
  - [ ] 5.1 fal image client (queue submit, poll, download), read the exact queue paths from fal's API page first
  - [ ] 5.2 ElevenLabs sound-generation client, explicit `model_id`
  - [ ] 5.3 Keys from env only, never printed, tested by scanning stdout and stderr of a failing run
  - _Requirements: 4.1 to 4.3, 6.2, 7.1, 7.3_

- [ ] 6. Writing and manifest
  - [ ] 6.1 Temp file then rename; sha256; manifest update
  - [ ] 6.2 `.gitignore` covers `.env*`
  - _Requirements: 3.4, 4.4, 5.1 to 5.3_

- [ ] 7. First paid run (owner, with own keys)
  - [ ] 7.1 `--dry-run`, read the plan and cost
  - [ ] 7.2 Run for one image first (`--only bg_porch`), look at it, then the rest
  - [ ] 7.3 Commit the files and `assets.manifest.json`, add the disclosure table to the README
  - _Requirements: 5, 6_
