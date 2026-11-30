# Requirements: Asset Pipeline (art and audio, build time only)

Status: written before any code. Nothing in this spec is built yet. See `tasks.md` for the build order.

## Introduction

Both apps declare art and audio keys in `story.assets` (The Hollow: 9 images, 2 music, 5 sfx; Exam Dungeon: 4 images), but the files do not exist yet. This spec defines `tools/gen-assets.mjs`, a build-time command that generates them once, writes static files, and records where each came from. The apps ship static files only. No app calls an AI service at runtime.

## Requirements

### Requirement 1: Plan from the story and a prompt file

**User Story:** As an app author, I want to describe each asset once and have the tool work out what is missing, so that I never edit generated paths by hand.

#### Acceptance Criteria

1. WHEN `node tools/gen-assets.mjs <app-dir>` runs THEN the tool SHALL read `<app-dir>/story.json` (`assets.images`, `assets.music`, `assets.sfx`) and `<app-dir>/assets.prompts.json`.
2. THE prompt file SHALL map each asset key to an entry with `prompt`, and for images `size` (`width`, `height`) and optional `style`; for sfx `seconds` (0.5 to 30).
3. WHEN a key in `story.assets` has no prompt entry THEN the tool SHALL stop with an error naming the key and SHALL NOT call any API.
4. WHEN a prompt entry has no matching key in `story.assets` THEN the tool SHALL print a warning and ignore it.
5. THE output path for each asset SHALL be the path in `story.assets`, resolved against `<app-dir>/public/`. A path that escapes `<app-dir>/public/` SHALL be rejected.
6. THE tool SHALL generate `images` and `sfx` only. `music` keys SHALL be skipped with a note, since music is out of scope.

### Requirement 2: Dry run

**User Story:** As the owner, I want to see what will be generated and what it will cost before any money is spent.

#### Acceptance Criteria

1. WHEN `--dry-run` is passed THEN the tool SHALL print each planned asset (key, path, model, size or seconds, skip or generate) and an estimated total cost, and SHALL make no network request.
2. WHEN `--dry-run` is passed THEN the tool SHALL NOT require any API key to be set.
3. THE cost estimate SHALL use the price table in `design.md` and SHALL print the date that table was checked.

### Requirement 3: Never overwrite by default

**User Story:** As the owner, I want a hand-picked image to survive a re-run.

#### Acceptance Criteria

1. WHEN the target file already exists THEN the tool SHALL skip it and print `skip (exists)`.
2. WHEN `--force` is passed THEN the tool SHALL regenerate and replace existing files.
3. WHEN `--only <key>[,<key>]` is passed THEN the tool SHALL act on those keys only.
4. WHEN a download or write fails THEN the tool SHALL leave any existing file intact (write to a temp file, then rename).

### Requirement 4: Keys come from the environment only

**User Story:** As the owner, I want no way to leak a key through this tool.

#### Acceptance Criteria

1. THE tool SHALL read `FAL_KEY` and `ELEVENLABS_API_KEY` from environment variables only. It SHALL NOT accept a key as an argument and SHALL NOT read a key from any file in the repository.
2. WHEN a real run needs a key that is not set THEN the tool SHALL stop before the first request and name the variable (never its value).
3. THE tool SHALL NOT print, log or write a key or an `Authorization` header, including in error messages and the manifest.
4. THE repository SHALL ignore `.env*` files.

### Requirement 5: Manifest for disclosure

**User Story:** As a submitter, I want an exact record of which files are AI-generated and how.

#### Acceptance Criteria

1. WHEN an asset is generated THEN the tool SHALL add or update an entry in `<app-dir>/assets.manifest.json` with `key`, `path`, `kind`, `provider`, `model`, `prompt`, `seed` (if the API returns one), `sha256` of the file, and an ISO `timestamp`.
2. WHEN an asset is skipped THEN its existing manifest entry SHALL stay unchanged.
3. THE manifest SHALL be committed and SHALL contain no secret.

### Requirement 6: Static output only

**User Story:** As a player, I want the app to work offline and cost the author nothing per play.

#### Acceptance Criteria

1. THE apps SHALL NOT import any AI client library and SHALL NOT call `fal.ai` or `elevenlabs.io` at runtime.
2. THE tool SHALL be the only code that talks to those services, and it SHALL have no npm dependencies (Node `fetch` and `crypto` only).
3. THE tool SHALL NOT live in `packages/engine` or `packages/ui`.

### Requirement 7: Safe failure and honest cost

**User Story:** As the owner, I want a bad run to stop cheaply.

#### Acceptance Criteria

1. WHEN a request fails THEN the tool SHALL print the HTTP status and a short reason, SHALL continue with the next asset, and SHALL exit non-zero at the end.
2. WHEN the estimated cost exceeds `--max-cost <usd>` (default 2.00) THEN the tool SHALL stop before any request.
3. THE tool SHALL request one image per call and SHALL NOT retry a paid request more than once.
