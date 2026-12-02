---
inclusion: fileMatch
fileMatchPattern: "**/story*.json"
---

# Writing story JSON

- Follow `packages/engine/schema/story.schema.json`. Start each file with its `$schema` line.
- Every node needs `lines` and exactly one exit: `choices`, `next`, or `ending`.
- At least one choice per node must have no `if`. Never leave a player with zero options.
- Retry loops are allowed (a wrong answer may return to the same node), but every node must still be able to reach an ending.
- Use structured conditions, never strings: `{"var": "sanity", "op": ">=", "value": 3}`.
- Use `add` for relative changes and `set` for absolute ones. Never `set` a constant.
- Declare every variable, speaker and asset key before using it.
- Text may interpolate variables as `{sanity}`; the variable must be declared.
- `meta.theme` is optional: a free-text label, or an object with `preset` (`ink`, `midnight`, `ember`, `parchment`, `paper`), `bg`, `text`, `accent` (`#rrggbb`, six digits) and `font` (`sans`, `serif`, `book`, `mono`). Text on the background needs a 4.5:1 contrast ratio, or the validator reports E012.
- `meta.hud` is optional: up to 6 bars `{"label", "var", "max", "color"?}`. `var` must be a declared number variable, or the validator reports E013.
- Keep lines short (under about 25 words) so they read well in a dialogue box.
- After editing, run `pnpm validate` and fix every error before moving on.
