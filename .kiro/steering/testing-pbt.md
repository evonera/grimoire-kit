---
inclusion: fileMatch
fileMatchPattern: "**/*.test.ts"
---

# Testing and property-based tests

- Runner: Vitest. Property testing: fast-check.
- Prefer properties over examples for engine behaviour. The seven properties in the design spec are mandatory.
- Generators build stories that are valid by construction, plus a mutator that injects exactly one known defect so each validator rule can be shown to fire.
- Print the seed on failure and keep failing seeds as regression examples in the test file.
- Keep runs fast: 100 runs per property locally, more in CI only if time allows.
- Whenever a property finds a real bug, add a one-paragraph note to `KIRO.md` (what failed, what the shrunk example was, how it was fixed). This is evidence for the hackathon write-up.
