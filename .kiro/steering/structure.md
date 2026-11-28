---
inclusion: always
---

# Repository structure

- `packages/engine/` is the skeleton's heart: pure TypeScript, zero runtime dependencies, runs in Node and the browser.
- `packages/ui/` is the React shell (dialogue box, choices, history, settings, audio wrapper, story map, warp panel).
- `apps/the-hollow/` and `apps/exam-dungeon/` are the two apps. They depend on `packages/*` and never copy code from them.
- `tools/` holds Node scripts: `validate.mjs`, `gen-assets.mjs`, and optionally `mcp-validator.mjs`.
- `.kiro/` is committed. Never add it to `.gitignore`.
- Specs come before code: check `.kiro/specs/` before changing engine behaviour, and update the spec in the same change.
