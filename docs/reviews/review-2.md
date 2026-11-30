# Review 2: Grimoire Kit as a judge (live apps, fresh clone, texts, rules)

Ran on `main` at 985190d. Headless Chromium (playwright-core 1.61) against the LIVE GitHub Pages URLs, 1280x800, 390x844 and reduced-motion. Fresh clone in scratch: `pnpm install`, `pnpm create-app`, tsc, vite build, validate. `pnpm test`: 149 + 27 pass. `node tools/preflight.mjs`: 9 pass, 2 warn, 0 fail. Review 1's blockers on Tailwind, ending dead end, deploy, agent, power, MCP, HUD, keyboard and mute persistence are fixed. Not repeated here.

## BLOCKERS

None found that disqualify today. Repo public, MIT shows in `gh repo view` (`licenseInfo.key = mit`), `.kiro` tracked (25 files), two apps, both live URLs return 200. The video is the only unmet hard rule and it does not exist yet (see HIGH 2).

## HIGH

1. **No art, no sound: both apps look half-finished in a video.** Live Exam Dungeon: the top 55% of every screen is an empty teal gradient (screenshot `exam-dungeon-d-choices.png`); phone Hollow: top half is a dark blur with only the candle (`the-hollow-phone-choices.png`). A random Hollow run made 98 failed requests (404 `bg_*.webp`, `wind.mp3`, `kettle.mp3`...), each a console error, and Mute does nothing audible. Fix: generate and commit the assets (docs/submission/video-script.md calls it DEPENDS), or remove all `assets` entries so the console is clean and say "CSS-only look" in the write-up. 60-120 min for assets, 15 min to drop the keys.
2. **Video not recorded; the script is too dense for 2:44.** `video-script.md` Part 2 asks for 4 terminal demos plus an in-editor story edit in 32 s (lines 12-52 of the timing table), and Part 6 (Kiro) packs 6 cuts in 25 s with a Crew screen the author still has to capture ("Owner to do"). Fix: cut shot 3 (`pnpm check`) to a pre-recorded 3 s, drop the live edit (show the pre-made error output), and rehearse once with a timer. 90 min including recording.
3. **Kiro depth is mostly "authored", not "shown".** Writeup lines 3, 11, 55 and 59: IDE, CLI, Web, hook firing, custom agent running and power install are all unproven ("Owner to do", 6 markers left). Strong evidence today is Crew, specs, PBT and the MCP test. Fix: open the repo in Kiro IDE once, trigger the hook, run `story-writer`, install the power, take 3 screenshots and put them in `docs/`. 45 min. A judge scoring "Technological Implementation" will otherwise read 4 of 8 items as claims.

## MEDIUM

4. **Save gives no feedback.** Live: clicking "Save 1" changes nothing on screen (panel text identical before and after); localStorage does get `grimoire-engine:save:...:slot:1`. On camera it looks like a dead button. Fix: show "Saved" on the slot (`SaveSlots.tsx`). 10 min.
5. **Stale numbers in submission text.** `README.md:44` and `KIRO.md:79` say 45 nodes (story has 46, `devpost-text.md:55` is right). `devpost-text.md:64`, `blog-notes.md:52`, `video-script.md` say 166 tests (now 176, 149+27 in the run I did) and say "13 merged PRs" (PR #14 is merged). PBT count: `KIRO.md:24` and `KIRO-WRITEUP.md:46` say 8 properties, `devpost-text.md:164`, the video script and blog notes say 9 (9 `it` blocks in `pbt.test.ts`). Writeup line 21 says "Two hooks" while three hook files exist (one is a duplicate format). Fix: grep and align after the final merge. 15 min.
6. **Preflight WARN reads like a PASS.** It prints "exam-dungeon: assets.manifest.json; exam-dungeon: 4/4 files; the-hollow: 16/16 files" as if present, but `apps/*/assets.manifest.json` and `public/` are absent (`ls` fails). Fix: print "MISSING 4/4" in the message. 5 min.
7. **Choices appear before the line has finished typing.** Hollow hub screenshot shows the line as "He" with 4 live choices below. A viewer sees options before reading the prompt. Fix: show the choices after the reveal ends, or let the first key press complete the line. 15 min.
8. **Story map (Hollow) is clipped and spoils.** Panel shows about 5 of 9 columns with ending nodes labelled `ending...`, so a first-time player can see all endings. Good for the demo, bad for play. Fix: scroll hint or fit-to-width, and gate behind a "Developer" toggle. 25 min.
9. **Sound effect re-requests on every scene re-entry.** 21 `wind.mp3` and 79 `kettle.mp3` requests in one session (`AudioManager.tsx:64` keys on the scene object). With real files these are cached, but the effect will replay on every loop. Fix: key on scene id. 10 min.

## LOW

10. GitHub About has no website URL (`homepageUrl` empty). Fix: set it to the Pages URL. 1 min.
11. `package.json` has no `engines` field; README says "Node 24, pnpm 11". Fresh clone worked on Node 26. Fix: add `engines`. 2 min.
12. `pnpm create-app` leaves `pnpm-lock.yaml` modified after `pnpm install` (expected, but README should say "commit the lockfile"). 2 min.
13. Landing page `/` was only checked for HTTP 200, not played (see Not checked).
14. Dungeon has no map by design; fine. The Back button also appears twice on the ending screen (toolbar and panel). 5 min.

## WHAT IS STRONG

- Both apps play to an ending through the UI with keys only: Hollow ending "The Keeper" (65 choices, random seed), Dungeon "Lost in the dark" (10 choices). No dead end, no stuck state, no horizontal overflow at 390x844. Back, Load (Dungeon restored the saved line), Continue after reload, and Mute persistence (`gk:muted` survives reload) all work. Reduced motion shows full text at once.
- The pair reads as two games: navy/amber serif candle HUD vs stone/orange mono torch+score+keys HUD. Same bones, visibly different. Dungeon HUD is the strongest design element.
- Third app is credible. Fresh clone: `pnpm install` 2.4 s, `pnpm create-app review-demo` 0.7 s, install 1.8 s, tsc + vite build + validate about 6 s (about 12 s total, all pass, no missing files, no undocumented prerequisites). README claim of 7 s is close to this.
- Compliance basics are all green: `gh`: PUBLIC, MIT, 6 topics, default branch `main`, pack size 122 KiB, largest tracked file 280 KB, preflight finds no key strings or `.env`.
- Writeup is unusually honest ("We did not run a vibe-coded control", "Owner to do"). That helps with trust.

## Presentation (item 6)

2:44 is not realistic as scripted: 150 wpm needs about 410 spoken words and the script has about 380 plus 5 live terminal actions. Rushed: Part 2 (32 s, 4 demos) and Part 6 (6 cuts). Most memorable 10 s is already in the script, the Hollow low-sanity glitch at 1:07-1:19. The strongest missing moment is the Dungeon wrong answer: torch goes out, the Warden speaks, same room again. Put that at 1:40 and give it a full 8 s.

## Not checked

Landing page interaction (only 200 status); audio playback (files do not exist); Safari/Firefox; Kiro IDE behaviour of hooks, agent and power (no IDE here); whether Kiro reads the `.json` v1 hook format; Devpost rules page (403 earlier); YouTube upload; every link in `docs/` (spot checks only); full git history for secrets (preflight scans tracked files only).

Counts: 0 blockers, 3 HIGH, 6 MEDIUM, 5 LOW.
