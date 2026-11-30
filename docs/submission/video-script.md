# Video script: Grimoire Kit (target 2:44, hard limit 3:00)

Facts in this file were checked against the repo on 2026-11-30 (commit `893045b`). Where a shot depends on work that does not exist yet, it is marked **[DEPENDS]**.

Rules to respect (from the brief, paraphrased; I could not fetch the Devpost rules page, so re-read it before you upload):

- Under 3 minutes. Judges need not watch past 3:00.
- Public on YouTube.
- Shows the project working on the device it was built for. This is a web app: record it in a desktop browser on your computer.
- No third-party trademarks, no copyrighted music.

## Timing

| Time | Length | Part |
|---|---|---|
| 0:00 - 0:12 | 12 s | Hook and audience |
| 0:12 - 0:52 | 40 s | The skeleton |
| 0:52 - 1:32 | 40 s | The Hollow |
| 1:32 - 2:02 | 30 s | Exam Dungeon |
| 2:02 - 2:09 | 7 s | Third app |
| 2:09 - 2:34 | 25 s | Kiro |
| 2:34 - 2:44 | 10 s | Close |

Narration speed: about 150 words per minute. Each narration block below is written to fit its slot. Read it once with a timer, then trim.

## Before you record

Windows, left to right on one desktop, each already open:

1. Browser window A, 1280x800 (or larger), at `https://evonera.github.io/grimoire-kit/the-hollow/` (fresh load, do not click Begin yet).
2. Browser window B at `https://evonera.github.io/grimoire-kit/exam-dungeon/`.
3. Browser tab C at `https://evonera.github.io/grimoire-kit/` (landing page, for the close).
4. Editor (Kiro IDE or any) with the repo open at `/Users/shakthi/.kiro/crew/workspace/grimoire-kit`. Open these tabs: `packages/engine/package.json`, `apps/the-hollow/story.json` (scrolled to the `arrival` node, line numbers on), `packages/engine/test/pbt.test.ts`.
5. Terminal, repo root, font size 18 or larger, clear screen. Have these ready to paste (put them in a text file, not in your head):

```bash
# shot 2: engine has no dependencies, repo is green
cat packages/engine/package.json
pnpm check

# shot 3: break an edge, catch it, restore it
pnpm validate apps/the-hollow/story.json
git checkout apps/the-hollow/story.json

# shot 4: one property test run
pnpm exec vitest run packages/engine/test/pbt.test.ts

# shot 9 (record this beforehand, see "Third app")
pnpm create-app demo-third && pnpm install && pnpm --filter demo-third exec tsc --noEmit && pnpm --filter demo-third exec vite build && pnpm validate
```

6. Browser tab D with the GitHub repo `https://github.com/evonera/grimoire-kit`, and tab E with `https://github.com/evonera/grimoire-kit/pulls?q=is%3Apr` (PR list).
7. Turn off notifications. Hide bookmarks, other tabs, and your name in the terminal prompt if you want.
8. Run `git status` once. It must be clean, or the `git checkout` shot will look odd.

Known state of the project today (do not claim more in the video):

- No image or sound files exist. The apps use CSS backdrops and effects. `apps/*/assets.manifest.json` and `apps/*/public/assets/` are absent. **[DEPENDS]** If art and sound are generated before you record, redo the Hollow and Dungeon shots with them and update the narration. If not, do not say "art" or "sound" anywhere.
- No CI. Gate is `pnpm check`.
- Test count: 166 on `main` at `893045b` (149 in the root run, 17 in the tools run). This PR adds 10 preflight tests. Read the number off the screen when you record and say that number.

## Shots

### Part 1. Hook (0:00 - 0:12)

**Shot 1.** Landing page tab C, then cut to The Hollow title screen.
**On screen action:** landing page for 3 s, then window A title screen ("The Hollow").
**Caption:** `Grimoire Kit: a story-game skeleton. Two apps. One engine.`
**Narration (about 28 words):**
"If you teach, or write, and you want a story or a study game, you should not have to write an engine first. Grimoire Kit is that engine, with two games built on it."

### Part 2. The skeleton (0:12 - 0:52)

**Shot 2 (0:12 - 0:22).** Editor on `packages/engine/package.json`; then terminal `cat packages/engine/package.json`.
**Action:** cursor highlights that there is no `dependencies` key (there is only `peerDependencies` with optional `ajv`, and `devDependencies`).
**Caption:** `packages/engine: no runtime dependencies`
**Narration:** "The engine is a TypeScript package with no runtime dependencies. A story is one JSON file. The engine plays it, saves it and rolls it back."

**Shot 3 (0:22 - 0:32).** Terminal: `pnpm check`. Do not wait for it. It takes a few seconds (typecheck, tests, validate, build both apps); speed-ramp to the final line. If you want the result live, run it once before the take and show the last lines.
**Caption:** `pnpm check: typecheck, tests, validate, build both apps`
**Narration:** "One command checks everything: types, tests, story validation, and a build of both apps."

**Shot 4 (0:32 - 0:44).** Editor: in `apps/the-hollow/story.json`, in node `arrival`, change the first `"go": "hallway"` to `"go": "nowhere"` and save. Terminal: `pnpm validate apps/the-hollow/story.json`.
**Expected output (checked):** `E001 [arrival]: choice target "nowhere" does not exist`
Then `git checkout apps/the-hollow/story.json` and run the validate again: `valid (0 errors, 0 warnings)`.
**Caption:** `Validator rule E001: a choice points at a node that does not exist`
**Narration:** "A broken link between two scenes is caught before anyone plays. There are twelve error codes and three warnings."

**Shot 5 (0:44 - 0:52).** Terminal: `pnpm exec vitest run packages/engine/test/pbt.test.ts` (about 1 s). Show `9 passed`.
**Caption:** `Property tests: random stories, save/load, rollback, no crashes`
**Narration:** "Property tests generate random stories to check that saving, loading and rollback always agree. They found real bugs in this project."

### Part 3. The Hollow (0:52 - 1:32)

**Shot 6 (0:52 - 1:32).** Window A.
- 0:52 Title screen. Click Begin (or press the start key). 3 s.
- 0:55 Read one line, make one choice. Pick a path that costs sanity so the candle in the top HUD visibly shrinks. 12 s.
- 1:07 Open the **Map** button (bottom toolbar). The story map is an SVG of the 27 nodes. Click a late node whose id ends in `_loud` or `mirror_deep` to warp there. These are the low-sanity nodes with `glitch` and `shake` effects. Let the glitch run 4 s. 12 s total.
- 1:19 Open **History**, or press Back once to show rollback. 4 s. Then use the map to warp to an ending node (for example `ending_escape`, "Out Before Midnight"). Show the ending card. 9 s.
**Captions:** `The Hollow: 27 nodes, 7 endings, written by hand`, `Sanity candle: a variable the story reads`, `Story map: warp to any node`
**Narration (about 95 words, fits 40 s only if you read fast; cut a sentence if needed):**
"The Hollow is a five-minute horror story. You visit your grandmother's house, and the house remembers you. Each choice can cost sanity. The candle shows it. When sanity is low, the story switches to louder versions of the same rooms, with a glitch. There are seven endings, one of them secret. The story map shows every scene. You can jump to any of them, which is how I test it. Same story file, no engine code."

**[DEPENDS]** If art and audio are generated, say so here and show them. Otherwise stay silent about them.

### Part 4. Exam Dungeon (1:32 - 2:02)

**Shot 7 (1:32 - 2:02).** Window B.
- 1:32 Title screen. Begin. 3 s.
- 1:35 Answer the first question right. 5 s.
- 1:40 Answer the next one wrong. A torch is lost (HUD) and a Warden line appears. Show the HUD with score, torch and keys. 8 s.
- 1:48 Show the retry: the same room again. 3 s.
- 1:51 Then cut to a finished run (record it beforehand; click through quickly) and show an ending screen with `Rank: ...` (ranks are Torchbearer, Delver, Cartographer, Buried). 8 s.
- 1:59 Quick cut to editor: `apps/exam-dungeon/questions.json` (20 questions) beside the generated `story.json`. 3 s.
**Captions:** `Exam Dungeon: 20 questions become 46 nodes`, `Wrong answer: lose a torch, try again`, `Engine changes: none`
**Narration (about 70 words):**
"Exam Dungeon is a study game. The teacher writes twenty questions in a list. A small compiler turns them into the same kind of story file. Each room is a question. A wrong answer costs a torch. Every fifth right answer gives a key. Run out of torches and the dungeon ends. Your rank depends on what is left. This app changed nothing in the engine."

Note: the dungeon shows no map on purpose (`showMap={false}`), because a map would let players warp past questions. Do not open one.

### Part 5. Third app (2:02 - 2:09)

**Shot 8 (2:02 - 2:09).** Pre-recorded, speed-ramped screen capture of the real command chain (see below). Show the terminal output and the final `valid (0 errors, 0 warnings)` for `demo-third`, then 1 s of the browser at `http://localhost:5173` showing the starter story.
**Caption:** `pnpm create-app: a third app in 7 seconds of tooling`
**Narration:** "A third app takes one command. The scaffold, install, type check and build took seven seconds on my machine."

How to record this for real, off camera, ahead of time:

```bash
git switch -c video-third-app          # throwaway branch
pnpm create-app demo-third
pnpm install
time (pnpm --filter demo-third exec tsc --noEmit && pnpm --filter demo-third exec vite build)
pnpm validate
pnpm --filter demo-third dev           # optional: show the browser
# afterwards: delete it, never commit it
git switch main && git branch -D video-third-app && rm -rf apps/demo-third
```

The README's measured table (1 + 2 + 2 + 1 + 1 = 7 s) was taken with a warm pnpm store. Re-time it on the day. If your number differs, say your number. Do not run this live in the take.

### Part 6. Kiro (2:09 - 2:34)

**Shot 9 (2:09 - 2:34).** Fast cuts, 3 to 5 s each. Everything shown must exist today.
- Crew dashboard: the conductor session with its list of work items and worker sessions. **Owner to do:** capture this screen (no copy of it is in the repo).
- GitHub PR list (tab E): 13 merged PRs.
- `KIRO.md`, the "Independent review" entry, then `packages/ui/src` showing plain CSS: caption `Reviewer found Tailwind classes with no Tailwind installed. Built CSS: 973 bytes.`
- `.kiro/specs/story-format/requirements.md` then the test file: caption `Spec properties became property tests`.
- `tools/mcp-validator.mjs` and `.kiro/settings/mcp.json`: caption `MCP: validator server, no dependencies`.
- `packages/engine/test/history.test.ts`: caption `Found by a test: history grew exponentially, 4 GB heap`.
**Narration (about 60 words):**
"I built this in Kiro Crew. A conductor split the work. One worker took each piece and opened a pull request. A separate reviewer found that the interface used Tailwind classes, but Tailwind was never installed. Specs became tests. A validator runs as an MCP server. Property tests found a memory bug that grew exponentially, and an array hole that crashed the validator."

**Do not claim** Kiro IDE, CLI or Web use, hooks firing, the custom agent running, or the power being installed unless you have done the owner to-dos in `docs/KIRO-WRITEUP.md` first. If you have, add one shot each (screenshot of the hook firing, the agent transcript, the power installed).

### Part 7. Close (2:34 - 2:44)

**Shot 10.** Landing page tab C, then the GitHub repo tab D (show the MIT licence and the `.kiro` folder in the file list).
**Caption:** `github.com/evonera/grimoire-kit  |  MIT  |  evonera.github.io/grimoire-kit`
**Narration:** "Grimoire Kit is open source under MIT. Two apps, one engine, no engine changes between them. Try them in the browser. The links are below."

## Recording checklist

- [ ] Resolution: record at 1920x1080 or 1280x720, 30 fps. For browser shots, a 1280x800 window scaled to fit is fine. Use the same zoom (100%) for all browser shots.
- [ ] OBS: Scene with Display Capture (or Window Capture). Settings > Video: base and output 1920x1080 (or 1280x720), 30 fps. Output: MP4 (or MKV and remux), CBR 8000 kbps for 1080p. Audio: one mic source only, desktop audio off (the apps play no sound today).
- [ ] Mouse cursor visible: OBS Display Capture "Capture Cursor" on. Move it slowly. If you can, enable click highlights.
- [ ] No music, unless you have its licence. The safest choice is no music. Do not use any song, game audio or stock clip you do not own.
- [ ] No third-party trademarks on screen: close tabs and windows that show other logos. The Kiro and GitHub UI may appear where you are showing your own work. Do not show the Kiro or AWS logo as decoration.
- [ ] Mic: record narration in a quiet room, or record it separately and lay it over the screen capture. Do a 10-second test and play it back.
- [ ] Captions: burn them in with your editor, or use YouTube's caption upload. Plain white text on a dark bar is enough.
- [ ] Read the whole narration against a timer before you record the screen. Target 2:44. If over 2:50, cut shot 9 first, then part of shot 7.
- [ ] Take each shot twice. Keep the better one.
- [ ] Fallback if a step fails:
  - The live page does not load: run `pnpm --filter the-hollow dev` and use `http://localhost:5173`; say nothing about it.
  - `pnpm check` is slow or fails on the day: show a pre-recorded run of it.
  - The break-an-edge shot misbehaves: run `git checkout apps/the-hollow/story.json` and `git status` to confirm it is clean, then retake.
  - The third-app shot fails: use the take you recorded earlier; keep it in the raw folder.
  - Running over 3:00: drop Part 6 captions to three, drop the history shot in Part 3.
- [ ] Export: MP4, H.264, AAC audio, 1080p.
- [ ] Check length on the exported file before you upload: `ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 final.mp4` (needs ffmpeg), or read it in the file's info panel. It must read under 180 seconds. Aim for 164 to 170.
- [ ] Upload to YouTube: Studio > Create > Upload. Title: "Grimoire Kit: a story-game skeleton, two apps (Kiroween 2026)". In the description paste the repo and live links. Visibility: set **Public** (not Unlisted, not Private). Audience: "No, it's not made for kids". Wait for processing to finish.
- [ ] After upload, open the link in a private (logged-out) window and check that it plays and shows under 3:00 in the player.
- [ ] Paste the YouTube URL in the Devpost form and in `docs/submission/checklist.md`.
