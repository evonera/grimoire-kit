# Code review: PR #23 (Studio BYOK AI art and story agent)

Head `c64162a4991a465732297180908c720a5d5a1976`, reviewed in a detached worktree (now removed). Report only; no edits, commits or GitHub comments. No dev server, no browser, no real API call, no key.
Method: Osmani code-review-and-quality (tests first, five axes, mutation runs), then the Anthropic code-review filter (high signal only, each finding re-checked in code).
Ran: `vitest test/ai.test.ts` 23/23 pass. `tsc --noEmit` in `apps/studio` clean. `vite build` ok. No new dependencies.

## VERDICT: APPROVE WITH CHANGES

Key handling is sound: the key lives in the worker, no reply carries it, header auth only, hosts fenced twice, CSP matches. Models, endpoints and the fal shapes match the current docs. Two items need a fix or a real-key check before merge. Neither is a key leak.

Counts: Required 2, Medium 3, Low 3.

## Findings, by leverage

### R1 (Required, unverified) Gemini text request uses a different JSON shape than the REST docs
- `apps/studio/src/lib/ai/providers.ts:68-71` sends `generationConfig: { responseMimeType: "application/json", responseJsonSchema }`.
- The current REST examples use `generationConfig.responseFormat.text = { mimeType: "APPLICATION_JSON", schema }` and say "`responseFormat.text.schema` in REST" (https://aistudio.google.com/docs/structured-output.md?generate-content=true). The `response_mime_type` / `response_json_schema` names appear only in SDK examples.
- The Story agent and Improve depend on this. I cannot prove the old names are refused (no key). https://aistudio.google.com/llms.txt calls `generateContent` "still supported" but legacy. The owner's first draft may fail with a 400.
- Fix: send the documented REST shape, or try one real draft before merge. Update the request test in `test/ai.test.ts`.

### R2 (Required) "Improve this scene" accepts a rewrite that breaks the rest of the story
- `apps/studio/src/lib/ai/agent.ts:157` keeps only errors with `d.nodeId === id`. A rewrite that drops a node's choices orphans the scenes behind it; those errors carry other node ids.
- Evidence: I ran `improveScene` on the fake story with the start node rewritten as an ending. Result `ok: true`, and `validate` then reports `E003` on `island, tower, light, morning` (4 unreachable scenes). The PR body says the rewrite is "checked against the story".
- The user sees the line diff and can undo, but gets no warning.
- Fix: compare errors (code + node id) before and after; reject any new error anywhere. Add a test.

### M1 (Medium) Model can set the author and hide the AI disclosure
- `components/ai/DraftDialog.tsx:72-73` uses `res.story.meta.author ?? by`. `sanitize` (`agent.ts:62`) keeps `meta`. Probe: `sanitize({meta:{author:"Jane"}})` keeps "Jane". A draft can claim a human author.
- Fix: always add the AI line, or strip `meta.author` in `sanitize`.

### M2 (Medium) Tests miss the key-leak fences that matter most
Mutations (restored from a copy; `diff -r` clean):

| Mutation | Result |
|---|---|
| drop exact-key redaction, `core.ts:67` | **23/23 pass (survives)** |
| drop `KEY_LIKE` regex | caught |
| drop host/https gate, `core.ts:91` | **survives** |
| drop `key=` URL guard, `core.ts:92` | **survives** |
| drop `credentials: "omit"` | caught |
| `MAX_ROUNDS` 3 to 30 | **survives** (the "gives up" test reads the constant) |
| loosen `.fal.media` suffix check | caught |
| Gemini key out of header | caught |

- The redaction test uses keys the regex already matches, so the exact-key path is untested. Add an odd-format key echoed by the provider.
- Add tests that `call()` refuses `http://`, a foreign host, and a `key=` URL.
- Assert `MAX_ROUNDS === 3` and the count of `ask` calls.
- The "export has no key" test cannot fail: export never touches a key, and it runs in fake mode.

### M3 (Medium) "Page cannot read the key" holds only when "Remember" is off
- `lib/ai/client.ts:90` writes the key to `localStorage` from the page; `client.ts:56-58` reads it back into page memory on load. Any same-origin script can read it. The dialog warns about shared browsers, not scripts. Say so in the copy and PR text.
- The key also passes through the input and React state before the worker (cleared after save, `AiSettingsDialog.tsx:32`). Unavoidable; do not oversell.

### L1 (Low) `?ai=fake` ships in production
- `components/ai/AiContext.tsx:19` reads the query in every build. No spend risk (no network, cost 0) and the UI shows a "fake" badge and alert. A crafted link makes a user's real key sit unused and drafts canned. Fix: gate on `import.meta.env.DEV` or a build flag.

### L2 (Low) Redaction patterns are format-bound
- `lib/ai/redact.ts:7` matches `AIza…`, `Key …`, fal `id:secret`. Other shapes pass unless they are the exact held key (worker side only; page-side `redact`, `client.ts:52`, has no known list). `Key\s+\S+` also eats ordinary text such as "Key point".

### L3 (Low) Cost estimate drifts on repairs
- `lib/ai/cost.ts:13` assumes 4k in / 8k out. Repair rounds resend up to 60k characters (`agent.ts:58`), and thinking tokens bill as output. Gemini 3.8 Flash prices double on 2027-01-01. The total is labelled an estimate and the 10-request cap bounds it.

## Key handling, end to end (checked)
- Path: input, `client.setKey`, `postMessage` to the worker, closure in `AiCore.keys`. No op returns it; replies are status booleans, images, JSON, redacted errors (`core.ts:38-68`).
- Preview `postMessage` carries only the story snapshot (`PreviewFrame.tsx:19`). Preview CSP: `connect-src 'none'; worker-src 'none'`.
- Toasts and console: toasts show only `AiError` text (redacted twice). The one `console.error` is the React error boundary.
- Blob worker: the built bundle creates it with `createObjectURL`, with a `data:` URL fallback. The fallback is refused by `worker-src 'self' blob:`, so it fails closed. A blob worker inherits the creator's CSP (from the spec, not a browser run; the author reports a browser check). `blob:` in `worker-src` lets same-origin script start blob workers, but that needs script execution first, which `script-src 'self'` blocks. Page script cannot read the key from the existing worker.
- CSP `connect-src`: `generativelanguage.googleapis.com`, `fal.run`, `fal.media`, `*.fal.media`. Matches `ALLOWED_HOSTS` and the calls made (sync mode, no `queue.fal.run`).
- Header auth only: `x-goog-api-key`, `Authorization: Key`, `credentials: "omit"`, `referrerPolicy: "no-referrer"`.

## Provider docs (current)
- Gemini image: `gemini-nano-banana-2.1`, `POST https://generativelanguage.googleapis.com/v1/models/gemini-nano-banana-2.1:generateContent`, `generationConfig.imageConfig {aspectRatio, imageSize}`, `responseModalities ["IMAGE"]` allowed (https://aistudio.google.com/docs/image-generation.md?generate-content=true). Sizes 1376x768 and 848x1264 match its table. $0.0336 per 1K image matches https://aistudio.google.com/docs/pricing.
- Gemini text: `gemini-3.8-flash` is listed; $0.75 / $3.75 per 1M tokens through 2026-12-31 matches. Request shape: see R1.
- fal: `https://fal.run/fal-ai/flux/schnell` with `sync_mode`, `image_size`, `num_images`, `output_format`, `enable_safety_checker`, `Authorization: Key`, $0.003 per megapixel (https://fal.ai/models/fal-ai/flux/schnell/llms.txt). BiRefNet: `image_url`, `sync_mode`, `output_format`, answer `{image:{url}}` (https://fal.ai/models/fal-ai/birefnet/v2/llms.txt). All match.

## Checked and fine
- Spend guard: one at a time, per-kind cap, release on cancel, `setCap` clamps to the default. fal math 1344x768 = 1.03 MP x $0.003. Story math (4k x 0.75 + 8k x 3.75) / 1M = $0.033.
- Repair loop: bounded at 3 calls, sanitised (assets, sprites, scene media stripped), every candidate through `loadStoryFromObject`, `validate`, `importStory`; opens as a new project, never overwrites.
- Generated images: `acceptGenerated` then `checkAssetBytes` (magic bytes, size, decode, dimensions); data URL rebuilt from the sniffed MIME; added through `addAsset` with meta.
- `grimoire-studio-ai-key:*` does not collide with the stash prefix `grimoire-studio:unsaved:`.
- No dead code found. No dependencies added.

Not checked: real provider calls, blob worker under CSP in a browser, a11y (an audit covers it). Risk: R1 is unverified without a key.
