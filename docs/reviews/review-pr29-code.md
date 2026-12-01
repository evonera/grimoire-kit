# Code review: PR #29 (ui-theme, "Ink and candle")

Reviewer: read-only, detached worktree at head `a965426`. Spec: `docs/design/ui-plan-review.md` (wins) and `ui-plan.md` sections 6, 7, 8.
Method: addyosmani `code-review-and-quality` axes (correctness, readability, architecture, security, performance) and the Anthropic `code-review` pass (diff-only bugs, project-rule fit, no style nits a linter finds).

## Verdict: approve with small changes

0 blockers, 2 major, 5 minor, 3 nits. All seven commands pass. Every invariant in plan section 7 holds. The two majors are a lost test hook at 1024-1279 px and a menu focus-return gap. Neither breaks a shipped test. Browser behaviour was not run (see "Not checked").

## Bar checks (plan 6, 7, 8)

| Check | Result |
|---|---|
| Files outside section 6 | None of substance. Extra: `apps/studio/src/lib/keys.ts` and `test/keys.test.ts` (new; the plan allows only "the M4 delete hook" in `lib/`, and this is that hook). `docs/design/*` and non-`theme-*` screenshots (the two game title shots, `studio-home.png`) match M9. |
| Engine untouched, zero-dep | Yes. `git diff --stat` for `packages/engine` is empty. Preflight: "no runtime dependencies" PASS. |
| `packages/ui` | Only `theme.css` values. No `package.json` change. No genre words (boundary test and preflight PASS). Comment on `--gk-focus` is generic. |
| CSP | `tools/deploy-cloudflare.mjs` and every `apps/*/index.html` are unchanged. Fonts are `font-src 'self'` files in `dist/assets/*.woff2` (3 files) and `fonts/` on the landing page. |
| Dependencies | Studio adds exactly `@fontsource/im-fell-english` 5.3.0 and `@fontsource-variable/atkinson-hyperlegible-next` 5.3.0 (exact pins). Inter removed from `package.json` and the lockfile. No new `@radix-ui/*`; the new `ui/*` files import from `radix-ui`. |
| `data-testid` (inv. 4) | `quiz-builder`, `save-state`, `size-state` + `data-state`, `story-graph`, `validator-state`, `guidance`, `template-*` all still present. `preview-box` and `draft-summary` files untouched. One meaning change: finding 1. |
| Boundary / jump tests (inv. 5) | Pass. "Reload" and "Back to projects" labels kept. `CommandDialog` kept. |
| Lifted handlers | `requestDelete`, `setStart`, `improve`, `playFrom` now live in `Editor.tsx:251-284` and are used by the menubar, the ⋯ menu, the context menu and the Delete key. Bodies match the old `SceneEditor` code. The old `getElementById("delete-scene-button")` is gone with its button. |
| Delete guard | `inMenu(e.target)` (`lib/keys.ts`) is wired at `Editor.tsx:345`. The helper has a unit test. The wiring has none (finding 6). |
| PR #27 fixes | Intact. `PreviewFrame.tsx:27` checks `e.source`, `e.origin === "null"` and the message type. `protocol.ts:24` unchanged. `fullBtn` focus return at `Editor.tsx:719` unchanged. Fake requests still `release(!fake)` (`ai/client.ts:121`). The AI dialogs only had colour class swaps. |
| Landing test | Old asserts untouched (`Grimoire Studio</span>`, both `alt=`, `src="img/…"`, `studio/` before `the-hollow/`). Three new tests: font assert, 404/redirect have no fonts, exact copy plus throw when missing. |
| Fonts | `LANDING_FONTS` names the single file. `copyFonts` throws "Run pnpm install first" when it is missing, and is called from `buildSite`. Landing uses IM Fell only; 404 and redirect have no fonts (review finding 9 applied). |
| Hard-coded colours | None in Studio components outside `ui/`. The remaining hexes are speaker colours in story data (`CastTab`, `templates/*`, `castPresets`, `ai/fake`, `quiz`), which are content, not theme. `StoryGraph` hexes became tokens; the `KIND_LABEL` text stays. |
| shadcn files | `cn` imported from `"cn"` in all five new files, same as the old ones. `index.css` tokens are the M1 set (no clobber); the old `.dark` hex block is removed. One import differs: finding 4. |
| Menu item sources | ⋯ menu and right-click menu share `sceneActions` through `SceneActions.tsx`. The Scene menubar menu re-lists the same actions by hand: finding 5. |

## Findings

| # | Sev | Where | Problem | Fix |
|---|---|---|---|---|
| 1 | major | `ValidatorPanel.tsx:90` (`compact`), `Editor.tsx:666` | Below 1280 px (which includes the supported 1024 px floor) the problem list, and the `data-testid="guidance"` block inside it, render only after the Sheet opens. The testid exists at 1280 and up and is absent otherwise, so a hook or a judge's script that looks for it at 1024-1279 finds nothing. Invariant 4 says "same meaning". The 1 error / N guidance count is also only in the button label. | Render a small always-mounted `data-testid="guidance"` summary (count only) outside the Sheet, or keep the guidance block in the panel and move only the diagnostics list into the Sheet. |
| 2 | major | `Home.tsx:177`, `Editor.tsx` menubar "Full window preview" | "Use fake AI (no key)" does `location.search = "?ai=fake"`, a reload that drops unsaved Home state. It also puts a fake mode that has no production use in the judge-facing UI. It is in plan row M5 (line 218), so it is built to spec, but the plan review never checked it. The PR #23 audit found `?ai=fake` harmless as a hidden URL, not as a labelled menu entry. Also, "Full window preview" from the menubar returns focus to `fullBtn` (a different place on the page), not to the menu trigger. If `fullBtn` is unmounted (map wide mode), focus is lost. | Owner call on the fake item: keep or drop. For focus: when the opener is the menubar, focus the "View" trigger; `fullBtn.current?.focus()` should fall back to `document.body` safely. |
| 3 | minor | `Editor.tsx:588` | The size meter is a `<div data-testid="size-state">` inside a `<button>`. `div` inside `button` is invalid HTML (phrasing only). Works in React, but validators and some AT complain. | Use `<span className="flex …">`. |
| 4 | minor | `ui/sheet.tsx:5` | `import { Button } from "@/components/ui/button"`. Siblings use `"./button"`. The alias resolves (`tsconfig` paths) so it builds, but it is the only `@/` import in the repo. | `from "./button"`. |
| 5 | minor | `Editor.tsx:520-541` | The menubar Scene menu repeats "Play from this scene", "Set as start scene", "Delete scene…" and the Del shortcut by hand, next to `sceneActions` (`:276-281`). Labels already differ in the AI menu ("Improve this scene…" vs "Improve with AI…"). Two lists will drift. | Build the Scene menu rows from `sceneActions(current)`. |
| 6 | minor | `Editor.tsx:251-282, 325-348` | The lifted handlers and the Delete wiring have no test. Only `inMenu` is unit-tested. The plan said "check by hand". A regression (Delete firing behind a menu) would not be caught. | One jsdom test: render `Editor`, open the Scene menu, fire `keydown Delete` on the menu, expect no dialog. If heavy, say untested in the PR. |
| 7 | minor | `StoryGraph.tsx:199-201` | `SceneContextMenu` (asChild) wraps `PeekNode`, a plain function component. The trigger's ref and handlers arrive as React 19 props and are forwarded by `{...props}` through `HoverCardTrigger` into `Node`'s `...rest`. It works in React 19 only because `ref` is a prop; the types (`NodeProps`) do not show it. A React downgrade or a refactor of `PeekNode` breaks right-click silently. The hover card also appears on focus, so every click on a node opens it. | Add a one-line comment naming the React 19 dependency. Keep as is otherwise. |
| 8 | nit | `StoryGraph.tsx` | The old SVG `<title>` tooltip is gone; the node name now lives only in `aria-label` and the hover card. The card is `pointer-events-none` and not announced to screen readers. | Nothing needed if the `aria-label` is enough; note it. |
| 9 | nit | `tools/deploy-pages.mjs:92` | `<meta name="theme-color" content="#11131e">` is a hex while the page uses OKLCH. `theme-color` cannot take `oklch()` in all browsers, so the hex is right. | Add a short comment. |
| 10 | nit | `Editor.tsx:547`, `ValidatorPanel.tsx:80` | Contrast of `text-success` on `bg-success/10` and `text-warning` on `bg-warning/5` is computed by the author, not measured with a tool (the author says so). | Spot check in DevTools before deploy. |

## Commands (head `a965426`, worktree, run one at a time)

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | OK (lockfile in sync) |
| `pnpm typecheck` | exit 0 |
| `pnpm test` | 25 files, 343 tests pass; tools: 7 files, 49 tests pass |
| `pnpm validate` | both stories valid, 0 errors, 0 warnings |
| `pnpm build:apps` | exit 0; Studio emits 3 woff2 files (IM Fell 400 latin, Atkinson latin and latin-ext) |
| `node tools/preflight.mjs` | 12 PASS, 0 WARN, 0 FAIL (live URL checks are against the old site) |
| `node tools/deploy-cloudflare.mjs --dry-run --keep` | 57 files, 3.86 MB; wrangler not called; staging kept in scratch |

## Not checked

Browser behaviour (menus, Sheet, hover card, 1024 px header fit, Escape in the preview, focus return); Safari and Firefox; OKLCH contrast values; touch input. I judged the "Del" shortcut hint and the 1280 px sheet breakpoint from code only.
