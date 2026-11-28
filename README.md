# Grimoire Kit

**Kiroween 2026 — Skeleton Crew category**

A zero-dependency story engine skeleton. One JSON story document in, interactive story out. Proven by two unrelated apps built on the same foundation.

## Repo layout

```
packages/engine/   # headless story engine — zero runtime deps
apps/the-hollow/   # App 1: a 5-minute horror visual novel
apps/exam-dungeon/ # App 2: a dungeon-crawl study game
tools/             # validate.mjs, gen-assets.mjs
.kiro/             # specs, steering, hooks, skills — committed as required
```

## The skeleton

The engine is a pure state machine: `(story, state, input) → (state′, events)`. It knows nothing about horror, quizzes or any genre. Apps configure it through data, theme tokens and adapters.

**Engine API:**
```ts
engine.create(story, adapters?)
engine.step() / choose(index)
engine.save() / load(snapshot) / rollback(n)
engine.start({ nodeId, vars }) // warp to any node — testing and demos
engine.validate(story) → Diagnostic[]
engine.stats(story) → Stats
```

## Build a third app in ~10 minutes

1. Create `apps/<your-app>/story.json` with `"$schema": "../../packages/engine/schema/story.schema.json"`.
2. Write a few nodes (see `apps/the-hollow/story.json` as a template).
3. Run `pnpm validate` — the validator tells you about every graph error.
4. Mount the `packages/ui` shell and pass your story and a theme config.

## Run locally

```bash
pnpm install
pnpm validate          # validate all stories
pnpm test              # engine unit + property tests
# app dev servers:
cd apps/the-hollow && pnpm dev
cd apps/exam-dungeon && pnpm dev
```

## AI-generated assets

Background images were generated with [fal.ai](https://fal.ai) (FLUX 2 Flash) and sound effects with [ElevenLabs](https://elevenlabs.io). All assets were generated during the submission period and are committed as static files. No AI API is called at runtime. See `tools/gen-assets.mjs` for the pipeline.

**Third-party libraries used:**
- [fast-check](https://github.com/dubzzz/fast-check) (dev, property testing)
- [vitest](https://vitest.dev) (dev, test runner)
- React, Tailwind (UI shell, app layer only)

**Design inspiration (no code copied):**
- [Tuesday JS](https://github.com/Kirilllive/tuesday-js) — JSON story graph structure, scene model
- [Vangard Studio](https://github.com/bluemoonfoundry/bmf-vangard-renpy-ide) — validator diagnostic categories, story-map node types

## Kiro usage

See [KIRO.md](./KIRO.md) for a session-by-session log.

## License

MIT — see [LICENSE](./LICENSE).
