# UX, design and accessibility audit: PR #29 (ui-theme, "Ink and candle")

Auditor: Opus 5.5, report only. Head `a965426` in a detached worktree, built with `node tools/deploy-cloudflare.mjs --dry-run --keep`, served by a small Node server that applies `_headers` (CSP per path, `! Name` detach). Compared in ego-browser against the live old site [grimoire-kit.pages.dev](https://grimoire-kit.pages.dev) at 1440, 1024 and 390 px. No real API key was used. This report does not repeat `review-pr29-code.md`.

## Verdict: merge after the 3 majors (about 1 hour)

The PR fixes most of what looked generated. The landing now has a real hero, one gold accent and a printed display face. The Studio lost Inter, the sparkle eyebrow, the caps label and the 9-button header. Menus are correct by keyboard. Contrast passes everywhere I measured. There were 0 CSP violations on any page.

What still reads as generated: the template cards use a coloured left stripe, and each card says its genre twice. The display face is faux-bolded at 16 px. The two games still use other title faces, so the three apps do not yet read as one product.

| Design score | Old (live) | New (PR #29) |
|---|---|---|
| Out of 10 | 4 | 6.5 |
| Why | Stock dark shadcn: violet and gold, Inter, card grid, button rows. | It has its own voice (IM Fell, candle gold, drop cap, menubar). Small-size type and the card stripes still look like a template. |

## V1-V18 (plan section 2)

| # | Status | Evidence (browser) |
|---|---|---|
| V1 violet | fixed | Landing link/tag colours are gold or foreground; no `#c9a6ff`. |
| V2 no hero | fixed | IM Fell h1 72 px, one sentence, "Open the Studio" + "Play The Hollow". At 1440 the right 40% of the hero is empty, which is fine. |
| V3 card heights | fixed | Studio card is full width, and the two game cards are equal. |
| V4 one stray serif | fixed | Serif is now the h1, the card titles and the drop cap. |
| V5 sparkle eyebrow | fixed | Gone. |
| V6 17 sparkles | fixed | 2 on the home page (AI card and button), was 4. |
| V7 ALL CAPS label | fixed | 0 `text-transform: uppercase` on home. |
| V8 empty grid slot | fixed | 3 x 2 starters plus a full-width Quiz builder card. |
| V9 6 sizes, Inter | fixed | Home sizes: 12, 14, 16, 18, 36 px. Fonts: IM Fell + Atkinson only. |
| V10 10 radii | fixed | 4.8, 6, 8.4 px (+ half-rounded split buttons). No 26 px pill. |
| V11 9 equal controls, Export twice | partly | Menubar is in. Export is still both in File and as the header button. |
| V12 thin File menu | fixed | 3 items, no wrapping. |
| V13 scene buttons wrap | fixed | One row at 1440 and 1024. The layout is odd, see finding 6. |
| V14 two yellows | partly | Ember warning (hue 55) sits beside gold Export. On the dark ground the guidance box still reads as "another gold". |
| V15 dead palette | fixed | (code review confirmed; no visual sign of the old set) |
| V16 no reduced motion | fixed | Menu `enter 0.1s` -> `1e-05s`; landing hero `rise 0.4s` -> `none`. |
| V17 Dungeon title on art | partly | Art is dimmed behind the text and Begin is clear. The title still sits across the circuit panel at 1440 and 390. |
| V18 three brands | partly | Landing and Studio use IM Fell. The Hollow title is Baskerville, Exam Dungeon's is Palatino. M7 was cut. |

## Findings

| # | Sev | Where | Problem | Fix |
|---|---|---|---|---|
| 1 | major | `ui/card.tsx:40`, `ui/sheet.tsx:114`, `ui/alert-dialog.tsx:126` | `font-heading` + `font-medium` at 16-18 px. IM Fell ships only weight 400, so Chrome fakes a bold. "Lines", "Look and sound", "What happens next", "Blank", "Mystery", "Problems" and "Delete scene?" look smeared. This is the most "generated" thing left on the editor screen. | Use `font-normal` and `text-lg` or larger for IM Fell. Or use Atkinson semibold for titles under 20 px, and keep IM Fell for h1, dialog titles and landing card titles. |
| 2 | major | Studio home template cards (`Home.tsx:357` `border-l-4`) | A coloured left stripe on every card is the stock "AI dashboard card" tell. Each card also says its genre twice: "Mystery" badge, then "Mystery" title ("Romance/Romance", "Adventure/Adventure"). | Drop `border-l-4`. Carry the colour in the cover art only. Show the badge only when it differs from the title (Blank, Sci-fi, Study quiz), or drop the badge and keep "13 scenes". |
| 3 | major | Games vs Studio (V18) | Three title faces for one product. The landing cards put "THE HOLLOW" (Baskerville) and "EXAM DUNGEON" (Palatino) right under the IM Fell h1, and a judge sees the mismatch in one glance. | Do the font half of M7: import `@fontsource/im-fell-english` in both games and set `--gk-font-display`. Skip the focus-ring change. Recapture the 2 landing shots. |
| 4 | minor | Scene delete confirm (`Confirm.tsx:35`, unchanged by the PR) | The ⋯ menu Delete is wax red (`oklch(0.68 0.17 25)`), but the confirm button "Delete scene" is gold primary (`oklch(0.8 0.13 82)`). The colour you are trained to click is now the one that destroys. | Let `confirm()` take `destructive: true` and use `variant="destructive"` on `AlertDialogAction`. |
| 5 | minor | Editor File menu | "Export story.json" is in File and is also the header's primary button (V11 half done). | Keep both only if intended; the plan said remove one. Recommend keeping it in File, since menus should be complete, and say so in the plan. |
| 6 | minor | Scene panel, 1440 and 1024 | "Start scene" badge floats right of the id input (at 1024 it drops below it). The action row is right-aligned on its own line, leaving an empty band on the left. Neither lines up with anything. | Put the badge in the "Scene id" label row. Left-align Play / Insert / ⋯ under the input, or put them on the input's row at ≥1280. |
| 7 | minor | Look and sound | "Backdrop" field sits about 18 px higher than "Music" and "Sound effect" (the Generate button stacks under it). | Align the three label rows to the top; move "Generate with AI" below the grid or to its own row. |
| 8 | minor | Landing Studio card, 1440/1024 | The screenshot is cut through the "Quiz builder" line at the bottom edge. The text column is centred in a 400 px empty panel. | Crop the shot above the Quiz card (or use an editor shot, the stronger image). Top-align the title and text and add the "Open the Studio" link there. |
| 9 | minor | Problems Sheet (1024) | Titled "Problems", it lists 13 guidance scenes and then says "No problems found." This reads as a contradiction. | Say "No errors." or hide the line when guidance exists. |
| 10 | nit | Landing hero | A 1 px left rule runs down the hero, so it reads like a blockquote. | Remove it, or use the ruled-paper detail the plan review suggested. |
| 11 | nit | Studio home at 390 | "New story" sits bottom-right beside a 6-line paragraph. | Stack it under the paragraph below `sm`. |
| 12 | nit | Live preview at 1024 | The player's Settings icon wraps to a second row. This also happens on the old site (not a regression). | `flex-wrap: nowrap` with smaller gaps under 1100 px. |

## Keyboard and menus (1440 unless noted)

| Check | Result |
|---|---|
| Tab order | Projects, title, File (one stop, roving), size, Jump, Export, Add, search, scene rows. Disabled Undo/Redo are skipped. Pass. |
| Menubar | Enter opens File and focuses its first item. Right arrow walks File, Edit, Scene, AI, View. Esc closes it and focus returns to the trigger. Pass. |
| Menu items | File: Import…, Export, Back to projects. Edit: Undo Ctrl Z, Redo Shift Ctrl Z, Jump to scene… Ctrl K. Scene: Add, Insert structure ▸, Play, Set as start (disabled on start scene), Delete scene… Del (destructive). AI: Generate backdrop…, Improve this scene…, AI settings…. View: Map fills window, Full window preview, Restart. "…" only on items that open a dialog. Pass. |
| Delete key with a menu open | Menubar Scene menu open + Delete: no dialog. ⋯ menu open + Delete: no dialog. Pass. |
| Delete key on a selected scene | Opens "Delete scene "desk"?" with focus on Cancel. Esc closes it and focus returns to the scene row. Pass. |
| ⋯ menu | Set as start, Improve with AI…, Delete scene… (red). Esc returns focus to ⋯. Pass. |
| Right-click / Shift+F10 / ContextMenu key | Same 4 items as ⋯ plus Play. Esc returns focus to the row. Pass. |
| New story ▾ | From a starter ▸ (6), From an example ▸, Quiz builder…, Draft with AI…, Import…. Arrows open the sub-menu. Esc closes it and the button has a visible ring. Quiz builder opened from the menu returns focus to "New story". Pass. |
| AI split button | "AI options" chevron is labelled. It holds AI settings… and Use fake AI (no key). Esc returns focus. Pass (relabel ruling is the conductor's). |
| Hover card (map) | Shows id, first line, "Goes on to study". Pass. |
| Size Popover | Opens on click, explains 4 MB / 8 MB. Esc returns focus to the meter. Pass. |
| Problems Sheet (1024) | Labelled "Problems". Focus moves in; Esc returns it to the trigger. Pass. |
| Old actions reachable | Old header (Undo, Redo, Jump, AI settings, File: Import/Export, Export) and old scene row (Start, Play, Insert, Improve, Delete) are all reachable. Pass. |
| PR #27 fixes | "Play full window" + Esc closes it and focus returns to the button. Pass. View > Full window preview + Esc returns focus to "Play full window", not View (same as code review #2). |
| 1024 px editor | Header fits (`scrollWidth` 1024, 56 px tall), nothing clipped, all three panes usable. |

## Contrast (computed colour -> sRGB by canvas, WCAG 2 ratio, dark theme)

| Pair | Ratio | Target |
|---|---|---|
| foreground / background | 15.55 | 7 |
| muted-foreground / background, card, popover | 7.72, 7.21, 6.84 | 4.5 |
| primary-foreground / primary | 9.81 | 4.5 |
| success on success/10 over card ("Ready to play" measured 7.70) | 7.08 | 4.5 |
| warning on warning/5 over card (guidance title 8.31, field hint 8.29) | 7.71 | 4.5 |
| destructive / background, popover (menu Delete 5.45) | 6.14, 5.45 | 4.5 |
| ring / background | 10.14 | 3 |
| Dungeon focus ring (2 px orange, 2 px offset) on stone | 6.27 | 3 |
| Dungeon tagline, Begin, footer | 13.7, 6.12, 8.64 | 4.5 |
| Landing body, primary button, footer link | 7.72, 9.81, 10.14 | 4.5 |

All pass. The disabled menu item reads 14.68 because the method ignores `opacity`. Its real contrast is lower, which is allowed for disabled items.

## Other checks

- CSP: a `securitypolicyviolation` listener was injected before load on the landing page, Studio home, editor, The Hollow (after Begin) and Exam Dungeon (after Begin), with normal and reduced motion. 0 violations on each.
- Fonts come from self only. Landing: `fonts/im-fell-english-latin-400-normal.woff2`. Studio: Atkinson and IM Fell from `studio/assets/`. Games load no web fonts.
- Reduced motion (CDP `prefers-reduced-motion: reduce`): menus get a near-zero duration and the landing hero animation is `none`.

## How

ego-browser on CDP, viewports set with `Emulation.setDeviceMetricsOverride`, keyboard driven with real key events. `document.activeElement` was read after each step and confirmed with a screenshot when it looked stale. Screenshots and scripts were in scratch and are deleted. The old site was always the live Cloudflare deploy.

## Not checked

- CSP inside the sandboxed preview iframe (opaque origin, so the listener cannot be read). The parent page saw none.
- Safari, Firefox, touch, screen readers (only the a11y tree and labels were checked), and light theme.
- AI dialogs past opening (no key; fake mode not exercised end to end).
- Game play past the first scene, and the 390 px editor (below the 1024 px floor by design).
