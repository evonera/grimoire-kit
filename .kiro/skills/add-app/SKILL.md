---
name: add-app
description: Create a new app on the Grimoire skeleton in apps/<name> with a story, theme tokens and deploy config. Use when asked to build a third app or a new story-driven tool.
---

# Add an app in about ten minutes

1. Copy `apps/the-hollow` to `apps/<name>` (config files only; never copy code from `packages/`).
2. Replace `story.json` with the new story. Start from the schema and keep it valid (`pnpm validate`).
3. Edit the theme tokens (colours, fonts, `fx` mappings) in the app's theme file.
4. Add or generate assets and register them under `assets` in the story.
5. Add the app to the workspace scripts and run `pnpm dev --filter <name>`.
6. Confirm the app imports from `packages/engine` and `packages/ui` only.
7. Record the steps and timing in `KIRO.md`; they double as the README walkthrough and the video timelapse script.
