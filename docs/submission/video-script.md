
# Video script: Grimoire Kit (planned 2:30, ceiling 2:40, hard limit 3:00)

Facts here were recomputed from the repo on 2026-11-30 (main at `2f35357`, plus `docs-final`). Markers: **[OWNER]** marks something only the owner can do.

Rules to respect (from the brief, paraphrased; I could not fetch the Devpost rules page, so re-read it before you upload):

- Under 3 minutes. Judges need not watch past 3:00.
- Public on YouTube.
- Shows the project working on the device it was built for. This is a web app: record it in a desktop browser.
- No third-party trademarks, no copyrighted music. The Hollow's own sound is synthesised by this repo, so it is yours to use.

**[OWNER] Before anything else: open The Hollow with sound on and listen from the title to an ending. Nobody has listened to the synthesised audio yet. If a sound is bad, mute it in the take or run `pnpm gen:audio` after editing `tools/gen-audio.mjs`.**

## Timing table (cumulative)

| Part | Starts | Length | Ends |
|---|---|---|---|
| 1. Hook | 0:00 | 12 s | 0:12 |
| 2. Skeleton | 0:12 | 25 s | 0:37 |
| 3. The Hollow | 0:37 | 38 s | 1:15 |
| 4. Exam Dungeon | 1:15 | 32 s | 1:47 |
| 5. Third app | 1:47 | 8 s | 1:55 |
| 6. Kiro | 1:55 | 25 s | 2:20 |
| 7. Close | 2:20 | 10 s | 2:30 |

Planned end 2:30. The 10 s slack to the 2:40 ceiling is for pauses. Narration is 256 words in total (counts under each block), about 100 words per minute over 2:30, with silent holds. Do not add words.

## Prepare before you record

Pre-record these clips off camera. They are cut in, not performed live.

| Clip | Length | What |
|---|---|---|
| A. Broken edge | 6 s | Terminal capture. In `apps/the-hollow/story.json`, node `arrival`, change a `"go": "hallway"` to `"go": "nowhere"`, run `pnpm validate apps/the-hollow/story.json`. Show `E001 [arrival]: choice target "nowhere" does not exist`. Then `git checkout apps/the-hollow/story.json`. Record only the output. |
| B. Dungeon run | 8 s | A finished Exam Dungeon run to an ending with a `Rank: ...` line (ranks: Torchbearer, Delver, Cartographer, Buried). Click through fast and keep the last 8 s. |
| C. Third app | 8 s | Speed ramp of the real chain below, ending on the final `valid` line. |
| D. Hollow path | 12 s | The Hollow from the title to the mirror, see Part 3. |

Third app chain (throwaway branch, never commit it):

```bash
git switch -c video-third-app
pnpm create-app demo-third
pnpm install
pnpm --filter demo-third exec tsc --noEmit && pnpm --filter demo-third exec vite build
pnpm validate
git switch main && git branch -D video-third-app && rm -rf apps/demo-third
```

Measured on 2026-11-30 on a warm pnpm store: 0.9 + 1.9 + 2.7 + 2.3 + 1.5 = 9.3 s. Re-time it and say your number.

Windows open, each already loaded:

1. Browser A at `https://evonera.github.io/grimoire-kit/the-hollow/` (fresh load, sound on).
2. Browser B at `https://evonera.github.io/grimoire-kit/exam-dungeon/`.
3. Browser tab C at `https://evonera.github.io/grimoire-kit/`.
4. Editor with the repo at `/Users/shakthi/.kiro/crew/workspace/grimoire-kit`, tabs: `apps/the-hollow/story.json` (scrolled to node `arrival`), `packages/engine/package.json`, `packages/engine/test/pbt.test.ts`, `packages/engine/test/history.test.ts`.
5. Terminal, font 18 or larger, with `pnpm check` already run once so the last lines are on screen (3 s on camera, never wait for it live), and `pnpm exec vitest run packages/engine/test/pbt.test.ts` ready (about 1 s, it prints `9 passed`).
6. Tabs for `https://github.com/evonera/grimoire-kit` and for the PR list `https://github.com/evonera/grimoire-kit/pulls?q=is%3Apr+is%3Amerged` (shows 18 merged before this docs PR).
7. Notifications off. `git status` clean.

## Part 1. Hook (0:00 - 0:12)

**Screen:** landing page (tab C) 3 s, then The Hollow title screen with its ambient sound 9 s.
**Caption:** `Grimoire Kit: a story-game skeleton. Two apps. One engine.`
**Narration (25 words):**
"If you teach or write, you should not have to build an engine first. Grimoire Kit is that engine. Here are two games on it."

## Part 2. The skeleton (0:12 - 0:37)

| Time | Screen | Narration |
|---|---|---|
| 0:12 - 0:19 (7 s) | Editor on `apps/the-hollow/story.json`, node `arrival` | "A story is one JSON file." |
| 0:19 - 0:25 (6 s) | `packages/engine/package.json`, cursor on the missing `dependencies` key | "The engine that plays it has no runtime dependencies." |
| 0:25 - 0:31 (6 s) | **Clip A**, pre-recorded: the E001 error | "A broken link between two scenes is caught before anyone plays." |
| 0:31 - 0:34 (3 s) | Terminal, last lines of `pnpm check` | "One command checks everything." |
| 0:34 - 0:37 (3 s) | Zoom on the `9 passed` line of the property tests | "Property tests found real bugs." |

**Narration (35 words):** the five lines above, read in order.
**Captions:** `packages/engine: no runtime dependencies`, `E001: a choice points at a node that does not exist`, `pnpm check: typecheck, tests, validate, build both apps`.

## Part 3. The Hollow (0:37 - 1:15)

| Time | Screen |
|---|---|
| 0:37 - 0:45 (8 s) | Title screen, ambient sound audible. Press Begin. |
| 0:45 - 0:53 (8 s) | First choice, "Walk around to the garden". The candle in the HUD drops by one. |
| 0:53 - 1:07 (14 s) | **Clip D** from the attic: "Look into the mirror". The mirror scene reads "Your reflection blinks. You did not." Hold it 4 s. Choose "Keep staring": the glitch and shake start, and the house reads your sanity back to you. |
| 1:07 - 1:15 (8 s) | Choose "Smile back". Show the ending card "Two of Us". |

Path for clip D (sanity ends at 3, so the glitch is the low-sanity version): arrival, "Walk around to the garden" (-1), "Kneel at the old well", "Lean in and listen" (-1), "Pick up the brass key", hallway, "Climb the stairs", "Climb to the attic", "Look into the mirror" (-3), "Keep staring" (-2). You can skip the Map button here; save it for the Kiro part if you need a filler.
**Captions:** `The Hollow: 27 nodes, 7 endings, written by hand`, `Sanity: a variable the story reads`.
**Narration (59 words):**
"The Hollow is a five-minute horror story. Your grandmother's house remembers you. Every choice can cost sanity, and the candle shows it. In the attic there is a mirror. Your reflection blinks. You did not. The lower your sanity, the louder the rooms get. There are seven endings, one of them secret. All of it is one story file."

Mix: keep the Hollow's ambient sound low under the voice. It is the only audio in the film besides your voice.

## Part 4. Exam Dungeon (1:15 - 1:47)

The wrong answer is the centrepiece. It gets 12 s, of which the second room is held for a full 8 s.

| Time | Screen |
|---|---|
| 1:15 - 1:19 (4 s) | Title, Begin, then a right answer. HUD shows 5 torches, score and keys. |
| 1:19 - 1:23 (4 s) | Click a wrong answer. A torch goes out (5 to 4). The Warden speaks, for example "The Warden laughs, low and dry. No." |
| 1:23 - 1:31 (8 s) | Same room again, held. Do not click. Let the HUD, the wall text and the flicker sit on screen. |
| 1:31 - 1:39 (8 s) | **Clip B**: a finished run, ending with `Rank: ...`. |
| 1:39 - 1:47 (8 s) | Editor: `apps/exam-dungeon/questions.json` (20 questions) beside the generated `story.json` (46 nodes). |

The Dungeon has no map and no audio on purpose. Do not open a map.
**Captions:** `Exam Dungeon: 20 questions become 46 nodes`, `Wrong answer: a torch goes out`, `Engine changes: none`.
**Narration (44 words), in three pieces, with silence during the 8 s hold:**

- 1:15 - 1:23: "Exam Dungeon is a study game. Answer wrong, and a torch goes out. The Warden speaks." (16 words)
- 1:23 - 1:31: nothing. Let the room sit.
- 1:31 - 1:39: "Right answers earn keys. Your rank depends on the torches you keep." (12 words)
- 1:39 - 1:47: "A teacher writes twenty questions. A compiler makes the story file. The engine did not change." (16 words)

## Part 5. Third app (1:47 - 1:55)

**Screen:** **Clip C**, speed ramp, ending on `valid (0 errors, 0 warnings)`.
**Caption:** `pnpm create-app: scaffold, install, check, build, validate in about 9 s`
**Narration (16 words):**
"A third app is one command. Scaffold, install, type check, build and validate took nine seconds."

## Part 6. Kiro (1:55 - 2:20)

Four cuts, no more.

| Time | Screen | Note |
|---|---|---|
| 1:55 - 2:02 (7 s) | Kiro Crew dashboard: the conductor and its worker sessions | **[OWNER]** capture this screen. No copy is in the repo. |
| 2:02 - 2:08 (6 s) | `KIRO.md`, "Independent review" entry, then `packages/ui/src` plain CSS | Caption: `Reviewer: Tailwind classes, no Tailwind installed. Built CSS: 973 bytes.` |
| 2:08 - 2:14 (6 s) | `packages/engine/test/history.test.ts` and `pbt.test.ts` | Caption: `Found by tests: a 4 GB history blow-up, an array hole that crashed the validator` |
| 2:14 - 2:20 (6 s) | `tools/mcp-validator.mjs` and `.kiro/settings/mcp.json` | Caption: `MCP: validator server, no dependencies` |

**Narration (54 words):**
"I built this in Kiro Crew. A conductor split the work, and a worker opened each pull request. A separate reviewer found Tailwind classes with no Tailwind installed, a 973 byte stylesheet. Property tests caught a memory blow-up and an array hole that crashed the validator. And the validator runs as an MCP server."

**Do not claim** Kiro IDE, CLI or Web use, a hook firing, the custom agent running or the power being installed unless you have done those owner tasks in `docs/KIRO-WRITEUP.md` first. If you have, add one 4 s shot each by cutting the history shot.

## Part 7. Close (2:20 - 2:30)

**Screen:** landing page (tab C) 4 s, then the GitHub repo (tab D) showing the MIT licence and the `.kiro` folder 6 s.
**Caption:** `github.com/evonera/grimoire-kit  |  MIT  |  evonera.github.io/grimoire-kit`
**Narration (23 words):**
"Grimoire Kit is open source under MIT. Two apps, one engine. The Hollow has sound, so open it with sound on. Links below."

## Word count

| Part | Words |
|---|---|
| 1 Hook | 25 |
| 2 Skeleton | 35 |
| 3 Hollow | 59 |
| 4 Dungeon | 44 |
| 5 Third app | 16 |
| 6 Kiro | 54 |
| 7 Close | 23 |
| Total | 256 |

(Counted with `wc -w` on the narration text, ignoring captions.) Limit was 330.

## Rehearse once with a timer

- Read all narration aloud against the table above. Each block must end before its part ends. If a block runs over, cut words, never speed up.
- Take each live shot twice. Keep the better one.

## Recording checklist

- [ ] Resolution 1920x1080 or 1280x720, 30 fps, browser at 100% zoom.
- [ ] OBS: Display or Window Capture, cursor on, MP4, CBR 8000 kbps at 1080p. Audio: one mic source. **Desktop audio on for the Hollow take only** (it plays sound now), and low in the mix under your voice.
- [ ] No music other than the Hollow's own synthesised sound. No third-party trademarks on screen beyond your own GitHub and Kiro windows. Do not show the Kiro or AWS logo as decoration.
- [ ] Record narration in a quiet room, or record it separately and lay it over. Test 10 s first.
- [ ] Captions burned in, or uploaded to YouTube. Plain white text on a dark bar is enough.
- [ ] Fallbacks. Live page does not load: run `pnpm --filter the-hollow dev` and use `http://localhost:5173`. `pnpm check` fails on the day: fix it before recording, do not show a red run. Over 3:00: cut Part 6 to two cuts, then drop the second half of Part 4.
- [ ] Export MP4, H.264, AAC, 1080p. Check length: `ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 final.mp4` (needs ffmpeg). It must read under 180 s. Aim for 150 to 160.
- [ ] YouTube Studio > Create > Upload. Title: "Grimoire Kit: a story-game skeleton, two apps (Kiroween 2026)". Paste the repo and live links in the description. Visibility **Public**. Audience: "No, it's not made for kids". Wait for processing.
- [ ] Open the link in a private window and check it plays and shows under 3:00.
- [ ] Paste the YouTube URL into the Devpost form and into `docs/submission/checklist.md`.
