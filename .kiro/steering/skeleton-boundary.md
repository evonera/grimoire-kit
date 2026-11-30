---
inclusion: fileMatch
fileMatchPattern: ["packages/engine/**", "packages/ui/**"]
---

# Skeleton boundary

`packages/engine` and `packages/ui` are the skeleton. Both apps (The Hollow, Exam Dungeon) and any third app sit on top of it.

- No genre words in `packages/engine/src` or `packages/ui/src`: hollow, horror, quiz, dungeon, exam, ghost, torch (any case). That covers code, comments, CSS and test fixtures under `src`.
- App looks and feel come in through theme variables, a `renderHud` slot and story data, never through an `if (app === ...)` branch.
- If an app needs something the skeleton lacks, add a generic slot or option to the skeleton. Do not fork or special-case.
- Enforced by `tools/boundary.test.ts` (runs with `pnpm test`). It reports file and line.
