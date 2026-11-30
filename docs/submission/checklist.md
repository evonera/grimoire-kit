# Submission checklist

Deadline: **Dec 4 2026, 2:00 PM PT = Dec 5 03:30 IST**. Internal deadline: **Dec 3, about 23:00 IST**. Dec 4 and the early hours of Dec 5 are buffer only.

Run `pnpm preflight` (add `--offline` without a network). It prints PASS, WARN or FAIL per check and exits non-zero on any FAIL. State on 2026-11-30 (`2f35357` plus `docs-final`): 10 PASS, 1 WARN, 0 FAIL online. The one WARN is the Kiro write-up markers.

The rules below are paraphrased from the brief. I could not fetch the Devpost rules page (HTTP 403). Re-read https://kiroween.devpost.com/rules once and check this list against it.

## Verified by preflight

Tick when `pnpm preflight` shows PASS on submission day.

- [x] LICENSE exists and is a known OSI licence (MIT). Rule: "OSI licence detectable in About". Preflight reads the file; GitHub's About panel is an owner check below.
- [x] `/.kiro` exists, is tracked (`git ls-files .kiro`, 25 files) and is not ignored (`git check-ignore`). Rule: `/.kiro` at root and not in `.gitignore`.
- [x] At least 2 directories under `apps/`, each with `package.json` and `story.json`: `the-hollow`, `exam-dungeon`. Rule: Skeleton Crew needs 2 separate folders for 2 applications.
- [x] Every `apps/*/story.json` passes the validator with 0 errors and 0 warnings.
- [x] `packages/engine/package.json` has no `dependencies` (skeleton stays lean).
- [x] README mentions the three live URLs.
- [x] The three live URLs return 200 (online run only).
- [x] No genre words in `packages/engine/src` or `packages/ui/src`.
- [x] No tracked `.env` files and no key-looking strings (`FAL_KEY=value`, `sk_...`, `xi-api-key` with a value).
- [ ] WARN: `docs/KIRO-WRITEUP.md` has 6 "Owner to do" markers left (the draft notice and 5 open tasks). Goes to PASS at 0.
- [x] Every asset declared in a `story.json` exists under `apps/<app>/public/`: The Hollow present 16 of 16, Exam Dungeon present 4 of 4. A missing file is a FAIL.

Not covered by preflight (checked by hand during this task):

- [x] `pnpm check` exits 0 (typecheck, tests, validate, build both apps).
- [x] English: README, docs and story text are in English.
- [x] Project created in the submission period: first commit 2026-11-29 (`git log`).

## Owner to do

### Video (largest risk)

- [ ] Listen to The Hollow with sound on, start to end. Nobody has listened to the synthesised audio yet.
- [ ] Re-read `docs/submission/video-script.md`. Rehearse the narration against a timer.
- [ ] Record the third-app clip (`pnpm create-app demo-third ...`) and delete the folder afterwards. Never commit it.
- [ ] Record the Crew dashboard screen (conductor and workers). No copy exists in the repo.
- [ ] Record the full video: about 2:40, never over 3:00. No music unless licensed (the Hollow's own synthesised sound is ours). No third-party trademarks.
- [ ] Check the exported length (under 180 s).
- [ ] Upload to YouTube, visibility **Public**. Open the URL in a logged-out window and confirm it plays.
- [ ] Video URL: ______________________

### Devpost form

- [ ] Open `docs/submission/devpost-text.md`. Paste each field. Match field names to the real form.
- [ ] Team members and roles (not in the repo): ______________________
- [ ] Add the video URL.
- [ ] Add "Try it out" links and the repo URL.
- [ ] Choose category: Skeleton Crew.
- [ ] Confirm GitHub shows "MIT license" in the repo's About panel (the repo is public, `LICENSE` is MIT).
- [ ] Upload screenshots from `docs/screenshots/` (32 files; the `art-*` set shows the SVG backdrops, the `live-*` pair shows the deployed apps).
- [ ] Submit. Keep the confirmation.

### Kiro write-up (5 open tasks, 6 marker phrases in `docs/KIRO-WRITEUP.md`)

- [ ] Kiro IDE or CLI: say what you used it for, or confirm you did not.
- [ ] Run the `story-writer` custom agent once and keep the transcript.
- [ ] Save a `story.json` in the IDE and screenshot a hook firing.
- [ ] Open the repo in Kiro and confirm `grimoire-validator` connects.
- [ ] Install the power `.kiro/powers/grimoire-story-tools/` and use it (needs `GRIMOIRE_REPO` set).
- [ ] Delete the draft notice and each marker you completed. Re-run `pnpm preflight`: the WARN should go.

### AI-generated assets

- [x] Done and disclosed: 13 SVG backdrops written as code, 7 synthesised sounds, no fal.ai or ElevenLabs content. Text is in `README.md` and `docs/submission/devpost-text.md` (Disclosure).
- [ ] Read the disclosure once and confirm it matches how you want to describe your part.

### Bonus prizes (all optional)

- [ ] **Bonus Blog Prize.** Publish a blog on a third-party platform, in the submission period, saying it is written as part of the Kiroween 2026 hackathon. Notes: `docs/submission/blog-notes.md`. URL: ______________________
- [ ] **Social Blitz.** A post that starts with `#KiroweenHackathon26`. Notes: `docs/submission/social-notes.md`. URL: ______________________
- [ ] **Best Ghost of Kiroween Past.** Only you know whether you registered for Kiroween 2025. Note: a Devpost page snippet says projects started before October 30, including Kiroween 2025 projects, are not eligible. This project started on 2026-11-29, so it is new. Check the prize's own rules to see what it requires.
- [ ] **Best Kiro Crew App.** Needs a separate Kiro Crew app repo that is newly created, under the same GitHub account as the entry. This repo is the Skeleton Crew entry, built with Crew, and is not a Kiro Crew app. It probably does not apply. What it would take: a different, small app repo created in the period, made as a Kiro Crew app, under `evonera`. Read the prize rules before deciding.
- [ ] **Best Startup / Best Student.** Owner-only facts. Read the eligibility text and decide.

### Final

- [ ] Day-of: `git pull`, `pnpm install`, `pnpm check`, `pnpm preflight` (online).
- [ ] Open the three live URLs in a logged-out private window and play each for a minute.
- [ ] Check the repo is public and `/.kiro` shows in the file list on GitHub.
- [ ] Confirm no secrets: `git log -p | grep -i "api_key\|FAL_KEY\|xi-api-key"` shows no values.

## Timeline (IST, working back from Dec 3 23:00)

Today is Mon Nov 30 (about 12:35 IST when this was written).

| When (IST) | What |
|---|---|
| Mon Nov 30 | Merge this PR. Listen to The Hollow with sound on. Start the Kiro IDE or CLI to-dos. |
| Tue Dec 1, evening | Re-run `pnpm check` and `pnpm preflight`. |
| Wed Dec 2, morning | Kiro to-dos done. Write-up markers removed. Capture the Crew screen. |
| Wed Dec 2, afternoon | Rehearse the script. Record the third-app clip and the screen takes. |
| Wed Dec 2, evening | Edit. Export. Check length. |
| Thu Dec 3, 10:00 | Upload to YouTube as Public. Check it logged-out. |
| Thu Dec 3, 12:00 | Blog drafted in your own words. |
| Thu Dec 3, 15:00 | Blog published. Social post published. Both URLs noted. |
| Thu Dec 3, 17:00 | Devpost form filled from `devpost-text.md`. Save as draft. |
| Thu Dec 3, 20:00 | `pnpm preflight` online, all PASS. Final look at live URLs. |
| Thu Dec 3, 23:00 | **Submit.** Keep the confirmation. |
| Fri Dec 4 to Sat Dec 5 03:30 | Buffer. The real deadline is Dec 5 03:30 IST (Dec 4 2:00 PM PT). Do not plan work here. |
