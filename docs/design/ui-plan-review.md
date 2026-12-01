# Review of docs/design/ui-plan.md

Reviewer: read-only, against `origin/main` 977f070 (`git show`, no build, no browser).
Verdict: **go, with the changes below.** The audit and the theme idea hold up. Four rows need a fix before the implementer starts: M1, M3, M4, M6.

## Premises that check out

- Versions exist: `@fontsource/im-fell-english` 5.3.0, `@fontsource-variable/atkinson-hyperlegible-next` 5.3.0, `shadcn` 4.23.1 (`npm view`).
- `apps/studio/components.json:3` is `radix-vega`. Its `utils` alias is `@/lib/utils`, and that file exists.
- `Editor.tsx:290-311` is the key handler. The Delete line is `:309` and uses `getElementById("delete-scene-button")`. The button is at `SceneEditor.tsx:222`.
- 17 `<Sparkles` in Studio. 21 `amber/emerald/red` classes outside `ui/`. 29 `ui/` parts. `MIN_WIDTH = 1024` at `Editor.tsx:55`. `radix-ui@^1.8.1` is already a dependency, so Menubar needs no new package. The registry URL for `radix-vega/menubar` answers 200.
- Font files are over 4 kB (latin woff2: 58 to 60 kB each), so Vite will not inline them as `data:`. `font-src 'self'` in `GAME_CSP` (`deploy-cloudflare.mjs:49`) and in `apps/studio/index.html:5` allows them.

## Findings

| # | Severity | Plan row | Problem | Fix |
|---|----------|----------|---------|-----|
| 1 | blocker | M3 (AI menu) | "Draft a scene…" and "Generate sprite…" have no editor handler. `DraftDialog` is only mounted in `Home.tsx:279` and drafts a whole story. `Editor.tsx:535-552` mounts `GenerateDialog` for a scene backdrop only (`onGenerateBackdrop`, `:381`); sprites are opened from the Cast tab. The menu would show dead items or force new wiring. | AI menu = "Generate backdrop…", "Improve this scene…", "AI settings…". Drop the other two. |
| 2 | blocker | M3 / M4 order | M3 puts "Delete scene…", "Set as start", "Play from this scene", "Improve" into the menubar. Their handlers live in `SceneEditor` (`requestDelete` at `:158`). M4, the row that lifts them, comes after M3. | Lift `requestDelete`, `setStart`, `onPlayFrom` and `onImprove` into `Editor` first, as part of M3. Then M4 only moves the buttons. |
| 3 | major | M3 | Width at 1024 px. The header already holds Projects (~100 px), title input `w-60`, save text, size meter `w-44` (`Editor.tsx:431-437`). Adding five menubar triggers (~330 px) plus Undo/Redo, Jump with Kbd and Export will overflow. The plan never measures it. The 1024 rule is invariant 8. | Add a header budget: at 1024 px the size meter shrinks to `w-24` (or moves into the status bar) and Jump loses its `Kbd`. Check with a screenshot at 1024 before moving on. |
| 4 | major | M3 | The window key handler (`Editor.tsx:290-311`) fires Delete while a menu is open (focus is not an input). With a Menubar open, Delete would open the confirm dialog behind it. Ctrl K and Ctrl Z have the same effect. | In `onKey`, return early when `target.closest('[role=menu],[role=menubar]')` and the key is Delete. Keep Ctrl K and Ctrl Z global. |
| 5 | major | M1 | The acceptance grep for `#[0-9a-f]{6}` will not come back empty. `StoryGraph.tsx:11-16` has six hex colours for node kinds, and they are the map's meaning (good/bad/secret). The plan lists `StoryGraph.tsx` only for class swaps. | Say so: map the six hexes to `var(--success)`, `var(--destructive)`, `var(--primary)` and chart tokens, or exempt `StoryGraph.tsx` in the check. Check the map for colour-only meaning (it has text labels in `KIND_LABEL`; keep them). |
| 6 | major | M4 | "Start scene becomes a plain Badge (6 px radius)". `ui/badge.tsx` uses `rounded-4xl`, a pill. The plan lets only `dialog.tsx` change in `ui/`. | Allow a token-only edit to `badge.tsx` (`rounded-md`), or pass `className="rounded-md"` at the call site. Other Badge uses (`Home.tsx:199` "AI-drafted", the "fake" badge) change too. Check them. |
| 7 | major | M6 | The landing test asserts more than the plan lists: `"Grimoire Studio</span>"` (`deploy-pages.test.ts:45`), both `alt=` strings, `src="img/<shot>"` per app, and that `href="studio/"` comes before `href="the-hollow/"` (`:46`). A hero with its own "Open the Studio" link will change which `href="studio/"` comes first; the card span could be dropped by accident. | Keep the three cards as they are. Put the hero link after the h1 only. Add the missing asserts to invariant 5 in section 7. Edit the test, not the strings. |
| 8 | major | M2 / M6 | IM Fell italic is a separate stylesheet. `import "@fontsource/im-fell-english"` loads 400 normal only. Section 3.2 promises "400 regular and italic". Plain `@fontsource/im-fell-english/400-italic.css` is needed; the landing copy list says "2 woff2", which is wrong for 3 files (IM Fell normal, italic, Atkinson). Atkinson file name is `atkinson-hyperlegible-next-latin-wght-normal.woff2`, not `…-400-…`. | Use roman only unless an italic is used somewhere. Say "copy exactly these woff2 names", and make `buildSite` throw if one is missing (the plan already says this for a missing package). |
| 9 | major | M6 | Landing weight and the 404. The landing needs only IM Fell for the h1 (60 kB). Loading Atkinson there (34 kB) adds a second font for one page of text. Relative `url(fonts/…)` also fails on nested paths, and the 404 page (`notFoundHtml`) is served at any path. | Landing: IM Fell roman + system-ui body. 404 and redirect pages: no fonts, only the colour swap. |
| 10 | major | M5 | Quiz builder card moves below the grid and becomes "horizontal". The card has `ref={quizCard}` (`Home.tsx:48,127`) for focus return after `QuizBuilderDialog` closes, and `role="button"` with a key handler. Making a "New story ▾" menu item open the same dialog changes the focus-return target: the menu closes first, so focus returns to the menu trigger, not the card. | `returnFocus` should take the opener. Keep the card as the target when the card opened it; use the menu trigger ref otherwise. Test both by keyboard. |
| 11 | major | M7 | Defaults `--gk-focus` white to accent changes the focus ring in both games and in the Studio preview. Dungeon accent is orange. The Hollow's `main.tsx:11` comment says "System font stacks only (no web fonts)" and Dungeon's `:11` the same; those comments become false. Games get +60 kB each. | Update both comments. Keep the focus change only if the contrast of the orange accent on the Dungeon stone passes 3:1. Measure it. |
| 12 | minor | M8 | "One `:focus-visible` rule": it exists already (`index.css` end: `:focus-visible { outline: 2px solid var(--ring) … }`). | Drop that half of M8. Only the reduced-motion block is new. |
| 13 | minor | M1 | The plan says the dead neutral `:root` is at `index.css:52-150`. Actual: `:root` starts at `:51`, a `.dark` block at `:86` and a second `.dark` at `:134` (the hex palette). Both exist, as the plan says, but the line range is off. | Cite `:51-131` and `:134-155`. |
| 14 | minor | M1 | `--radius` 0.625 to 0.375 rem. Button, input, menu use `rounded-md/lg/xl` (checked), so they follow. `rounded-full` appears 8 times and `rounded-4xl` once more; the `Start scene` pill is one. | Fine. List the 8 `rounded-full` as "dots only" in the PR check. |
| 15 | minor | Section 4 | "28 files import `cn` from `cn`": `grep` finds 29 `from "cn"` in `ui/`, while `Editor.tsx:28` and `SceneList.tsx:10` use `../lib/utils`. Both work. | No action. Do not "fix" the second kind. |
| 16 | minor | M9 | Contrast is a task, but the plan gives no tool. | Use the DevTools contrast picker on 3 pairs in dark; also muted-foreground on `--card` and `--popover` (the new, lighter popover). |
| 17 | minor | M9 | `docs/screenshots/studio-home.png` feeds the landing card and `tools/deploy-pages.test.ts` (`img/` copy). New shots named `theme-*` do not replace it. | Overwrite `studio-home.png` (and the two game title shots the landing uses). Under 400 kB. |

## Scope

- M1 to M9 sum to 7.65 h in the plan. With findings 1 to 4 and 10, M3 is closer to 2.5 h and M5 to 1.5 h. Realistic total: 9 to 10 h. That is one long day with no slack for the fix round.
- Move **M7 to "cut if late"** (games already look fine; it risks the boundary test, focus-ring contrast and +60 kB per game). The landing (M6) keeps gold either way.
- Move **C2 (Dungeon title overlap) up into "must"**, but fix it as `audit-pr27` finding 3 says: one shared rule, `.gk-title > :not(.gk-title__bg)`, in `packages/ui`. The plan's "app-level only" version leaves the Begin click on the backdrop. This is a real bug a judge can hit with the mouse.
- Keep M1, M2, M3, M4, M5, M6, M8, M9 as must. M8 is 10 minutes.

## Risks the plan missed

- `boundary.test.ts` word ban (`hollow|horror|quiz|dungeon|exam|ghost|torch`) scans `packages/ui/src` lines. Comments such as "Dungeon keeps stone" in `theme.css` fail it. The plan names this; also check the new `--gk-*` comments and the C2 fix.
- `shadcn add menubar` may print `@/lib/utils` imports and may rewrite `index.css`. The plan covers it. Run it in a clean tree and review the diff before M1 is committed.
- Reviews' fixes to keep: Escape in full-window preview and the frame (`Editor.tsx:574-581`), focus return (`audit-pr27` finding 4 may still be open; check before touching the dialog), `data-testid`s in `Home.tsx:127,290`, `Editor.tsx:431,435,515`, `StoryGraph.tsx:150`, `ValidatorPanel.tsx:16,34`, `DraftDialog.tsx:203`.
- `?ai=fake` label: the AI-settings item keeps `aria-label` text. A Menubar item has no `aria-label` by default; use visible text "AI settings… (fake AI on)".
- Touch: Menubar triggers are about 32 px high. Studio needs 24 px (Vercel rule the plan cites). Fine on desktop. The 44 px rule is for games only.

## Still looks generic to a design judge

- Gold on blue-black with a serif is the standard "dark fantasy app" look. The plan's one bold element is the IM Fell h1. Add one more that is specific to grimoires: a page-edge detail on the landing hero (a ruled paper strip, or a drop cap on the one sentence), not a gradient or glow.
- Three equal cards on the landing stay (M6 keeps them). Make the Studio card larger (full width, screenshot beside text) and the two games smaller under it. That fixes V2 and V3 together and costs 15 minutes.
- Studio home: the 3-column card grid of 6 starters is still a card grid. A cover colour or glyph per template (from tokens, no emoji) would make them read as books, not tiles.
- Screenshots in the README and Devpost matter more than the CSS. M9 shots are the judge's first view; do the landing and the editor at 1440 first.

## Keep as is

- Audit table V1 to V18, and the "what already works" list.
- Ink-and-candle palette direction, OKLCH tokens, success/warning tokens that fix the amber clash (V14).
- Not adding sidebar, breadcrumb, navigation-menu or a style switch.
- Order M1, M2, M8 first, then the editor, then the landing. Commit after each row.
- Section 6 file ownership and the CSP-unchanged rule.
- Menu map idea (File / Edit / Scene / AI / View), "…" on dialog items, destructive Delete variant, only real shortcuts shown.

Not checked: browser behaviour, contrast values, Safari/Firefox, whether `shadcn add menubar` output compiles, the rest of the plan's section 9.
