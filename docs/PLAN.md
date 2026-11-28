# Grimoire Kit — Improved Build Plan (Kiroween 2026, Skeleton Crew)

*Updated November 29, 2026. Submission closes December 4, 2:00 PM PT — that is ~5.5 days from now. This plan is cut to fit.*

## 0. The one decision that shapes everything

**Build the skeleton ourselves. Do not fork Ren'Py, Tuesday JS, or any engine.** Reasons:

- Ren'Py is Python/desktop. Our stack is web (TanStack Start + Cloudflare + Convex). A port is a trap in 5 days.
- The category is judged on *your skeleton's* clarity and versatility. A fork reads as "rebranded existing engine" and directly hurts Innovation and Technological Implementation scores. The rules also require disclosure of pre-existing code.
- Tuesday JS and Ren'Py are worth **stealing ideas from**, not code from: Tuesday JS's node/scene graph editor UX, Ren'Py's `screen language` (runtime-swappable UI), transitions, and save-slot model. Ren'Py's docs are our feature checklist: what does a VN engine actually need (say/scene/menu/jump/labels, variables, rollback, auto-forward, skip, text speed, transitions, audio channels).

**What we DO reuse (as libraries, disclosed in README):**

| Need | Library | Why |
|---|---|---|
| Branching story format | [ink](https://github.com/inkle/ink) + [inkjs](https://github.com/y-lohse/inkjs) | Battle-tested narrative runtime: choices, variables, visits, threads, save via story state JSON. We do not hand-roll a choice tree. Ink is also a great "skeleton boundary": story data in, events out. |
| Node-graph authoring editor | [xyflow](https://github.com/xyflow/xyflow) (React Flow) | The visual story editor. Tuesday JS proves a scene-graph editor is the core of a VN maker; React Flow gives us the graph for free. |
| Audio | [howler.js](https://github.com/goldfire/howler.js) | Cross-browser audio, sprite support, per-channel volume. Do NOT add pixijs/pixi-sound — we don't need Pixi's rendering weight; scenes are DOM/CSS + img. |
| Property-based tests | [fast-check](https://github.com/dubzzz/fast-check) | Judges explicitly ask about PBT. We generate random stories/choice sequences and assert engine invariants (state only via transitions, save/load round-trips identical, no dead ends unless declared). |
| Spooky text/visual FX | `tailwindcss-text-glitch` + small custom CSS | Costume flavor without a rendering engine. |
| Skipped | pixijs, WebStory-Engine, chapbook, twinejs, TextFX, simple-visual-novel | Either a whole rendering stack we don't need, or Ink/Twine-adjacent tools whose scope we already cover. Cloning them eats days we don't have. |

## 1. What the skeleton is (the contract)

**Name: Grimoire Kit.** A spec-driven, headless story engine + themed UI shell + authoring tools. It knows nothing about horror, quizzes, or any genre.

```
skeleton/
  packages/
    engine/        # headless runtime: ink runtime adapter, state, event bus, save/load
    ui/            # React UI shell: dialogue box, choice menu, history, settings, theme tokens
    editor/        # xyflow story editor, ink compile step, story validator
    assets/        # AI asset pipeline (see §3) — CLI, no runtime AI
    cli/           # `grimoire new`, `grimoire validate`, `grimoire assets`
apps/
  the-hollow/       # App 1: horror visual novel
  exam-dungeon/     # App 2: study/quiz tool, plays like a dungeon crawl
.kiro/
  specs/ steering/ hooks/     # required at repo root, NOT gitignored
```

Engine boundary (this is the doc judges will read first):
- **In** (story events): `say`, `scene`, `menu`, `setVar`, `audio`, `fx`, `end`.
- **Out** (app hooks): themes, custom node types, asset resolvers, save adapters (localStorage / Convex).
- Apps configure: theme tokens, sprite/scene asset packs, custom node renderers, save backend.

**App 2 re-pitch (stronger than "quiz"):** "Exam Dungeon" — same engine, ink story authored from a JSON question bank; scenes are rooms in a dungeon, wrong answers cost torch light (state var), right answers unlock doors. It looks and feels like a game, not a quiz. This maximizes the "two unrelated apps" impression while staying tiny to build.

**Optional third flex (only if on schedule):** a 20-line "hello third app" example in the README — build a tiny interactive fiction from scratch in 10 minutes, on camera, for the video. This is the single cheapest big Presentation win.

## 2. Stack (already your muscle memory)

TanStack Start (React 19) on Cloudflare Workers · Convex for saves/leaderboards/story sharing · R2 for asset storage · shadcn/ui + Tailwind 4 · howler · xyflow · inkjs · fast-check.

Cost guardrail (you're on Convex free plan): saves only, one write per checkpoint, no polling; assets are static files in R2, generated once at build time, never at runtime.

## 3. AI asset pipeline (the differentiator)

Research results — [fal.ai](https://fal.ai/learn/tools/flux-image-generation-api) pricing: FLUX 3 at **$0.048 per image** ($0.048/1K images? no — $0.048 per image at ~1MP), FLUX 2 Flash at **$0.005 per image**, FLUX 2 Pro ~$0.03/image. [ElevenLabs SFX API](https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert) for sound effects. Music: [Suno V6 API](https://fenced.ai/blogs/scoring-indie-game-suno-v6-api/) or [MusicAPI at $0.06–0.18/track](https://musicapi.ai/blog/ai-music-for-game-developers) — or skip paid music and use SFX + ambient loops.

**Architecture: build-time generation, not runtime.**

```
grimoire assets prompts.yaml     # reads scene descriptions from the ink story
                                 # -> generates images (fal FLUX 2 Flash, $0.005 each)
                                 # -> generates SFX (ElevenLabs)
                                 # -> writes to /public/assets + a manifest.json
```

- Both apps' full asset budget: ~60 images + ~20 SFX ≈ **$1.50**. Generate once, commit, serve statically. Judges test a deployed app with zero AI spend.
- The pipeline is a *skeleton feature*: any app author describes assets in YAML, runs one command, gets a manifest. That's a real "versatility" story, and it's cheap.
- Consistency trick for characters: generate a character reference sheet first, then use fal's image-edit/reference endpoints to keep faces consistent across scenes.
- Voice acting: optional; ElevenLabs TTS exists but adds cost and sync complexity. Skip unless ahead of schedule. Typewriter text + SFX is enough atmosphere.

**Do not put API keys anywhere judges can reach.** The pipeline runs on your machine; the deployed apps only read the committed manifest and files.

## 4. Kiro usage plan (20% of the score — write it as you go, not at the end)

| Kiro feature | Concrete use |
|---|---|
| Spec-driven dev | `.kiro/specs/` for the engine contract, the editor, and each app. The engine's spec IS the skeleton's README material. |
| Steering docs | `.kiro/steering/` defining engine conventions, theme tokens, ink style rules. |
| Hooks | `.kiro/hooks/`: on-save story validation, PBT run on engine changes, asset-manifest freshness check. |
| Kiro Crew | You are literally building in it. Use background subagents for asset-prompt drafting and app-2 question-bank authoring; record the session history as evidence. Consider the Best Kiro Crew App bonus — but note the rules want a *separate* repo for the Crew app; the two-app-folder rule applies to the main repo. Only pursue if days appear. |
| PBT | fast-check invariants: save/load round-trip, no unreachable endings, choice trees always resolve, theme token validity. |

Keep a `KIRO.md` log from day 1 — one paragraph per work session. The final write-up is then assembled, not remembered.

## 5. Schedule (5.5 days, quality-first, deadline-aware)

| Day | Focus | Done means |
|---|---|---|
| **Nov 29 (today)** | Repo scaffold, `.kiro` specs + steering, engine spec written, inkjs spike running headless in vitest | Engine contract test passes |
| **Nov 30** | Engine + UI shell: say/menu/scene nodes, save via localStorage, theme tokens, first ugly story playable | Play a hand-written ink story in the browser |
| **Dec 1** | Asset pipeline + generate both apps' assets; editor (xyflow) MVP: load story, view graph, edit text | `grimoire assets` produces committed manifest |
| **Dec 2** | App 1 "The Hollow": full horror story (10–15 min play), audio, glitch styling, save | Playable end to end |
| **Dec 3** | App 2 "Exam Dungeon": question-bank → ink compiler, dungeon theme; PBT suite green; deploy both (Cloudflare) | Both apps live at public URLs |
| **Dec 4 (morning PT)** | Video (≤3 min: skeleton pitch → horror app → study app → "third app in 10 minutes" if recorded), README, Devpost submit before 2 PM PT | Submitted |

Contingency: if Dec 2 overruns, shrink App 1's story to 5 minutes and spend the saved time on the video. A short great story beats a long mediocre one. The editor is the most likely cut — a minimal read-only graph view is acceptable; the AI asset pipeline is the better differentiator to protect.

## 6. Must-not-forget checklist (each is a disqualification or score-killer)

- `/.kiro` at repo root, NOT in `.gitignore` — disqualification risk.
- Two app folders in one repo, both depending on `skeleton/` packages, no copied code.
- Open-source license visible in the repo About section.
- Public GitHub repo, live URLs for both apps, <3 min YouTube video, English text description.
- Disclose all third-party libraries and any AI-generated assets (state the tools and that assets were generated during the submission period).
- New project created after Oct 30 — do not reuse code from Makan Match; the stack knowledge transfers, the code must not.
- Blog bonus: a short post on dev.to ("Building a story-engine skeleton for Kiroween 2026") is cheap and enters the 100-prize pool. Social blitz: one post starting with `#KiroweenHackathon26`.
- Both apps must be installed-and-runnable by judges: deployed URL + repo README with `pnpm install && pnpm dev`.

## 7. Judging criteria → plan moves (each is 20%)

- **Impact**: the "third app in 10 minutes" demo is the whole argument — the skeleton makes non-game tools (training, onboarding, study) buildable fast.
- **Tech implementation**: this is the Kiro-usage table in §4; the spec-first engine + PBT + hooks is a genuinely deep answer.
- **Design**: one polished horror UI (App 1) carries it; App 2 needs coherence, not beauty. Theme tokens are the skeleton's design contract.
- **Innovation**: AI asset pipeline + spec-driven headless engine + node editor is a real combination, not another "GPT chat wrapper".
- **Presentation**: rehearse the video once on Dec 3. Structure: 20s problem, 40s skeleton, 40s app 1, 30s app 2, 30s third-app build, 20s close.

## 8. Next step

Scaffold the repo and write the engine spec. Say the word and I'll create the workspace structure, the `.kiro` spec files, and the inkjs spike today.
