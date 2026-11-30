# Design: Asset Pipeline

Status: design only. Price and licence research dated **2026-11-30**; re-check before the real run, prices change.

## Decisions needed from the owner

Not chosen here.

1. **Image model.** `fal-ai/flux/schnell` is Apache-2.0 and fal's page says commercial use is fine. FLUX.2 dev weights are under a non-commercial licence, so do not use it for submission art unless fal's hosted terms say otherwise. What I found: fal's terms (https://fal.ai/terms, 2026-09-08) disclaim that output is original or non-infringing and I found no clause that grants output rights; third-party summaries say FLUX.2 dev outputs are commercial-OK, which I could not confirm from Black Forest Labs' own text.
2. **ElevenLabs plan.** Free-tier output is attribution plus non-commercial. Options: a paid plan, skip sound effects, or take sound from a licensed free library. The dollar value of one credit is **not confirmed**.

## Overview

A single zero-dependency Node script, `tools/gen-assets.mjs`, with its pure planning code split into functions so it can be tested without a network (`tools/gen-assets.test.ts`).

## Data flow

```
apps/<app>/story.json  --assets{images,sfx,music}-->  plan()  <--  apps/<app>/assets.prompts.json
                                                        |
                                              skip existing / --only / --force
                                                        |
                       --dry-run: print plan + cost, stop (no network, no keys)
                                                        |
                                        real run: keys from env (FAL_KEY, ELEVENLABS_API_KEY)
                                                        |
              image: POST fal queue -> poll -> GET image url   |   sfx: POST ElevenLabs sound-generation -> mp3 bytes
                                                        |
                         write temp file -> convert/keep format -> rename to apps/<app>/public/<path>
                                                        |
                                   sha256 -> update apps/<app>/assets.manifest.json
```

## Files

| File | Role |
| --- | --- |
| `tools/gen-assets.mjs` | CLI. Exports `plan()`, `estimateCost()`, `main()`. |
| `apps/<app>/assets.prompts.json` | `{ "<key>": { "prompt", "size": {"width","height"}, "style", "seconds" } }` |
| `apps/<app>/assets.manifest.json` | Output record, committed. |
| `apps/<app>/public/assets/...` | Generated static files (paths come from `story.assets`). |

## CLI

`node tools/gen-assets.mjs <app-dir> [--dry-run] [--force] [--only a,b] [--max-cost 2.00]`

## Providers

- **Images: fal.ai, model `fal-ai/flux/schnell`** (default). Request body per its page: `prompt`, `image_size`, `num_inference_steps` (default 4), `seed`, `num_images` (1), `output_format` (`jpeg` or `png`), `enable_safety_checker` (left on). Auth header `Authorization: Key $FAL_KEY`. The tool uses the queue API so a slow job does not hold a connection; the exact queue paths are to be read from fal's API page when the tool is written (not confirmed here).
- **Sound effects: ElevenLabs sound generation, model `eleven_text_to_sound_v3`.** `eleven_text_to_sound_v2` is deprecated and is removed on 2027-03-01, so the tool sets `model_id` explicitly. Duration is always set (`seconds`), which makes the cost predictable. Output is MP3. Auth header `xi-api-key: $ELEVENLABS_API_KEY`.
- **Format:** schnell returns jpeg or png. The story paths say `.webp`. Without npm dependencies the tool cannot convert, so either the paths in the stories change to `.jpg` (a story edit, owner decision) or conversion is done by a separate step. Open question, listed in `tasks.md`.

## Price table (checked 2026-11-30)

| Item | Price | Source | Confirmed |
| --- | --- | --- | --- |
| fal `fal-ai/flux/schnell` | $0.003 per megapixel | https://fal.ai/pricing and https://fal.ai/models/fal-ai/flux/schnell/llms.txt | Yes, two pages agree |
| fal `fal-ai/flux-2` (FLUX.2 dev) | $0.012 per megapixel | https://fal.ai/models/fal-ai/flux-2/llms.txt | Yes |
| fal `fal-ai/flux/dev` | $0.025 per megapixel | https://fal.ai/pricing | Yes |
| ElevenLabs sound effects, duration set | 40 credits per second, max 30 s | https://elevenlabs.io/docs/overview/capabilities/sound-effects | Yes |
| Dollar value of one ElevenLabs credit | Not confirmed. ElevenLabs' own help page only links to its pricing pages, which could not be read here. A third-party page quotes about $0.12 per minute of sfx through the API (https://www.stork.ai/blog/fr/elevenlabs-sound-effects-2026). | see left | **No** |

Not confirmed: whether fal rounds a 1344x768 image up to a whole megapixel or bills it exactly. The estimate below shows both.

## Cost estimate (9 Hollow images + 4 Dungeon images + 8 sfx)

Images at 1344x768 = 1.03 megapixels each, 13 images.

| Model | Exact (13 x 1.03 MP) | Range if billed 1 to 2 MP per image |
| --- | --- | --- |
| schnell, $0.003/MP | about $0.040 | $0.039 to $0.078 |
| FLUX.2 dev, $0.012/MP | about $0.16 | $0.16 to $0.31 |

Sound effects: 8 x 3 s x 40 credits = 960 credits. In dollars: about $0.05 using the third-party $0.12/min figure (unconfirmed). On a free plan the credits are included but see licence below.

Total with schnell: about **$0.10**, comfortably under the $1.50 budget. Total with FLUX.2 dev: about **$0.22**. The Hollow declares 5 sfx and 2 music tracks; the "8 sfx" figure follows the brief, and music is skipped by the tool (Requirement 1.6).

## Licence and attribution findings (2026-11-30)

| Output | Finding | Source | Confirmed |
| --- | --- | --- | --- |
| FLUX.1 [schnell] images | fal's model page says the model is suitable for personal and commercial use and links the Apache 2.0 licence text. | https://fal.ai/models/fal-ai/flux/schnell/llms.txt | Yes (fal page); the licence text itself was not read |
| FLUX.2 [dev] images | Weights are under the FLUX non-commercial licence. Third-party summaries say outputs may be used commercially; BFL's own text was not read. | https://wiki.licenseware.io/wiki/black-forest-labs-flux-open-weights-and-commercial-licenses/ | **No** |
| fal terms | The terms say fal gives no warranty that output is original or non-infringing. A clause that assigns output ownership to the customer was not found in my search. | https://fal.ai/terms (updated 2026-09-08) | Partly |
| ElevenLabs free plan | No commercial licence. Attribution to elevenlabs.io required. | https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform | Yes (search snippet of ElevenLabs page) |
| ElevenLabs paid plans | Commercial use allowed, no attribution. ElevenLabs asks that output is not used to build competing products. | https://elevenlabs.io/sound-effects/giant | Yes (ElevenLabs page) |

**Decision for this repo:** default to `fal-ai/flux/schnell`. Use a paid ElevenLabs tier for the one-time sfx run, or if the free plan is used, credit elevenlabs.io in the README. In either case, list every generated file with its model in the README from `assets.manifest.json`. The hackathon's own rules on AI-generated assets were not re-read for this spec.

## Error handling

Missing prompt or bad path: stop before any request. Missing key: stop before any request. HTTP failure: report status, continue, exit 1. Never print a header or key. Temp-file-then-rename protects existing files.

## Testing strategy

No network in tests. Unit-test `plan()` (missing prompt, extra prompt, path escape, skip existing, `--only`, `--force`, music skipped), `estimateCost()` (the numbers above), and that a dry run with no env keys exits 0 and makes no `fetch` call (stub `globalThis.fetch` to throw). A property test (fast-check) on `plan()`: for any story and prompt file, every planned output path stays inside `public/`.
