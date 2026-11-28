---
name: validate-story
description: Run the story validator and explain each diagnostic with a suggested fix. Use when a story file fails validation or before committing story changes.
---

# Validate a story

1. Run `pnpm validate` (or `node tools/validate.mjs <path-to-story.json>`).
2. For each diagnostic, report the code, the node id, and a one-line fix. The code table is in `.kiro/specs/story-format/design.md`.
3. Apply fixes to the story file only. Do not change the validator to silence an error.
4. Re-run until there are no errors. Warnings (W001 to W003) may be left, but mention them.
