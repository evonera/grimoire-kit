# Video script: Grimoire Kit (planned 2:40, hard limit 3:00)

The Studio is the hero. The two games are the proof that it stands on a skeleton. Facts were recomputed from the repo and the live site on 2026-12-01 (main at `f5222e5`, PR #25). Markers: **[OWNER]** is something only the owner can do or decide.

Rules to respect (from the brief, paraphrased; I could not fetch the Devpost rules page, so re-read it before you upload):

- Under 3 minutes. Judges need not watch past 3:00.
- Public on YouTube.
- Shows the project working on the device it was built for: a web app, so record in a desktop browser.
- No third-party trademarks, no copyrighted music. The Hollow's own sound is synthesised by this repo, so it is yours.

**[OWNER] Before you record.**
1. Open The Hollow with sound on and listen from the title to an ending. Nobody has listened to the synthesised audio yet.
2. **A real AI demo.** The video uses `?ai=fake` by default, which draws placeholder images and writes sample text. That is honest if you say so on screen (the caption below does). If you want a real draft or a real backdrop, enter your own key in the Studio, run it once off camera to see the result, and cut that take in. No key and no real call has ever been used while building this repo, so a real run is untested. Do not claim a real run you have not made.
3. The Crew dashboard capture (conductor and workers) does not exist in the repo.

## Timing table (cumulative)

| Part | Starts | Length | Ends | Words |
|---|---|---|---|---|
| 1. Hook | 0:00 | 15 s | 0:15 | 25 |
| 2. Studio demo | 0:15 | 73 s | 1:28 | 113 |
| 3. The two games | 1:28 | 28 s | 1:56 | 44 |
| 4. The skeleton | 1:56 | 19 s | 2:15 | 29 |
| 5. Kiro | 2:15 | 25 s | 2:40 | 53 |
| 6. Close | 2:40 | 5 s | 2:45 | 10 |
| Total | | 2:45 | | 274 |

274 words of narration (limit 330), counted with `wc -w` on the quoted text. That is about 100 words a minute over 2:45, with short silent holds. The film ends at 2:45, 15 s under the hard limit of 3:00. If you run long, cut the snippet cell in Part 2 first. Do not add words.

## Prepare before you record

Pre-record these off camera and cut them in.

| Clip | Length | What |
|---|---|---|
| A. Broken link | 8 s | Make `/tmp/broken.json`: copy `apps/the-hollow/story.json`, change one `"go": "hallway"` in node `arrival` to `"go": "nowhere"`. In the Studio, File > Import it. The validator panel turns red with the E001 message and links to the scene. Never edit the repo file. |
| B. Dungeon wrong answer | 8 s | Exam Dungeon: a wrong answer, a torch goes out, the same room again. |
| C. Third app | 6 s | Speed ramp of the chain below, ending on the final `valid` line. |
| D. Mirror | 10 s | The Hollow to the mirror, see Part 3. |
| E. Quiz CSV | 10 s | Prepare 5 questions as CSV (prompt, four answers, right letter, explanation: check the dialog's own placeholder for the exact column order). Paste into the quiz builder, build, play to an ending. |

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

1. Browser at `https://grimoire-kit.pages.dev/studio/?ai=fake` (desktop, 1280 px wide or more).
2. Browser at `https://grimoire-kit.pages.dev/the-hollow/`, sound on.
3. Browser at `https://grimoire-kit.pages.dev/exam-dungeon/`.
4. Terminal, font 18 or larger, with `pnpm check` already run once.
5. Editor with `apps/exam-dungeon/questions.json` and `packages/engine/package.json` open.
6. Tabs for `https://github.com/evonera/grimoire-kit` and `docs/reviews/README.md` on GitHub.
7. Notifications off. `git status` clean.

## Part 1. Hook (0:00 - 0:15)

**Screen:** the Studio Home grid with the template cards (3 s), then the Mystery template opening (start of Part 2).
**Caption:** `Grimoire Studio: make a story game in the browser. No code.`
**Narration (25 words):**
"A teacher has a quiz. A writer has a mystery. Neither wants to build an engine. Here, each makes a playable game in the browser."

## Part 2. Studio demo (0:15 - 1:28)

| Time | Screen | Narration |
|---|---|---|
| 0:15 - 0:25 (10 s) | Home. Click Mystery. The editor opens: scene list, scene, live preview. | "Pick a template. Mystery opens with a case to fill in." (11 words) |
| 0:25 - 0:35 (10 s) | Edit one line. The preview restarts. Click Play from this scene. | "Edit a line, and the preview follows. Play from here starts at the scene you are on." (17 words) |
| 0:35 - 0:45 (10 s) | **Clip A.** The validator turns red with E001. Click it: it jumps to the scene. | "Break a link and the validator says so, in plain words, before anyone plays." (14 words) |
| 0:45 - 0:53 (8 s) | The Insert menu: add a Choice fork snippet. | "Snippets add a choice fork or a score ending in one click." (12 words) |
| 0:53 - 1:06 (13 s) | **Clip E.** Quiz builder: paste CSV, Build, play to an ending. | "A teacher pastes a list of questions. The quiz builder makes a game with lives, retries and a score." (19 words) |
| 1:06 - 1:28 (22 s) | Draft with AI in `?ai=fake`. Type an idea, show the cost confirm ($0), watch the draft check and repair itself, play it. | "Draft with AI writes a story from one line, then checks it with the same validator and repairs it. This is demo mode, with no key. With your own key, it stays in memory, and every request asks you first." (40 words) |

Part 2 narration is the six cells above read in order (113 words).

**Captions:** `Templates: Mystery, Romance, Adventure, Sci-fi, Study quiz, Blank`, `E001: a choice points at a scene that does not exist`, `AI demo: ?ai=fake. Placeholder output, no key, $0`.
**[OWNER] dependency:** if you want a real AI result here, see the note at the top. Say "demo mode" in your narration if you use `?ai=fake`.

## Part 3. The two games, built on the same skeleton (1:28 - 1:56)

| Time | Screen | Narration |
|---|---|---|
| 1:28 - 1:40 (12 s) | The Hollow title with its ambient sound, then **Clip D**: the mirror scene. "Your reflection blinks. You did not." Hold it 3 s. | "The Hollow is a horror story written by hand. In the attic, your reflection blinks. You did not." (18 words) |
| 1:40 - 1:52 (12 s) | **Clip B.** Exam Dungeon: a wrong answer, a torch goes out, the same room again. | "Exam Dungeon is a study game. Answer wrong, and a torch goes out. A compiler made it from twenty questions." (20 words) |
| 1:52 - 1:56 (4 s) | Studio Home: both games show as templates. | "Both open in the Studio too." (6 words) |

Path for clip D (sanity ends at 3, so the glitch is the low-sanity version): arrival, "Walk around to the garden" (-1), "Kneel at the old well", "Lean in and listen" (-1), "Pick up the brass key", hallway, "Climb the stairs", "Climb to the attic", "Look into the mirror" (-3), "Keep staring" (-2).
**Captions:** `The Hollow: 27 scenes, 7 endings`, `Exam Dungeon: 20 questions become 46 scenes`, `Engine changes between apps: none`.

## Part 4. The skeleton (1:56 - 2:15)

| Time | Screen | Narration |
|---|---|---|
| 1:56 - 2:02 (6 s) | `packages/engine/package.json`, cursor where `dependencies` would be. | "Under all three sits one engine with no runtime dependencies." (10 words) |
| 2:02 - 2:09 (7 s) | **Clip C**: `pnpm create-app`, speed ramp to `valid`. | "A fourth app is one command. Scaffold to validated took nine seconds." (12 words) |
| 2:09 - 2:15 (6 s) | Terminal: last lines of `pnpm check`. | "Three hundred sixty-eight tests keep it honest." (7 words) |

The Studio is the third app, so `pnpm create-app` makes a fourth. Re-time the chain and say your number. If the test count differs on the day (`pnpm test` prints it), change the sentence.
**Captions:** `packages/engine: no runtime dependencies`, `pnpm create-app: about 9 s`.

## Part 5. Kiro (2:15 - 2:40)

| Time | Screen | Note |
|---|---|---|
| 2:15 - 2:22 (7 s) | **[OWNER]** Kiro Crew dashboard: the conductor and its workers. | Capture this screen. No copy is in the repo. |
| 2:22 - 2:33 (11 s) | `docs/reviews/README.md` on GitHub: the table of nine reports, then scroll to the findings list. | Captions: `Code review + UX and security audit on every Studio PR` and `Caught: Jump crash, upload race, key on a shared origin, spend caps, clipped menus` |
| 2:33 - 2:40 (7 s) | `tools/mcp-validator.mjs` beside `.kiro/settings/mcp.json`. | Caption: `MCP: validator server, no dependencies` |

**Narration (53 words):**
"I built this in Kiro Crew. A conductor split the work into twenty five pull requests, one worker each. Before each Studio merge, a separate reviewer and a browser-driven auditor read it. They caught a crash, a lost-edit race and a key readable from a shared origin. The reports are in the repo."

**Do not claim** Kiro IDE, CLI or Web use, a hook firing, the custom agent running or the power being installed unless the owner tasks in `docs/KIRO-WRITEUP.md` are done first.

## Part 6. Close (2:40 - 2:45)

**Screen:** the landing page, then the repo with the MIT licence.
**Caption:** `github.com/evonera/grimoire-kit  |  MIT  |  grimoire-kit.pages.dev`
**Narration (10 words):**
"Grimoire Kit. A skeleton, three apps, open source. Links below."

## Word count

| Part | Words |
|---|---|
| 1 Hook | 25 |
| 2 Studio demo | 113 |
| 3 The two games | 44 |
| 4 Skeleton | 29 |
| 5 Kiro | 53 |
| 6 Close | 10 |
| Total | 274 |

Limit: 330. Check after any edit: put every narration line in a file and run `wc -w` on it.

## Rehearse once with a timer

- Read all narration aloud against the timing table. Each block must end before its part ends. If a block runs over, cut words, never speed up.
- Take each live shot twice. Keep the better one.

## Recording checklist

- [ ] Resolution 1920x1080 or 1280x720, 30 fps, browser at 100% zoom, window at least 1280 px wide so the Studio shows its three columns.
- [ ] OBS: Display or Window Capture, cursor on, MP4. Audio: one mic source. Desktop audio on for the Hollow take only, low under your voice.
- [ ] No music other than The Hollow's own synthesised sound. No third-party trademarks on screen beyond your own GitHub and Kiro windows.
- [ ] Captions burned in, or uploaded to YouTube.
- [ ] Fallbacks. A live page does not load: run `pnpm --filter studio dev` (or the game) locally. `pnpm check` fails on the day: fix it before recording. Over 3:00: cut Part 2's snippet cell and Part 4's test count.
- [ ] Export MP4, H.264, AAC. Check length: `ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 final.mp4` (needs ffmpeg). It must read under 180 s. Aim for 160.
- [ ] YouTube Studio > Create > Upload. Title: "Grimoire Kit: a story-game skeleton, a no-code Studio and two games (Kiroween 2026)". Paste the repo and live links in the description. Visibility **Public**.
- [ ] Open the link in a private window and check it plays and shows under 3:00.
- [ ] Paste the YouTube URL into the Devpost form and into `docs/submission/checklist.md`.
