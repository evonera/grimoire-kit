# Submission checklist

Deadline: **Dec 4 2026, 2:00 PM PT = Dec 5 03:30 IST**. Internal deadline: **Dec 3, about 23:00 IST**. Dec 4 and the early hours of Dec 5 are buffer only.

Run `pnpm preflight` (add `--offline` without a network). It prints PASS, WARN or FAIL per check and exits non-zero on any FAIL. State on 2026-12-02 (`origin/main` `9481d26` plus this docs change), run with `--offline`: 11 PASS, 2 WARN, 0 FAIL. The 2 WARNs are the two live-URL checks, skipped offline; run it online on submission day. Preflight also checks the Studio page, the Studio's `preview.html`, that the old GitHub Pages address points to the new site, and (since PR #31) the site metadata: favicon, theme-color, og image and the frozen lockfile in CI.

The rules below are paraphrased from the brief. I could not fetch the Devpost rules page (HTTP 403). Re-read https://kiroween.devpost.com/rules once and check this list against it.

## Verified by preflight

Tick when `pnpm preflight` shows PASS on submission day.

- [x] LICENSE exists and is a known OSI licence (MIT). Rule: "OSI licence detectable in About". Preflight reads the file; GitHub's About panel is an owner check below.
- [x] `/.kiro` exists, is tracked (`git ls-files .kiro`, 25 files) and is not ignored (`git check-ignore`). Rule: `/.kiro` at root and not in `.gitignore`.
- [x] At least 2 directories under `apps/`, each with `package.json` and `story.json`: `the-hollow`, `exam-dungeon`. Rule: Skeleton Crew needs 2 separate folders for 2 applications.
- [x] Every `apps/*/story.json` passes the validator with 0 errors and 0 warnings.
- [x] `packages/engine/package.json` has no `dependencies` (skeleton stays lean).
- [x] README mentions the four live page URLs (landing, The Hollow, Exam Dungeon, Studio).
- [x] The four pages and `/studio/preview.html` return 200, and `https://evonera.github.io/grimoire-kit/` shows a page that links to the new site (online run only).
- [x] No genre words in `packages/engine/src` or `packages/ui/src`.
- [x] No tracked `.env` files and no key-looking strings (`FAL_KEY=value`, `sk_...`, `xi-api-key` with a value).
- [x] `docs/KIRO-WRITEUP.md` has no "Owner to do" markers (preflight PASS). Its "Not used yet" section still lists what the repo cannot show; the 5 Kiro tasks below stay open and the write-up must stay as it is until you do them.
- [x] Every asset declared in a `story.json` exists under `apps/<app>/public/`: The Hollow present 16 of 16, Exam Dungeon present 4 of 4. A missing file is a FAIL.

Not covered by preflight (checked by hand during this task):

- [x] `pnpm check` exits 0 (typecheck, tests, validate, build all apps).
- [x] English: README, docs and story text are in English.
- [x] Project created in the submission period: first commit 2026-11-29 (`git log`).

## Owner to do

### Video (largest risk)

- [ ] Listen to The Hollow with sound on, start to end. Nobody has listened to the synthesised audio yet.
- [ ] Re-read `docs/submission/video-script.md`. Rehearse the narration against a timer.
- [ ] Record the clips in `docs/submission/video-script.md` (Studio demo, broken-link import, quiz CSV, mirror scene, wrong answer, third app). Delete `demo-third` afterwards. Never commit it.
- [ ] **Decide the AI demo.** `?ai=fake` (placeholder output, say so) or a real run with your own key. No real Gemini or fal call has been made while building (text, images or sound), so a real run is untested.
- [ ] **Try AI sound with a real key**, if you want it in the video or the claims. Studio > Assets > generate music or a sound effect, with your own fal key (it needs a spending limit on the key). Nothing has ever run against fal. Tell the conductor what happened, including any error. Do the same for `tools/gen-assets.mjs` (`FAL_KEY=... node tools/gen-assets.mjs --model <id> ... --dry-run` first). Until you do, the docs say "not tested against the provider".
- [ ] Record the Crew dashboard screen (conductor and workers). No copy exists in the repo.
- [ ] Record the full video: about 2:45 as scripted, never over 3:00. No music unless licensed (the Hollow's own synthesised sound is ours). No third-party trademarks.
- [ ] Check the exported length (under 180 s).
- [ ] Upload to YouTube, visibility **Public**. Open the URL in a logged-out window and confirm it plays.
- [ ] Video URL: ______________________

### Devpost form

- [ ] Open `docs/submission/devpost-text.md`. Paste each field. Match field names to the real form.
- [ ] Team members and roles (not in the repo): ______________________
- [ ] Add the video URL.
- [ ] Add "Try it out" links (four pages) and the repo URL.
- [ ] Paste the judges' testing steps, including `?ai=fake`.
- [ ] Choose category: Skeleton Crew.
- [ ] Confirm GitHub shows "MIT license" in the repo's About panel (the repo is public, `LICENSE` is MIT).
- [ ] Upload screenshots from `docs/screenshots/` (149 files; start with `studio-templates-mystery.png`, `studio-templates-quiz-builder.png`, `studio-ai-draft-confirm.png`, `ux-after-hollow-choice-1280x800.jpg` and `ux-after-dungeon-choice-1280x800.jpg`).
- [ ] Submit. Keep the confirmation.

### Kiro write-up (5 open tasks; the write-up lists them under "Not used yet")

- [ ] Kiro IDE or CLI: say what you used it for, or confirm you did not.
- [ ] Run the `story-writer` custom agent once and keep the transcript.
- [ ] Save a `story.json` in the IDE and screenshot a hook firing.
- [ ] Open the repo in Kiro and confirm `grimoire-validator` connects.
- [ ] Install the power `.kiro/powers/grimoire-story-tools/` and use it (needs `GRIMOIRE_REPO` set).
- [ ] For each task you complete, move its line out of "Not used yet" in `docs/KIRO-WRITEUP.md` and the matching "Owner to do" marker in `docs/submission/devpost-text.md`, and add the transcript or screenshot.

### AI-generated assets

- [x] Done and disclosed: 13 SVG backdrops and 7 template covers written as code, 7 synthesised sounds, no fal.ai, ElevenLabs or Gemini content, and no real provider call ever made. `tools/gen-assets.mjs` exists (PR #36) but has never run against fal, and no shipped game contains a file from it. The Studio's AI features, now including sound, make content only for a user's own key. Text is in `README.md` and `docs/submission/devpost-text.md` (Disclosure).
- [ ] Read the disclosure once and confirm it matches how you want to describe your part.
- [ ] If you add a demo game made with the Studio's AI features, add it to the disclosure in `README.md` and `docs/submission/devpost-text.md` with the model and date.
- [ ] After this PR merges, run `pnpm deploy:cloudflare` so the live site is the merged `main`. PRs #31 to #36 (favicon and social card, backup, theme, status bars, HTML export, AI sound) are on `main` but not deployed.
- [ ] After the deploy, check the live social card: paste `https://grimoire-kit.pages.dev/` into a link-preview or card-validator tool, and check the favicon in a browser tab. Neither was checked in a real scraper or tab.
- [ ] After the deploy, try the live Studio once: File > Back up all projects, File > Export as playable HTML (open the file by double-click), Theme tab. These were tested on a local copy in Chrome, Firefox and WebKit (Playwright), not on the live site.

### Bonus prizes (all optional)

- [ ] **Bonus Blog Prize.** Publish a blog on a third-party platform, in the submission period, saying it is written as part of the Kiroween 2026 hackathon. Notes: `docs/submission/blog-notes.md`. URL: ______________________
- [ ] **Social Blitz.** A post that starts with `#KiroweenHackathon26`. Notes: `docs/submission/social-notes.md`. URL: ______________________
- [ ] **Best Ghost of Kiroween Past.** Only you know whether you registered for Kiroween 2025. Note: a Devpost page snippet says projects started before October 30, including Kiroween 2025 projects, are not eligible. This project started on 2026-11-29, so it is new. Check the prize's own rules to see what it requires.
- [ ] **Best Kiro Crew App.** Needs a separate Kiro Crew app repo that is newly created, under the same GitHub account as the entry. This repo is the Skeleton Crew entry, built with Crew, and is not a Kiro Crew app. It probably does not apply. What it would take: a different, small app repo created in the period, made as a Kiro Crew app, under `evonera`. Read the prize rules before deciding.
- [ ] **Best Startup / Best Student.** Owner-only facts. Read the eligibility text and decide.

### Final

- [ ] Day-of: `git pull`, `pnpm install`, `pnpm check`, `pnpm preflight` (online).
- [ ] Open the four live URLs in a logged-out private window and use each for a minute (Studio: Mystery, quiz builder, `?ai=fake` draft).
- [ ] Check the repo is public and `/.kiro` shows in the file list on GitHub.
- [ ] Confirm no secrets: `git log -p | grep -i "api_key\|FAL_KEY\|xi-api-key"` shows no values.

## Timeline (IST, working back from Dec 3 23:00)

Written Tue Dec 1 (about 02:00 IST), facts updated Wed Dec 2. The rows for days already past are the original plan.

| When (IST) | What |
|---|---|
| Tue Dec 1 | Merge the docs PR. Run `pnpm deploy:cloudflare`. Listen to The Hollow with sound on. Decide the AI demo (fake or a real key). Start the Kiro IDE or CLI to-dos. |
| Tue Dec 1, evening | Re-run `pnpm check` and `pnpm preflight`. |
| Wed Dec 2, morning | Kiro to-dos done. Write-up markers removed. Capture the Crew screen. |
| Wed Dec 2, afternoon | Rehearse the script. Record the Studio, games and third-app clips. |
| Wed Dec 2, evening | Edit. Export. Check length. |
| Thu Dec 3, 10:00 | Upload to YouTube as Public. Check it logged-out. |
| Thu Dec 3, 12:00 | Blog drafted in your own words. |
| Thu Dec 3, 15:00 | Blog published. Social post published. Both URLs noted. |
| Thu Dec 3, 17:00 | Devpost form filled from `devpost-text.md`. Save as draft. |
| Thu Dec 3, 20:00 | `pnpm preflight` online, all PASS. Final look at the four live URLs. |
| Thu Dec 3, 23:00 | **Submit.** Keep the confirmation. |
| Fri Dec 4 to Sat Dec 5 03:30 | Buffer. The real deadline is Dec 5 03:30 IST (Dec 4 2:00 PM PT). Do not plan work here. |
