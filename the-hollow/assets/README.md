# Scene art

These SVG backdrops (`img/bg_*.svg`) were authored as code by an AI model (Claude, via Kiro Crew) on 2026-11-30 for this project.

- No external images, photos, fonts or third-party assets were used.
- Licensed MIT, same as the rest of this repo.
- Each file is static, deterministic SVG with a 1600x900 viewBox.
- You can replace any of them with raster art (webp, png) that uses the same keys: change the matching path under `assets.images` in `story.json`.

# Audio

All audio (`audio/*.wav`) is synthesised by `tools/gen-audio.mjs`, written by an AI model (Claude, via Kiro Crew) on 2026-11-30.

- It contains no samples, recordings or third-party audio. Every sound is built from oscillators, noise and filters.
- Output is deterministic: a seeded PRNG means each run gives the same bytes. Regenerate with `pnpm gen:audio`.
- Licensed MIT, same as the rest of this repo.
- You can replace any file with recorded audio under the same key: change the matching path under `assets.music` or `assets.sfx` in `story.json`.
