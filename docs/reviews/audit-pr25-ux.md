# UX and security audit: PR #25 (studio-templates), head 4dfc2a9

Independent auditor (wrote none of this code). Report only, uncommitted. Run on 2026-12-01: detached worktree at `4dfc2a9`, `node tools/deploy-cloudflare.mjs --dry-run --keep`, served by `npx wrangler pages dev <staging> --ip 127.0.0.1` with the real `_headers`. Browser: ego-browser, default profile, one tab. axe-core 4.x from a local copy. Screenshots were in the scratch folder (removed with it).

## VERDICT

**Ship after 3 small fixes (about 1 hour).** The starters, snippets, quiz builder and CSV import work, read well and stay inert to pasted HTML. Home to "playing my own edited Mystery" takes under a minute. Two things will look broken to a judge in the first 5 minutes: (1) bracket guidance shows to the player as `[Search the desk]` and `[DETECTIVE NAME]` while the validator says "No problems found"; (2) at the default 1280 px layout, a 4-choice menu is cut off in the preview (first choice clipped, fourth behind the dialogue box). The clip is a **player bug** in `packages/ui`, not only a Studio one.

## TOP 8 FIXES (ranked)

| # | Fix | Evidence | Where | Min |
|---|---|---|---|---|
| 1 | Make a tall choice menu scroll from its top: `align-items: safe center` on `.gk-stage`. Also raise the Studio preview `min-h-[360px]` to about `min-h-[480px]`. | 1280x900, Mystery `study`: 4 choices in a ~390x360 preview; choice 1 cut at the top, choice 4 under the dialogue box. `.gk-stage` is `flex; align-items:center; overflow-y:auto`, so the top overflow cannot be scrolled to. | `packages/ui/src/theme.css:235` (player bug; also hits phone landscape) + `apps/studio/src/components/Editor.tsx:503` | 15 |
| 2 | Count unfilled `[brackets]`: Studio-only warning in the Validator panel ("9 scenes still have [guidance]"), an amber dot in the scene list, and a confirm on Export. Keep it out of the engine validator, because brackets are legal story text. | Mystery fresh: "Ready to play / No problems found" with 13 of 13 scenes bracketed. | `ValidatorPanel.tsx`, `SceneList.tsx`, Export button | 30 |
| 3 | Quiz builder: put sample text in `placeholder=` (or start with one empty question), and vary the right letter in samples. | The 3 samples are real values (`[Right answer, e.g. Paris]`), so a teacher clears 18 fields by hand; right answer is A in all 3. | `lib/quiz.ts` `sampleQuestions`, `QuizBuilderDialog.tsx` | 10 |
| 4 | Return focus to the card after the quiz dialog closes (`onCloseAutoFocus` to the card ref, or wrap the card in `DialogTrigger`). | Keyboard: focus the Quiz builder card, Enter, Escape: `document.activeElement` is `BODY`. | `Home.tsx` quiz card + `QuizBuilderDialog` | 5 |
| 5 | Show the score on the quiz ending ("Passed: 4 of 5"). | Ending reads only "The End / Passed / Good Ending"; the score shows one screen earlier. | `lib/quiz.ts` rank endings | 10 |
| 6 | Insert snippet scenes right after the host scene in the list, not at the end. | Choice fork on Adventure `start`: `fork`, `fork_left`... listed after `ending_trapped`. | `lib/snippets.ts` (node order) | 10 |
| 7 | Home copy: give Adventure its own look (its cover reads the same as Study quiz: red door and torches, side by side). Drop "The same starter as create-app" and "Clues are flags". Put the Quiz builder card first among quiz entries, or merge it with "Study quiz". | Screenshot at 1280 px. | `templates/*.ts`, `public/covers/adventure.svg`, `Home.tsx` | 15 |
| 8 | Stop the "Draft with AI" card from squeezing to one word per line at 390 px (`flex-wrap`, buttons below). | At 390 px, the card is ~370 px tall; the first starter starts at y=782, below the fold. | `Home.tsx` AI card (likely from PR #23) | 5 |

## Findings by area

**1. Home.** The grid is clear. Each card has a cover, a genre badge, a scene count and a one-line pitch, plus a full aria-label. Columns are 1, 2 and 4 at 390, 768 and 1280 px, with no sideways overflow. Starter cards and full examples are split well. Weak spots are fixes 7 and 8. "Draft with AI" (needs a key) is the first gold button above the free starters, so a judge's eye lands there first. Time: Home click to editor 1.6 s; edited line in the preview about 1.5 s later; **under 1 minute to play your own version**.

**2. Fill-in guidance.** Brackets are easy to spot in the editor and in the scene list previews. Replacing them is plain select-and-type. A player sees every unfilled bracket as-is: choices `[Search the desk]` and an uppercase name plate `[DETECTIVE NAME]`. It reads as a broken template. The speaker select shows `[Detective name` with no closing bracket at 1280 px. **Recommend fix 2:** highlight in the editor plus a Studio warning and export confirm. Do not add an engine error.

**3. Snippets.** You find them in two places: "+ Add" over the scene list and "+ Insert" in the scene header. Each is a Radix menu with an icon, a plain name and a one-line hint. After "Choice fork", the new `fork` scene is selected and a toast says where the story continues ("...continues from "fork_merge""). Good. Issues: list order (fix 6). The heading says `Insert after "start"`, but "Dialogue exchange" adds lines to the current scene. Hints use engine words: "needs a flag", "number variable", "Loop-back hub". The preview restarts at the story start, so the writer must press "Play from this scene" to see the new part.

**4. Quiz builder.** I typed 5 questions. The footer said "Ready: 21 scenes." The project validated clean. In play, a wrong answer showed "Lives left: 2.", then "Try again" or "Stop and see your result". The retry did not score. Before the rank I saw "First-try score: 4 of 5. Pass mark: 3.", then "See your rank" and the ending "Passed". **A teacher would understand it.** The one caveat is fix 3. "Try again" carries the padlock mark "Unlocked by something you did", which is odd for a retry.

**CSV.** Errors were line-numbered and clear:
- "Line 1: the answer must be A, B, C or D, not "E"."
- "Line 2: expected 7 columns (...), found 4."
- "Line 3: a quote is not closed."

Valid rows loaded fine: a header line (skipped silently), a quoted comma and doubled quotes (`Who said "Eureka"?`). All 5 questions played correctly, and the pass mark was set to 3. The help text does not say a header row is allowed. Duplicate answers are not flagged at the CSV step (already in the code review).

**5. Cast presets.** There are 7 presets, each with a plain hint ("Teaches and warns"). The menu works by keyboard (arrows, Enter). A preset adds an id, a `[Name]` and a colour. It is a mild help: it names roles for a stuck writer, but the result is one bracket to fill. The "Narrator" preset adds a name plate. That clashes with the Cast tab's own note: "Lines with no speaker are narration."

**7. Security.** I pasted these CSV cells: `<img src=x onerror=alert(1)>`, `<script>alert(2)</script>`, `<svg onload=alert(3)>`, `<b>bold</b>`, `=HYPERLINK(...)`. All showed as literal text in the preview. No dialog opened. I counted 0 `securitypolicyviolation` events in the top document. A 3.2 MB paste (200,000 rows) set in 69 ms. "Use these rows" returned in about 4.4 s with one error: "Found 200000 questions; the limit is 30." No hang. Served headers match `_headers`:
- `/studio/*`: CSP `script-src 'self'`, `frame-ancestors 'none'`, XFO DENY, nosniff, no-referrer.
- `/studio/preview` (and `preview.html`, which redirects with 308): `connect-src 'none'`, `frame-ancestors 'self'`.

**8. 360 px clip.** Confirmed, and worse than reported: it shows at the default desktop layout. The cause is in the player (fix 1). At a real 360 px width the editor is replaced by "Open the Studio on a larger screen (1100 px)" plus a full-height player. So the Studio-side cure is only the preview height. The `safe center` fix belongs in `packages/ui`.

## Accessibility

| Surface | Keyboard | Focus | Labels | axe (wcag2a/aa, 21aa) |
|---|---|---|---|---|
| Home grid | Tab reaches all 9 cards + Import; Enter/Space open | visible ring on every card | full aria-label per card | 1 critical: `aria-required-children` on the empty "Your stories" `ItemGroup` (role list, no items) |
| Quiz builder dialog | all fields reachable; Esc closes | opens in Title; **returns to BODY** (fix 4) | every input labelled; radios "Answer A is right"; answer text inputs are named only "A".."D" | 0 |
| Snippet menu | Radix menu, arrows + Enter | moves into menu | name + hint | 1 serious `aria-hidden-focus` (Radix hides the app behind the open menu; low real impact) |
| Cast preset menu | arrows + Enter work (Enter on the bare menu does nothing until an arrow) | returns to trigger | name + hint | same `aria-hidden-focus` |
| Editor (Mystery) | not re-audited beyond axe | | | 0 |
| Home at 390 / 768 / 1280 | no sideways overflow at any width | | | AI card squeeze at 390 (fix 8) |

## What is strong

- The Mystery starter reads as a real case skeleton. Brackets carry examples ("e.g. fresh mud on the sill"), so a writer knows what to write.
- The quiz loop is right for a class: first-try scoring, lives, retry with an explanation, a rank, and plain wording throughout.
- CSV errors are the best in the Studio: line number, what was expected, what was found.
- Snippet toasts say where the story now continues, and undo is one step.
- Pasted HTML and formulas stay text. CSP and sandbox hold with real headers.

## Not checked

- The Romance, Sci-fi and Blank starters were not played in the browser. The code review covered them with random players.
- CSV file upload, and import/export round trip in the browser.
- Screen reader output: only axe and keyboard checks.
- Light theme and reduced motion.
- Tablet editing: the editor needs 1100 px, so an iPad (1024 px landscape) cannot edit. This is outside PR #25, but teachers will hit it.
- I did not test the `safe center` fix itself; I traced the cause from the CSS and the screenshot.
