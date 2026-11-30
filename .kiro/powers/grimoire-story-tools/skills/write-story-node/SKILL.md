---
name: write-story-node
description: Draft new story nodes in the Grimoire story JSON format from a short outline. Use when asked to write, extend or revise story content for any app.
---

# Write story nodes

## Steps

1. Read `packages/engine/schema/story.schema.json` and the example `apps/the-hollow/story.json`.
2. Ask for (or infer) the outline: location, who speaks, the choice, and where each branch leads.
3. Write nodes with `lines`, an optional `scene`, and exactly one exit (`choices`, `next` or `ending`).
4. Declare any new variable, speaker or asset key in the top-level sections.
5. Keep at least one unconditional choice on every node.
6. Run `pnpm validate` and fix every error before presenting the result.

## Style

- Short lines, concrete images, no more than two or three lines per node.
- Choices read as actions ("Open the window"), not labels ("Option A").
- Endings have a `title` and a `kind` (good, bad, neutral or secret).

## References

- `references/story-json-rules.md`: the project steering rules for story JSON.
- With the `grimoire-validator` MCP server connected, call `validate_story` instead of running `pnpm validate`.
