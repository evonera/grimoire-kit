---
name: add-property
description: Add a new fast-check property test for the Grimoire engine. Use when a new invariant is identified or a bug needs a regression property.
---

# Add a property test

1. State the invariant in one sentence and link it to a requirement in `.kiro/specs/story-format/requirements.md`.
2. Reuse the story-graph generator in `packages/engine/test/`. Extend it rather than writing a second one.
3. Write the property with `fc.assert(fc.property(...))`, printing the seed on failure.
4. If it fails, keep the shrunk counterexample as a fixed example test, fix the engine, and add a note to `KIRO.md`.
5. Run the suite and confirm it stays fast.
