# Final judge-style audit

2026-12-01, 01:54 to 02:30 IST. Main at `9312f35` (PR #26). Auditor: Opus 5.5, wrote none of the code, report only. Live site played with ego-browser (Chromium, default profile) at about 1240x740 and at 390x844. No key, no sign-in, no edits. Screenshots named below are in `/tmp/judge/` (not committed).

## Verdict in one line

A polished, honest entry that a judge will rate well on Design and process, but it loses points on Kiro depth that is only claimed, a fake AI demo that ignores the user, and a presentation that still reads as a draft. The video does not exist yet, and without it the entry fails stage one.

## SCORES

| Criterion | /10 | Evidence | Plus-2 move |
|---|---|---|---|
| Potential Impact | 6 | Studio makes a playable game in minutes; CSV to quiz game worked live (5 rows with quoted comma and line break, 22 scenes, played to an ending). But the only output is `story.json`: a teacher cannot share a playable game without a developer. No real AI output has ever been made. | "Export as a playable page" (one HTML file or a share link), plus one real AI-made demo game in the repo. |
| Technological Implementation (Kiro depth) | 6 | Verifiable: 25 tracked `.kiro/` files, 2 specs (EARS, all tasks ticked), 5 steering files with one enforced by `tools/boundary.test.ts`, an MCP server with 6 tests, 9 committed review reports, 368 tests, `pnpm preflight` 11 pass / 1 warn. Claim only: the custom agent never ran, no hook seen firing, MCP never connected in Kiro, power never installed, IDE use has no proof. All Kiro work is Crew, which judges may not know. | Run `story-writer` with the MCP validator in Kiro CLI or IDE and commit the transcript; screenshot a hook firing; one Crew dashboard capture. |
| Design | 8 | Studio looks like a real product (Home grid with art, three-pane editor, live validator, Play from here). The Hollow and Exam Dungeon are atmospheric and work at 390 px with no sideways scroll. Studio below 1024 px shows a kind "larger screen" notice and still plays the story. Flaws: see Broken. | Fix the full-window Escape, the clipped preview header, the stale landing thumbnail; give the quiz builder its own backdrop. |
| Innovation | 6 | Story engines and editors are common (Twine, Ren'Py, Tuesday JS). New parts: the validator in the AI loop (draft, check, repair, refuse a rewrite that adds errors), CSV to a quiz game, a test that keeps genre words out of the skeleton. None of the AI loop is visible live: fake mode returns the same lighthouse story whatever you type. | Make `?ai=fake` echo the idea and show "Draft 1: 2 problems, sent back, Draft 2: valid" on screen. |
| Presentation | 5 | README first screen is clear (pitch, live links, screenshots, ASCII skeleton diagram). But: no video yet; `KIRO-WRITEUP.md` header says DRAFT with 6 "Owner to do" markers; README is 317 lines with "Built with Kiro" at line 311; GitHub About still says "horror VN + study dungeon" (no Studio); landing `<title>` says "two stories, one engine". | Record the video; move "Built with Kiro" to the top as an evidence table; clean every marker and the About text. |

Total about 31/50. The numbers assume the video gets made. Without it, Presentation drops to 1 or 2 and stage one may fail.

## First 5 minutes as a judge

| Time | What they see | What they think |
|---|---|---|
| 30 s | README: "a skeleton for story games", three apps, live links, three screenshots, the diagram. | "Clear. But three apps? The category asks for two. Is the Studio the skeleton or an app?" The diagram answers it, if they read it. |
| 2 min | Studio, click Mystery: every line is `[Describe the house...]`. The preview plays bracket text. Draft with AI (fake) gives a lighthouse story for a librarian idea. | "Slick editor. The game itself is placeholders. The AI is canned." Confusion point. |
| 5 min | The Hollow: title, candle HUD, painted SVG rooms, mirror ending "Two of Us" in about 1 min of clicks. Maybe Exam Dungeon. | "This looks finished." Bored point: the README's middle (API, story format, validator table) is long for a 5-minute read. |

The one thing they will remember: the no-code Studio with a live validator that says "Ready to play". Second: The Hollow's mirror.

## Category fit

- **Lean skeleton:** yes. `packages/engine/src` is 1,407 lines with no runtime deps; `packages/ui/src` 1,888 lines; the two game `src` folders are 213 lines together. A judge only sees this if told. Put these three numbers in the README diagram.
- **Two distinct apps:** mostly. Horror VN with sanity, audio and a secret ending versus a compiled quiz crawl with torches, keys and ranks. A skeptic will say both are "dialogue box plus choices". The compiler (`questions.json` to 46 scenes) is the strongest proof of flexibility; show it.
- **Studio:** it strengthens the skeleton story (a third consumer built only on public exports, no engine change) but the README and video lead with it, so "skeleton" becomes the second message. Keep the Studio as hero in the video, but say "the Studio is app 3 on the same skeleton" in the first 15 s.
- **"Skeleton" obvious at once:** in the README, yes (second section). On the landing page, no: no diagram, no Kiroween, no Kiro.

## Broken, slow or ugly (live)

| # | Where | What | Severity |
|---|---|---|---|
| 1 | Studio, Full window | Escape does not close the dialog when focus is in the player, though the dialog says "Escape closes it". The player listens on the iframe's own `window` (`packages/ui/src/GrimoirePlayer.tsx:193`); the Radix dialog is in the parent page. In automation, Space, Enter and a click also did not advance the full-window player, and keys pressed just after opening it advanced the hidden small preview instead. The advance part may be the harness: hand test it for 30 s. | Medium |
| 2 | Studio `?ai=fake` | Draft ignores the idea, scene count and endings (asked 8 / 3, got 5 / 2, "The Lantern Keeper"). It opened straight into the editor after 4.4 s; no draft review step and no repair step were visible. | Medium (demo value) |
| 3 | Studio preview header, ~1240 px wide | After Play from here, "Live preview" wraps to two lines and "Full window" is cut off at the right edge (`/tmp/judge/playfromhere.png`). | Low |
| 4 | Exam Dungeon | At 0 torches "Try again" is still offered next to "The flame is dead", so the run never has to end (`apps/exam-dungeon/scripts/compile.mjs:111`). The Studio quiz builder fixed the same rule in PR #25. Also score reached 20/20 after one wrong answer. | Low |
| 5 | Landing | `<title>` "two stories, one engine"; the Studio card thumbnail is an old Home (Blank / Hollow / Dungeon only). | Low |
| 6 | Quiz builder output | Uses the Exam Dungeon circuit backdrop, so a teacher's quiz looks like the dungeon. | Low |
| 7 | README | "No AI service was used to make any asset" sits next to "SVG written by an AI model (Claude)". Say "no AI image or audio service". | Low |

Not broken: Mystery edit to preview (instant), Play from here, CSV quiz build and both endings paths, The Hollow to the "Two of Us" ending, Exam Dungeon to "The Warden's crown" (20 rooms in 19 s of bot clicks), all pages at 390 px with no overflow. 0 failed resource requests on the games. Landing loads in about 0.2 s, Studio in 1.7 s.

## Compliance

| Rule | Status | Evidence |
|---|---|---|
| Public repo | PASS | `gh repo view`: PUBLIC |
| OSI licence visible | PASS | GitHub detects MIT; `LICENSE` at root |
| `/.kiro` committed | PASS | 25 tracked files, not ignored |
| Two app folders | PASS | `apps/the-hollow`, `apps/exam-dungeon` (+ `apps/studio`) |
| Working URLs | PASS | `/`, `/studio/`, `/the-hollow/`, `/exam-dungeon/` all 200 |
| English | PASS | all UI and docs |
| Library disclosure | PASS | README table with licences; Devpost text lists them |
| AI content disclosure | PASS, wording fix | see Broken #7 |
| New project in the period | LIKELY PASS | repo created 2026-11-28 22:07 UTC; I did not check the official start date |
| Video under 3 min, public | **FAIL today** | not recorded; Devpost text has a placeholder |
| Kiro usage shown | RISK | only Crew is proven; IDE, agent, hook, power are "Owner to do" |
| Submission text final | RISK | 6 markers in `KIRO-WRITEUP.md`, 10-item owner list in `devpost-text.md`; pasting them as is reads as unfinished |

## Security spot check

- **Headers** (`curl -sI`, 01:58 IST). `/studio/` and `/studio/?ai=fake`: full CSP (`script-src 'self'`, `connect-src` only self, Gemini, fal), `frame-ancestors 'none'`, `X-Frame-Options: DENY`, nosniff, `Referrer-Policy: no-referrer`, Permissions-Policy. `/studio/preview`: stricter CSP (`connect-src 'none'`, `worker-src 'none'`). `/`, `/the-hollow/`, `/exam-dungeon/`, 404: only nosniff, referrer and permissions; no CSP and no frame protection. Low risk (no secrets or input there), but a judge with a header scanner sees uneven grades. No HSTS header is fine: `pages.dev` is HSTS-preloaded.
- **CSP violations:** a `securitypolicyviolation` listener on the Studio page through the whole session (edit, Play from here, quiz build and play, full window, AI fake draft) caught 0 violations and 0 page errors. The cross-origin preview iframe could not be inspected.
- **Secrets:** `git grep` for Google, OpenAI-style, fal and private keys found only fake test keys (`apps/studio/test/ai.test.ts`, quoted in an audit). All 7 deployed JS and CSS files scanned: none. No source maps deployed (`.js.map` returns 404). `pnpm preflight` key scan: pass on 403 files.

## Kiro depth: what a judge can verify

| Item | Verifiable in repo | Claim only |
|---|---|---|
| Specs | yes, `.kiro/specs/story-format/` drove PR #1; properties became tests | none |
| Steering | yes, 5 files; `skeleton-boundary.md` enforced by a test | which file changed output |
| MCP server | yes, `tools/mcp-validator.mjs` + 6 tests | Kiro connecting to it |
| Custom agent | file only | never run |
| Hooks | files only | never seen firing |
| Power | files only | never installed |
| Crew process | 25 PRs, 9 review reports with real catches | no screen capture of Crew |
| IDE / CLI / Web | none | "scaffold made in IDE", no proof |

Cheapest three ways to make it convincing:
1. **Run `story-writer` once in Kiro CLI** with the validator MCP, ask for one Hollow scene, commit the transcript. Proves agent + MCP + skill in one go. About 30 min.
2. **Screenshot the Crew dashboard** (conductor plus workers list) and one hook firing in the IDE on a `story.json` save. About 20 min.
3. **Move "Built with Kiro" to the top of the README** as a table: feature, file, proof link, status. Readers see honest proof in 10 s. About 20 min.

## Video script

It would make a judge want to try it: the hook names a real user (teacher, writer), the Studio demo is 73 s of action, and the review-catches line is memorable. Problems:
- Part 2 depends on `?ai=fake`, which ignores the idea. On camera that looks canned. Fix fake mode first or show only the cost confirm and cut away.
- Clip A (broken link) needs a file prepared by hand; fine, but the live validator turning red is the single best shot, so give it 2 more seconds.
- Missing: one sentence of "why a skeleton" with the three line counts; the Kiro part shows no Kiro feature beyond Crew.
- Part 4's "Three hundred sixty-eight tests" adds little for a judge; spend those 6 s on the Exam Dungeon compiler (questions.json to 46 scenes) instead.
- Length 2:45 is good. 274 words is dense for a non-native listener; cut 20.

## TOP 10 MOVES before the Dec 3 23:00 IST freeze

Ranked by score gained per hour. The video is a gate, not a rank: do it whatever else happens.

| # | Move | Min | Gain |
|---|---|---|---|
| 0 | **Record and upload the video** (gate for stage one) | 120 | Presentation from ~1 to 5+ |
| 1 | Fix GitHub About text, landing `<title>`, landing Studio thumbnail; add one landing line "Kiroween 2026, Skeleton Crew: one engine, three apps" | 15 | +0.5 Presentation |
| 2 | Crew dashboard screenshot into `docs/` and the write-up | 10 | +0.3 Tech |
| 3 | "Built with Kiro" evidence table at the top of the README, with engine/UI/app line counts in the diagram | 20 | +0.7 Tech/Presentation |
| 4 | Run `story-writer` + MCP in Kiro CLI, commit the transcript, remove 2 markers | 30 | +1.0 Tech |
| 5 | Hook firing screenshot and power install in the IDE (or delete the power section) | 30 | +0.7 Tech |
| 6 | Remove DRAFT and every resolved "Owner to do"; turn the rest into a plain "Not used" list | 20 | +0.4 Presentation |
| 7 | Fake AI: title from the idea, honour scene and ending counts, show a visible repair step | 60 | +1.0 Innovation/Presentation |
| 8 | Full-window Escape: forward Escape from the iframe by `postMessage` | 30 | +0.3 Design |
| 9 | Exam Dungeon: gate "Try again" at torch 0, recompile | 15 | +0.1 Design |
| 10 | `_headers` CSP and `frame-ancestors` for `/`, `/the-hollow/`, `/exam-dungeon/` | 15 | +0.1 Tech |

Owner decision, not ranked (it spends money): one real Gemini draft and one generated backdrop, saved as a demo game with its model and date. It would lift Impact and Innovation by about 1 each.

## What is strong

- The Studio looks and feels like a product, not a hackathon form.
- Honesty: every unproven Kiro claim is marked; a judge who checks will trust the rest.
- Real review evidence: committed reports with real catches (Jump crash, upload race, key on a shared origin, bypassable spend caps), each tied to a fix.
- Security work is above hackathon level: memory-only key in a worker, caps inside the worker, its own origin with a strict CSP, 0 violations live.
- Engineering proof: zero-dependency engine, validator with 15 codes, property tests that found 5 real bugs, a boundary test, `pnpm preflight`.
- Both games are complete, atmospheric and work on a phone.

## Not checked

- Real Gemini or fal calls (no key, by rule). Generate art in fake mode, Improve this scene, asset upload, Export, Import, Jump, undo across 30 steps.
- The Hollow's audio by ear; reduced motion; contrast; screen reader paths.
- CSP inside the cross-origin preview iframe.
- The official Kiroween 2026 rules page and its start date.
- Whether the full-window advance failure is real or the harness (see Broken #1).
- Any local build or test run (`pnpm check`); `pnpm preflight` only.

Risk: none of my steps changed the repo; four PNGs under `docs/screenshots/` were already modified before I started and I left them alone.
