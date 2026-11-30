# Code review: PR #27 (judge-audit-fixes)

Head `5bdf801c60479c2e428f7cd83b3d3d3ae360c106`, base `9312f35`. Reviewer did not write the code. Read-only review in a detached worktree; no GitHub comments, no commits, no real API calls.

## Verdict: approve with one small change

Every ask in the brief is met in the code. All checks pass. One major finding (a stale sentence left in `docs/KIRO-WRITEUP.md` that the PR was meant to remove and that is now false) should be fixed before merge. It is a one-line deletion. The rest are minor or nits.

## Findings

| # | Severity | File:line | Problem | Suggested fix |
|---|---|---|---|---|
| 1 | major | `docs/KIRO-WRITEUP.md:5` | The line "Open owner tasks: 5 (IDE/CLI notes, run the custom agent, …). The marker phrase appears 6 times in this file: once in this notice and once per task." is still there. The notice and all markers were removed, so it is false (`grep -n "Owner to do" docs/KIRO-WRITEUP.md` finds 0). It also tells a judge that work is still open. `preflight` passes only because the line says "marker phrase", not "Owner to do". | Delete line 5. |
| 2 | minor | `apps/studio/src/lib/ai/fake.ts:29-30` (the `e` cap) | "Fake AI honours the scene and ending counts" holds only when endings <= (scenes+2)/2 and <= scenes-1. I ran `fakeStory(3, …)` over the form's range (scenes 3-30, endings 1-6) and validated each result with the engine: 0 errors and the exact scene count every time. The ending count differs in 16 of 168 combinations, e.g. 8 scenes + 6 endings gives 5, 3 scenes + 3 endings gives 2. The shortcut is in a comment, and the review step prints the real counts ("N scenes, M endings"), so nothing is hidden. | Accept as is, or let the last scene fan out to more than 3 exits. If kept, say the cap in the Draft dialog hint or the write-up. |
| 3 | minor | `README.md` (line-count note under the diagram) | "`apps/studio/src` (9,879 lines)". The measured count at head is 9,880 (`find apps/studio/src -type f \( -name '*.ts' -o -name '*.tsx' \) \| xargs cat \| wc -l`). The last commit added lines to `Editor.tsx` after the count was taken. Other numbers match: engine 1,407, ui 1,888, hollow 110, dungeon 103, theme.css 1,041, art 110,189 bytes, audio 1,411,708 bytes, 7 covers. | Change to 9,880, or drop the Studio figure (it is not in the diagram). |
| 4 | minor | `README.md` diagram, lines "110 lines of src" / "103 lines of src" | The two app counts sit inside the box text of the wrong column (`110 lines of src  + theme)` reads as part of the Dungeon's parentheses). | Put each count on its own line under its own app name. |
| 5 | minor | `KIRO.md` (not in the diff) | The repo logs each session in `KIRO.md`; this PR adds no entry. The README table cites `KIRO.md` as the session log. | Add one dated entry for this PR, as earlier PRs did. |
| 6 | nit | `tools/deploy-cloudflare.mjs` `GAME_CSP` | `style-src 'unsafe-inline'` is needed (landing `<style>`, React style attributes). The comment says so. Scripts stay strict (`script-src 'self'`). | None. |
| 7 | nit | `apps/studio/src/components/Editor.tsx:~573` | `onOpenAutoFocus` focuses the dialog box, not the close button. Keyboard users land on the container, then Tab reaches controls. Works with Radix (`tabIndex=-1`), only worth knowing. | None. |
| 8 | nit | `apps/studio/src/lib/ai/fake.ts` `fakeTitle` | A pasted `<script>alert(1)</script> hi` becomes "Scriptalert1script Hi". Safe (React escapes, tags stripped), just ugly. | None. |

## Checks against the brief

| Ask | Result | Evidence |
|---|---|---|
| Fake AI uses the idea, scene and ending counts, shows a repair step | Met (see #2 for the cap) | `parseDraftPrompt` matches the real prompt text in `ai/agent.ts:46-48` ("The user's idea: …", "about N scenes and M different endings"). `fakeTitle("a lighthouse keeper's apprentice finds a door!!")` = "A Lighthouse Keeper's Apprentice Finds". Attempts 1 and 2 still fail validation (E001,E004,E003 then E001); attempt 3 is clean. `DraftDialog` holds a review step with "The first draft failed the validator and was repaired. Draft N is valid." and an "Open the story" button. Tests added in `apps/studio/test/ai.test.ts`. |
| Escape from the preview iframe closes full window by postMessage, with `event.source` and message shape checked | Met | `preview-main.tsx` posts `{type:"studio:escape"}`. `PreviewFrame` requires `e.source === frame.contentWindow`, `e.origin === "null"` (sandbox without allow-same-origin) and `isFromPreview`. `isEscapeFrom` is a pure function with tests in `apps/studio/test/lib.test.ts`. `studio:ready` handling is unchanged: it now returns early unless the type is `studio:ready`. `"*"` as target is fine (the message holds no data). The small preview passes no `onEscape`, so Escape does nothing there. |
| Preview header shows all controls 320-1440 px | Met in code, not run in a browser | Both flex rows now `flex-wrap` with gaps; the title is `whitespace-nowrap`. Screenshot `docs/screenshots/judge-fixes-preview-header-1240.png` is in the PR. I did not view the app at 320 px. |
| Exam Dungeon: no "Try again" at 0 torches | Met | `compile.mjs` gates "Try again" on `torch > 0` and always offers "Stop and sit in the dark". `story.json` is regenerated and validates (0 errors, 0 warnings). New test runs the engine with 1 and 2 torches. |
| Landing says three apps | Met | Built `index.html` title "Grimoire Kit: three apps, one engine", tag line and description say three apps. Test added. |
| `_headers`: CSP and frame protection for `/`, `/the-hollow/`, `/exam-dungeon/`, Studio not loosened | Met | `node tools/deploy-cloudflare.mjs --dry-run --keep` built staging. The Studio, preview and `/studio/assets/*` blocks are byte-identical to before. New blocks use `/`, `/the-hollow/*`, `/exam-dungeon/*` with `X-Frame-Options: DENY` and `frame-ancestors 'none'`. `/` matches only the start page. |
| CSP would not break the pages | Met | Built HTML of the landing, Hollow and Dungeon: no inline scripts, no inline event handlers; scripts and CSS are same-origin files. Dungeon favicon is a `data:` URL (covered by `img-src data:`). Hollow audio is same-origin `.wav` (`media-src 'self'`). No `@font-face`, no external `url(...)`, no `fetch` to other hosts: the only URLs in the bundles are XML namespaces and a `react.dev` error-message string. No `<iframe>` of the games anywhere in the repo, so `DENY` breaks no embed. Landing external link (GitHub) is a navigation, not blocked. |
| README Kiro evidence table: only things that exist, with paths | Met | `.kiro/specs/story-format/{requirements,design,tasks}.md` exist, 0 unticked tasks. 5 files in `.kiro/steering/`. `tools/mcp-validator.mjs`, `.kiro/settings/mcp.json`, 6 `it(` in `mcp-validator.test.ts`. 3 hook files (2 hooks). `.kiro/agents/story-writer.json`. `.kiro/powers/grimoire-story-tools/`. `KIRO.md` and `docs/reviews/` exist. Status column says "Not shown firing", "Never run", "Not installed", which matches the write-up. |
| Real line counts | Met except #3 | Re-measured with the command in the README. |
| "No AI image or audio service" wording | Met | README art/audio section. Asset byte counts re-measured and match. |
| KIRO-WRITEUP: DRAFT and resolved markers removed, truthful | Not fully met: #1 | Title and "Owner to do" markers are gone; "Not used yet" list matches the evidence table. Line 5 is stale. |
| Quiz builder has its own backdrop | Met | `apps/studio/public/quiz/bg_study_hall.svg` (47 lines, no script, no external refs). `QuizBuilderDialog` and `templates/quiz.ts` use it via the new `ownAppUrl()`. It is built into `studio/quiz/` in staging and served from the Studio origin, so the preview's `img-src 'self'` allows it. |

## Command results (head 5bdf801, run one at a time)

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | ok |
| `pnpm typecheck` | exit 0 |
| `pnpm test` | root: 24 files, 336 tests passed; `tools`: 7 files, 46 tests passed (includes `tools/boundary.test.ts`) |
| `pnpm validate` | Exam Dungeon and The Hollow both "valid (0 errors, 0 warnings)" |
| `pnpm build:apps` | all three apps built (only the usual chunk-size warning) |
| `node tools/preflight.mjs` | 12 pass, 0 warn, 0 fail (live URL checks included) |
| `node tools/deploy-cloudflare.mjs --dry-run --keep` | staging of 59 files, 3.81 MB; `_headers` inspected |
| Fake AI sweep (own script, not committed) | scenes 3-30 x endings 1-6: 0 validation errors, scene count exact, ending count exact except 16 capped cases (#2) |

Invariants: `packages/engine/package.json` has no `dependencies`; `boundary.test.ts` passes; a key-like string scan of the PR's changed text files found only the existing fake test key `AIzaSyD-fakefakefake…` in `apps/studio/test/ai.test.ts`. Preflight's own scan of 411 tracked files found none.

## Not checked

Browser behaviour (Escape from the real iframe, header at 320-1440 px, backdrop rendering): I read code, tests and the PR's screenshots only. The Opus UX audit that follows covers the browser. The CSP was checked by reading built output, not by loading pages under the header on Cloudflare.
