# Review 1: Grimoire Kit vs Skeleton Crew rules

Ran: `pnpm install`, `pnpm test` (115/115 pass), `node tools/validate.mjs` on both stories (0 errors, 0 warnings), `npx vite build` in both apps (OK, ~80 kB gzip JS each). Not run: dev servers in a browser (no browser tool; sandbox blocked a background server), so UI findings come from reading code and built CSS. Browser-only claims are marked "unverified".

## BLOCKERS

1. **Tailwind is not installed, but the UI shell is written in Tailwind classes.** `packages/ui/src/*.tsx` use `flex`, `max-w-3xl`, `absolute inset-0`, `rounded-lg`, `p-4`, `size-full`. No tailwind dependency or config exists (`grep -ri tailwind` only hits README/PLAN). Built CSS is 0.97 kB (just `theme.css`). Layout, background layer and panels are likely unstyled (scene `div` not absolute, image not cover). Fix: add `tailwindcss` + `@tailwindcss/vite` to both apps with `@import "tailwindcss"` and `@source` for `packages/ui`, or replace classes with plain CSS in `theme.css` (the second keeps "zero deps" honest). 45-60 min. Verify in a browser first.
2. **No art or audio files exist, and README claims they do.** `story.json` registers `assets/img/bg_*.webp`, music and sfx, but no `public/` or `assets/` dir exists in either app, and `tools/gen-assets.mjs` (README layout and AI-asset section) does not exist. Result: blank backgrounds and 404s in the demo, and the AI-asset disclosure describes files that are not there. Fix: generate the assets and commit them, or delete the claims. Budget 90-120 min for 9 hollow images + 4 dungeon images + sfx; 10 min to correct README if skipped.
3. **Ending is a dead end.** `GrimoirePlayer.tsx` hides the whole toolbar when `ending` is set (`{!ending && ...}`), and the ending panel has only a title. No "Play again", no Back, no Load, no map. The Hollow's selling point is 7 endings, and the video cannot show a second one without a page reload. Fix: add a "Play again" (`engine.start({nodeId: story.start})`) and "Back" on the ending panel. 15 min.
4. **Nothing is deployed and no live URLs.** Rules require working apps judges can open. No deploy config or workflow (`ci.yml` only tests). Fix: GitHub Pages or Cloudflare Pages for both apps (set Vite `base`, `assetBase`). 30-45 min.

## HIGH

5. **Kiro depth has gaps judges will ask about.** No custom agent (`.kiro/agents` absent), no power (`.kiro/powers` absent), MCP: Context7 is configured but there is no evidence of use, and `grimoire-validator` is `disabled: true` pointing to `tools/mcp-validator.mjs`, which does not exist. Fix: add one `.kiro/agents/story-writer.json` agent, make the validator MCP real (stdio, ~60 lines), write one power or drop the claim; log each in `KIRO.md`. 90 min.
6. **Hook is plausible but unproven.** `.kiro/hooks/validate-story.kiro.hook` uses `fileEdited` + `runCommand`, matching Kiro's hook shape. It validates every story (`pnpm validate`), not the saved one, and `KIRO.md` has no evidence it ever fired. Fix: trigger it once in Kiro IDE, screenshot the output, log it. 10 min.
7. **Exam Dungeon looks like a re-skinned Hollow.** Same layout, only 7 CSS variables plus 25 lines of `dungeon.css`. No HUD (torch/score/keys appear only as a text line, and `KIRO.md` says "Skipped: HUD"), no art, ending title bakes in "20 rooms". Fix: expose `engine.state.vars` via a `renderHud` prop on `GrimoirePlayer` (`useEngine` already returns `vars`; it is not passed on), show torch bar in dungeon. 45 min. This also makes the skeleton claim stronger (app-specific slot, no fork).
8. **Third-app claim ("~10 minutes") fails as written.** README step 4 "mount the `packages/ui` shell and pass your story and a theme config" gives no snippet. Missing steps: `package.json`, `index.html`, `vite.config.ts`, `tsconfig`, `main.tsx`, `pnpm install` to link the workspace, `assetBase`, and `$schema` path. The `add-app` skill says "copy `apps/the-hollow`", which is better but is not in the README. `pnpm validate` takes no args in README but takes paths in practice (`tools/validate.mjs` globbing worked only via shell). Fix: add `pnpm create-app <name>` script or a copy-paste block in README; time it. 30 min.
9. **Keyboard and accessibility are thin.** Only the dialogue div handles Enter/Space (and only to finish the reveal, not advance). No global key to advance or choose (1-9), no focus move to choices on arrival, `role="menu"` without arrow-key handling (wrong ARIA for plain buttons), no `aria-live` for new lines, typewriter ignores `prefers-reduced-motion`. Fix: `aria-live="polite"` on the dialogue, Space/Enter = next, number keys = choice, use `role="group"`, honour reduced motion. 40 min.
10. **README asserts things that are false or unproven:** Tailwind as a dependency; `tools/gen-assets.mjs`; "deployed". Disclosure mistakes can hurt under the rules. Fix with item 2. 10 min.

## MEDIUM

11. **Load skips a line.** `SaveSlots` calls `engine.load(snap)` then `onLoad` -> `step()`. A snapshot already has `lineIndex` past the line shown, so the saved line is not redisplayed and the UI `history` log is not reset (still shows lines from the old branch). Unverified in browser. Fix: re-render from the snapshot (rewind lineIndex by 1 on load, reset log). 20 min.
12. **Rollback and log can drift.** `rollback` pops 1 engine-history entry, then `runUntilVisible`, but trims only one entry from the UI log. History entries are per node entry, so one "Back" can move to a node start while the log removes one line. Unverified. Fix: rebuild log from engine state, or test it. 30 min.
13. **Settings are not persisted.** Mute, text speed and skip are `useState` in `GrimoirePlayer`; reload resets. Spec lists mute persistence. Fix: `localStorage` for those three. 10 min.
14. **Skip is a toggle plus a button that do different things, and auto-skip fires on 300 ms timers** that continue after unmount/panel changes (`setTimeout` not cleaned in `onRevealDone`). Fix: one skip behaviour, clear the timer. 15 min.
15. **Audio:** music src compare `el.src !== musicSrc` mixes absolute and relative URLs, so same track may restart on every scene; sfx cannot overlap; no autoplay unlock UI so first music may never start. 20 min.
16. **Mobile:** toolbar has 6 buttons plus 6 save buttons in one wrapping row with 12 px text, likely tall and crowding on phones (unverified). Move save slots into a panel. 20 min.
17. **Spec/steering coverage:** specs are real (32/33 tasks ticked, one open optional task 9.3, which is the MCP validator). `KIRO.md` write-up is a log, not the narrative judges need; the "judge-question checklist" is all unchecked. 30 min.

## LOW

18. `StoryMap` warp is available in production builds; fine as a feature, but spoils the story. Hide behind a prop for The Hollow? 5 min.
19. `exam-dungeon/package.json` `compile` has no test for questions beyond 4 tests; `{` escape uses U+2060, an engine escape syntax would be cleaner (noted by the worker). 30 min.
20. `.gitignore` ignores `apps/exam-dungeon/dist` only; `apps/the-hollow/dist` is covered by `dist/`. Redundant line. 1 min.
21. CI branches list `engine-core` (stale). 1 min. CI does not typecheck or build the apps. 10 min.
22. Both `index.html` titles are bare; no favicon/OG image for sharing. 10 min.
23. License: MIT file present at root; GitHub should detect it. Confirm About shows "MIT" and set repo description and topics. 2 min.

## WHAT IS STRONG

- Skeleton boundary is clean: `grep` for hollow/horror/quiz/dungeon/exam/ghost in `packages/engine/src` and `packages/ui/src` returns nothing. Both apps import `@grimoire/engine` and `@grimoire/ui` via `workspace:*`, with only `main.tsx`, theme tokens, story and (dungeon) a compiler of their own. `fx` names are opaque strings that apps map to CSS (`gk-fx-torchflicker`).
- Engine: zero runtime deps, 115 tests, 7 property tests, validator E001-E011 / W001-W003, a real PBT bug story (`cloneSnapshot` dropped `ended`) plus the exponential history blow-up found and fixed with a test. `/node` entry keeps `node:fs` out of browser bundles.
- Two genuinely different generation paths: hand-written 27-node story with 7 endings vs 20 questions compiled to 45 nodes. This is the strongest "versatility" evidence.
- `.kiro/` is committed and not ignored (explicit warning in `.gitignore`); 4 steering files with `inclusion` modes, 4 skills, a real spec with nearly all tasks ticked.
- Demo-friendly: story map warp, text speed, rollback, save slots, theme switch by variables. Under 3 minutes, show: validator catching a broken edge, the hook, `pnpm test` PBT shrink, The Hollow low-sanity glitch, then Dungeon wrong-answer torch loss, then the 10-minute third-app timelapse. Will not demo well: anything relying on art/sound until items 1-2 are fixed, and the ending screen (item 3).

Counts: 4 BLOCKER, 6 HIGH, 7 MEDIUM, 6 LOW.
