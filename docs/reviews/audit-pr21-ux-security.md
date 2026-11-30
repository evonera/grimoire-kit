# UX and security audit: PR #21 (Studio core)

Ref: `247c8fd69855272743f92098ddbbce6edfc4648c`, detached scratch worktree, `pnpm --filter studio build`, `dist` served by `python3 -m http.server` on `127.0.0.1:8731`. Browser: ego-browser (Chromium, default profile, space 18), viewport set by CDP. axe-core 4.14.1 injected from a local copy. Report only: no edits, commits, pushes or comments. Screenshots in `$KIROCREW_SCRATCH` (`/Users/shakthi/.kiro/crew/scratch/98c1b5d0/`). Auditor did not write this code. Builds on `docs/review-pr21-code.md`; its findings are not repeated, only confirmed.

## VERDICT: merge after fixes

The Studio looks good and is mostly safe. No XSS ran through any field, imports or uploads. Every hostile file was refused fast with a clear message. A candidate CSP for the BYOK PR runs with zero violations. But one click breaks it in front of a judge: **Jump** (the header button, and Ctrl/Cmd+K) blanks the whole app every time, and there is no error boundary to catch it. The preview is also too short: with 3 choices, one is cut off and one is hidden. Fixes 1 to 5 below take about 1.5 hours and should land before merge. Fixes 6 to 10 can follow.

## TOP 10 FIXES (ranked by user and judge impact)

| # | Problem | Evidence | Fix | Min |
|---|---|---|---|---|
| 1 | **Jump crashes the editor to a blank page** | Clicking Jump or pressing Cmd+K: `#root` innerHTML drops to 0. Error: `TypeError: Cannot read properties of undefined (reading 'subscribe')` at `main-CsLnZDjV.js:46`. Seen 3 times out of 3. `Editor.tsx:413-439` puts `CommandInput/List/Item` straight into `CommandDialog`, and `ui/command.tsx` `CommandDialog` does not wrap children in `<Command>`, so cmdk has no store. | Wrap the children in `<Command>…</Command>` in `Editor.tsx` (or in `CommandDialog`). Add a test that opens Jump. | 10 |
| 2 | No error boundary: any render error gives a black empty screen with no way back | `10-state.png`: whole viewport is plain `#0d0f1a`, no text. Reload recovers (autosave kept the work). | Add a root error boundary: "Something broke. Your work is saved in this browser." plus Reload and Back to projects. | 20 |
| 3 | **Preview too short: choices clipped or hidden** | `06-preview-choices.png` (Blank with 3 choices): choice 1 is cut at the top, choice 3 sits behind the dialogue box. `15-hollow.png`: 2 choices cover the whole backdrop. Card is fixed at `h-[300px]` (`Editor.tsx:394`). At 1100 px the Settings icon is cut off (`w1100.png`). | Size the preview by width (`aspect-video` on panel width, minimum 360 px tall) and add a "Play full window" button that opens the same player in a dialog. | 30 |
| 4 | Upload race (review finding 1) **confirmed in browser** | CPU throttle 20x, 3 x 1.79 MB PNGs, title changed to "RACE EDIT" during decode. The field showed it, then it went back to "Untitled story" when uploads finished. | `update((s) => addAsset(s, …).story)` as the review says. | 15 |
| 5 | Selected "What happens next" option has no visible state | `05-after-newscene.png`: "Player chooses", "Go to next scene" and "The story ends" look the same. Measured: selected bg `rgb(24,28,48)` vs card is **1.05:1**, same border, same text colour. Fails WCAG 1.4.11. | Give `data-[state=on]` a primary ring or fill plus a check icon (`ui/toggle-group.tsx:73`). | 10 |
| 6 | Ctrl/Cmd+Z in a text field (review finding 4) **confirmed, and worse** | Caret in Line 1 textarea: press 1 removed " def", press 2 removed " abc", **press 3 removed an uploaded 2.4 MB backdrop** (size 7.18 to 4.79 MB) with no feedback, caret still in the text. | When the target is a text field, let the browser undo. Show a toast "Undid: add asset" for story-level undo. | 10 |
| 7 | Closing the tab right after an edit loses it (review FYI 8) **confirmed** | Title set to "CLOSE TEST", tab closed 150 ms later. On reopen the title was still "Untitled story". | Flush `putProject` on `pagehide` and on `visibilitychange` to hidden. | 10 |
| 8 | Home breaks on phones | `home390.png`: 4 columns of 77 px. Text wraps one word per line and is clipped ("story.jso", "backdrop"). `Home.tsx` uses `grid-cols-4` with no breakpoint. | `grid-cols-2 lg:grid-cols-4`. | 5 |
| 9 | Map opens unreadable | `18-map.png` (The Hollow, 27 scenes): after Fit, node text is about 5 px in the middle panel. The Map is the most striking screen for a judge. | Open the Map at readable zoom centred on the selected scene, or open it in Expand mode by default. | 30 |
| 10 | Keyboard focus gets lost | After Escape in the Delete-scene confirm, focus goes to `BODY`, not back to the Delete button (WCAG 2.4.3). The hidden `sr-only` file input is a Tab stop in the header (stop 4) with an invisible focus ring (2.4.7). | Return focus to the trigger in `Confirm`. Put `tabIndex={-1}` on the hidden file inputs. | 15 |

## UX findings by area

**First minute.** Home is clear: "Make a story game. No code." with three picture cards and Import (`01-home-1280.png`). The editor opened from Blank in under 1 s. Scripted path: pick Blank, edit line 1, open `fork`, Add choice, choose "+ New scene…", play the preview to the new ending. That is 7 actions; I estimate 60-90 s for a first-time human. Moments of doubt: (1) Blank opens on `start`, and the choices live in `fork`, so you must find them; (2) the exit-type buttons show no selected state (fix 5); (3) "+ New scene…" quietly creates `new_scene` without asking for a name; (4) the third choice is hidden in the preview (fix 3); (5) no clear Play button: only the small preview, Restart and "Play from this scene".

**Nielsen heuristics.**
- *Status:* "Saved in this browser", the size meter and "Ready to play" / "1 error to fix" work well. Weak spot: the exit-type state (fix 5).
- *User's world:* "Scene", "Cast", "Backdrop" and "What happens next" are good words. "Scene id" and import errors like "story is structurally malformed: meta must be an object" are developer words.
- *Control and freedom:* Undo and redo are there and import can be undone. But a text-field undo can remove assets (fix 6), and Delete scene cannot be undone from the Home list (it says so).
- *Consistency:* "Start scene" is a small pill while its neighbours are outline buttons (`02-editor-1280.png`). The Effects row mixes the toggles glitch, flicker and shake with a removable chip `room_porch ×` (`15-hollow.png`).
- *Error prevention:* the delete confirm lists the incoming links, which is good. Three projects all named "Untitled story" sit side by side on Home.
- *Recognition over recall:* choice targets are a dropdown, and the variables datalist is good.
- *Flexibility:* Ctrl+K is the right idea but crashes (fix 1).
- *Minimal design:* clean and calm.
- *Error recovery:* the validator links to scenes. The oversize-upload message says "limit 2 MB" but not the file's size (3.15 MB).
- *Help:* inline tips ("write {variable}", "Renaming rewrites every link"). The Map has a gesture hint. There is no help page or first-run tour.

**Visual quality.** The type scale (24/14/12 px), dark palette, gold accent and 12-16 px rhythm match a modern shadcn tool. Density is fine at 1280. At 1100 the save label wraps to two lines and scene summaries are cut. Icons are all lucide and consistent. Empty states (Home "Nothing here yet") are good. Compared with Twine and Figma, where the canvas is the hero, the Studio gives the story (preview and map) the least space. **The one change that would most raise perceived quality: make the preview big and fully visible (fix 3), then a readable Map (fix 9).**

**Narrow screens.** 1280x800: fine. 1100: fine with the small cuts above. 1099, 768 and 390: the editor is swapped for "Open the Studio on a larger screen", a Back button and a full-height player (`w390.png`). The promise holds. The Home page has no such guard and breaks at 390 (fix 8).

## ACCESSIBILITY (WCAG 2.2 AA)

| Check | Result |
|---|---|
| axe-core (wcag2a/aa, 21aa, 22aa, best-practice), editor | 4 violations: `aria-progressbar-name` (size meter, serious), `label-content-name-mismatch` (Jump: visible "Jump Ctrl K" vs name "Jump to scene (Ctrl or Cmd K)", serious), `page-has-heading-one`, `region` (dialog header outside landmarks). No contrast violations. |
| Keyboard path: add scene, add line, add choice, set target, play | Works by Tab, Enter and Space. 40 Tab stops checked in a sensible order. The Jump shortcut crashes (fix 1). With The Hollow, 27 scene buttons come before the editor; a skip link would help. |
| Focus visible | Yes: 2-2.5 px gold ring on every stop, except the invisible `sr-only` file input (fix 10). |
| Labels | All controls named, including selects (via `label for`) and line and choice fields ("Line 1 text", "Choice 3 target"). |
| Contrast (measured) | Muted text `#9aa3bd` on `#0d0f1a` is 7.59:1. 11 px counters are 7.01:1. Primary text is 17:1. The selected toggle state is **1.05:1** and fails 1.4.11 (fix 5). |
| Dialogs | Delete confirm traps focus (Tab cycles Cancel and Delete), starts on Cancel, and Escape closes it. Focus is not returned (fix 10). The Jump dialog could not be tested because it crashes. |
| Reduced motion | The player CSS honours it. The Studio CSS has only one rule (`.shimmer`), so `animate-pulse` and the dialog zoom and fade still run. That is AAA (2.3.3), so low priority. |

## SECURITY

**Threat model.** Assets now: the user's stories in IndexedDB `grimoire-studio`. Next PR adds the fal and Gemini key and the user's spend. Entry points: file upload, story.json import, IndexedDB on load, the same-origin `preview.html` iframe and `postMessage`, `?view=` on preview, template assets from `evonera.github.io`. Trust boundaries: an imported file or uploaded image is untrusted; the preview frame shares the editor's origin.

| Sev | Finding |
|---|---|
| High (for the BYOK PR) | The preview is same-origin with no `sandbox`. Any script running in it (a future player bug, or a generated or imported asset path) can read `parent.document`, including a key input. **Sandbox the preview** with `sandbox="allow-scripts"`, which gives it an opaque origin. Then accept messages where `e.source === frame.contentWindow && e.origin === "null"`, and post to the frame with `"*"` (it holds only the story). The player already catches `localStorage` errors (`usePersisted.ts:13-28`, `SaveSlots.tsx:30`). |
| Medium | No CSP today. A tested string is below. |
| Low | Speaker `color` is not checked on import. `red;background:url(https://example.com/c)` was accepted and shown in Cast. React drops it as one invalid `color` value, and no request to example.com was seen. Fix: allow only `#rrggbb`. |
| Low | Engine validator: `{constructor}` gives E004, but `{__proto__}` in line text passes as declared. Engine-side and harmless now. |
| Low | IndexedDB trusted on load (review finding 5): agreed. A hostile *import* cannot persist bad URLs, because all were refused before saving. Only same-origin script or devtools can plant one. |
| Info | **XSS: none.** Payloads `<img onerror>`, `<script>` and quote breaks were put in title, speaker name, line text, choice text, ending title and scene id. All rendered as literal text in the editor, scene list, Cast, validator, Map and the preview player. `window.__pwn` stayed undefined in both frames. `postMessage` checks origin and source both ways (`PreviewFrame.tsx:36`, `preview-main.tsx:24`). |
| Info | **Network:** only `127.0.0.1:8731` and `https://evonera.github.io` (template backdrops via CSS and audio). Fonts are bundled. No analytics, CDN or other third party. Dependency notes are in the code review (lockfile drift, `shadcn` CLI as a runtime dependency). |

**BYOK baseline (recommend exactly this).**

1. CSP meta tag in `index.html`. I tested it on the current build (Home, Hollow, Dungeon, map, upload, dialog, export) with **0 violations**:
   ```
   default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://evonera.github.io; media-src 'self' data: blob: https://evonera.github.io; font-src 'self'; connect-src 'self' https://fal.run https://queue.fal.run https://rest.alpha.fal.ai https://fal.media https://*.fal.media https://generativelanguage.googleapis.com; frame-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'
   ```
   `'unsafe-inline'` for styles is needed: with `style-src 'self'` two `style-src-elem` violations came from `main-*.js` and `protocol-*.js` (injected `<style>` tags from the toast and dialog libraries). For `preview.html`, use the same CSP with `connect-src 'none'` (untested). `frame-ancestors` cannot be set by meta; GitHub Pages cannot send headers, so accept that. Check the fal hosts against the `@fal-ai/client` version you add. Fetch generated images and store them as `data:` URLs, so `img-src` never needs fal.
2. Key location: **memory only by default**, kept in a module closure, never in React state that renders, never in `story`, IndexedDB, export, URL, `postMessage` or the preview. Better still, put it in a dedicated Web Worker that does the fetch: page script can then ask the worker to spend, but cannot read the key. A "Remember on this device" option must be off by default, stored apart from projects, with a visible "Forget key".
3. Sending: Gemini in the `x-goog-api-key` header, never `?key=`. fal as `Authorization: Key …`. Both hosts answer CORS preflight for `http://127.0.0.1:8731` with these headers allowed (curl `OPTIONS`, 2026-11-30).
4. Leaks: redact anything key-like (`/(AIza[\w-]{30,}|Key\s+\S+|[0-9a-f-]{36}:[0-9a-f]{32})/`) from toasts, `console` and error text. No error reporting service.
5. Spend guards on the client: one request at a time, an AbortController with Cancel, a per-session cap (e.g. 20 images), and a confirm showing count and rough cost before a batch.
6. What to tell users, near the key field: "Your key stays in this tab and is sent only to fal.ai or Google. Use a key with a spending limit and revoke it when done." Both vendors advise against keys in browsers: fal says exposing keys in client-side code "is not safe" ([fal server-side docs](https://fal.ai/docs/documentation/model-apis/inference/server-side); the [client config](https://fal.ai/docs/api-reference/client-libraries/javascript/config) warns when credentials are in the browser). Google says to never expose keys client-side in production ([Gemini API key docs](https://aistudio.google.com/docs/api-key)). For a user's own key, in their own tab, for a demo, this is acceptable if it is stated honestly. Content was rephrased for compliance with licensing restrictions.

## Robustness checks (code review could not run these)

| Check | Result |
|---|---|
| (a) Upload race | **Confirmed bug**: title edit lost (fix 4). |
| (b) Cmd/Ctrl+Z in a text field | **Confirmed**: story-level undo in word chunks; the 3rd press removed an asset (fix 6). |
| (c) Tab closed within 500 ms | **Confirmed**: edit lost at 150 ms (fix 7). |
| (d) Hostile import | **Pass.** `javascript:`, `data:image/svg+xml` and `https://example.com` were refused ("Refused: 1 asset URL(s) are not allowed…", 6 ms). A 2 MB line was refused ("over 600 characters", 109 ms). 2,000 scenes were refused ("2005 scenes (limit 300)", 114 ms). Bad JSON, wrong shape and `__proto__` variables were all refused. No hang. |
| (e) SVG renamed `.png` | **Pass**: "SVG files are not accepted: they can carry scripts." |
| (f) Oversize image | **Pass**: 3.3 MB gives "File is too large (limit 2 MB)", and 4000x100 gives "Image is 4000x100; the limit is 1920x1080." Could also state the file's size. |

## What is strong

- A calm, coherent visual design.
- Honest copy ("stays in this browser").
- Every control is labelled, and focus rings are strong.
- Validator feedback is live.
- The delete confirm lists incoming links.
- The narrow-screen fallback with a full player works.
- Imports and uploads are firm, fast and clear.
- No HTML sinks, and the `postMessage` checks are correct.
- Zero third-party requests.
- A strict CSP fits with almost no work.

## Not checked

- Firefox and Safari.
- Screen-reader speech (only the accessibility tree was checked).
- Music and SFX uploads.
- The Variables tab in depth.
- Touch input.
- The `preview.html` CSP with `connect-src 'none'`.
- Real fal and Gemini calls (no key used, no spend).
- `npm audit`.
- The human first-minute time is an estimate; the steps were scripted.

Test projects remain in the ego-browser profile's IndexedDB for `127.0.0.1:8731`. They are local only and harmless.
