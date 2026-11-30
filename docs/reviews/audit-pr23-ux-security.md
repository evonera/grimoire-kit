# Audit: PR #23 Studio BYOK AI (UX and security)

Head `c64162a4991a465732297180908c720a5d5a1976`. Independent auditor, report only, wrote none of the code. `apps/studio` built from a detached worktree and served from `dist` at `http://127.0.0.1:8724/grimoire-kit/studio/` with `Access-Control-Allow-Origin: *` (GitHub Pages sends the same header; without it the sandboxed preview cannot load its `crossorigin` module script, so a plain `python -m http.server` shows a blank preview). Meta CSP only, like Pages. Browser: ego-browser (Chromium, default profile). Fake keys only: `AIzaFAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKE00` and `fal-fake-1234:abcd`. The real-provider path was run with fake mode off, and every request to `fal.run`, `*.googleapis.com` and `fal.media` was caught by CDP `Fetch` interception and answered locally (preflight 204, then a 400/401 whose body echoed both keys). Interception was first proven to catch blob-worker fetches. Nothing reached a provider.

## VERDICT

**Merge after fixes 1 to 3.** The worker design holds up in a real browser. The key never shows up in the DOM, IndexedDB, the export, the URL, toasts or errors, and it goes only to the right host in the right header. The main gap is "Remember on this device": it stores the key in plain text on the shared `evonera.github.io` origin, and the warning understates who can read it.

## TOP 10 FIXES (ranked)

| # | Finding (evidence) | Fix | Min |
|---|---|---|---|
| 1 | **Remembered key is readable by every page on `evonera.github.io`.** Seen: `localStorage["grimoire-studio-ai-key:fal"]="fal-fake-1234:abcd"`. `localStorage` is shared per origin, not per path. So The Hollow, Exam Dungeon and any other `evonera` repo with Pages can read it, now or later. During this audit the same `127.0.0.1` origin held another app's `firebase*` IndexedDB, which shows the same sharing. The warning only says "anyone who uses this browser profile". The PR #21 baseline asked for memory-only keys. | Best: drop Remember (memory only, as the baseline said). If it stays, reword the warning: "Any page on evonera.github.io and any browser extension can read it." Better still, move the Studio to its own origin before keeping Remember. | 15 |
| 2 | **Spend caps and the cost confirm exist only on the page side.** A page script that wraps `Worker.prototype.postMessage` gets the worker handle. It then sent `{op:"image"}` straight to the worker, and the worker made a second `fal.run` request with no confirm and no cap. The worker itself only blocks a second request while one is running. | Count caps inside `AiCore` (worker), next to `track()`. Keep the page guard for UX. | 30 |
| 3 | **Page script can read a key while it is being set.** The same hook captured `{"op":"setKey","key":"fal-fake-1234:abcd"}`. This cannot be fixed in a browser-only design. Any same-origin script or extension can also read the password field. The Settings text "Your key stays in this tab" is right only for the tab, not for scripts in it. | Copy fix: add "Browser extensions and other pages on this site can see it." Keep `script-src 'self'` strict; this is why it matters. | 5 |
| 4 | **"Failed to fetch" on a network or CORS failure.** With the preflight refused, the Draft dialog showed only "No story this time / Failed to fetch". | Map `TypeError` from `fetch` to "Could not reach Google/fal. Check your connection or try again." | 10 |
| 5 | **"Remember" switch stays on after "Forget key".** After Forget: `localStorage` empty and badge "No key", but the switch is still `aria-checked=true`. The next "Use key" stores the key again. | Reset `remember` to false in the Forget handler. | 5 |
| 6 | **The cap resets on reload.** The message says "Reload the page to start a new session". So the cap guards against runaway loops, not against spend. | Say so in Settings ("a safety stop, not a budget"). Point to the provider's own spending limit, which is the real budget. | 5 |
| 7 | **Fake mode shows real prices.** With `?ai=fake` the form says "About $0.034 · 20 left" and the Draft confirm says "about $0.033 per attempt". Only the last confirm line says nothing is charged. | Show "$0 (fake)" when `status.fake` is on. | 5 |
| 8 | **Double redaction mark.** The error read `... [key hidden] hidden] / [key hidden]`. The exact-key pass runs first, then `Key\s+\S+` matches `Key [key`. | Run the regex before the known-key pass, or skip `Key [key hidden]`. | 5 |
| 9 | **AI disclosure stops at the editor.** The Credits list and the badges live only in the project (`assetMeta`). The exported `story.json` and the played game carry no AI mark. Only the fake placeholder has "AI placeholder" drawn into its pixels. Drafted stories get no "AI-drafted" note anywhere. | Add an optional `meta.credits` string on export, filled from Credits, and an "AI-drafted" line on drafted projects. | 30 |
| 10 | **CSP keeps `worker-src blob:`.** The baseline had `worker-src 'self'`. The risk is low because `script-src 'self'` blocks injected script, and an attacker needs script to make a blob. But a file worker would keep the baseline. | Build with `?worker` (a file in `assets/`) and set `worker-src 'self'`. | 15 |

Small copy issues: "limit of 1 images", "about under $0.01".

## Key-safety table (fake keys, real browser)

| Location | Found? |
|---|---|
| `localStorage`, Remember off | Not found |
| `localStorage`, Remember on | **Found** (plain text, fix 1) |
| `localStorage` after "Forget key" | Not found (cleared; worker status `fal:false`) |
| `sessionStorage`, cookies, Cache Storage, service workers | Not found (none used) |
| IndexedDB `grimoire-studio` (projects, 27 KB) | Not found (prompt and AI meta stored, no key) |
| Exported `story.json` | Not found |
| Page DOM `outerHTML`, input values after "Use key" | Not found (field cleared) |
| Preview iframe | Not found. The frame gets the story only; the story has no key. Its DOM could not be read (cross-origin OOPIF). |
| URL | Not found |
| Toasts ("fal.ai key set and remembered on this device.") | Not found |
| Error text with the provider echoing both keys | Not found: "The key was refused. Check it in Settings. (Invalid key [key hidden])" |
| Console / `Log` entries | Not found (only "password field not in a form" hints) |
| Network, fake mode | Only `127.0.0.1`, `blob:`, `data:` and an extension's own files. No provider host. |
| Network, real mode (intercepted) | Key only in `x-goog-api-key` to `generativelanguage.googleapis.com` or `authorization: Key` to `fal.run`. Not in URL or body. No Referer, no cookie. |
| Page script asks the worker for the key (`op:"getKey"`) | No reply, so no key |
| Page script hooks `Worker.prototype.postMessage` | **Found** during `setKey` (fix 3; inherent) |

## CSP result

- 0 `securitypolicyviolation` events and 0 "Refused" log entries in a full fake session: Home, settings, draft (3 rounds), generate, add, Improve, preview. The real-mode run had none either.
- `connect-src` is tighter than the baseline. It drops `queue.fal.run` and `rest.alpha.fal.ai`, which the plain `fal.run` calls do not need.
- `img-src` is unchanged: images come back as `data:`.
- The blob worker runs under the page policy. It needs `worker-src blob:` and nothing looser (fix 10). The preview keeps `connect-src 'none'; worker-src 'none'`.

## UX findings

- **Time to result (fake):** settings to key set takes under 10 s. A backdrop takes 2.0 s from Continue to result, then one click to assign it to the scene. A draft takes 4.4 s for 3 rounds and opens as a new, playable project ("Ready to play", 5 scenes, 2 endings). Real providers will be slower; not measured.
- **Inviting:** the Home "Draft with AI" card is clear. On the scene, the backdrop generator is an icon-only sparkle button next to the Backdrop select (labelled, but easy to miss). "Improve with AI" is a labelled button.
- **No key:** each entry point shows "Add your key in Settings" with an "Open AI settings" button. This is friendly.
- **Cost confirm:** it names the model, the estimate, a link to the price page, "your provider bills the real amount" and how many are left. It is clear. Focus goes to Generate.
- **Cancel:** it works mid-request, returns to the form, and the unit comes back ("1 left").
- **Cap:** at 0, Continue is disabled and a `role=status` message explains why.
- **One at a time:** this is enforced in both the page and the worker ("Another AI request is running…").
- **Repair loop:** readable ("Draft 1: 3 problems. Fixing… / Draft 2: 1 problem. Fixing… / Draft 3…"). It shows counts only; the problems are listed only on failure (top 5).
- The default asset name is the first 4 words of the prompt, and an HTML prompt became `img_src_x_onerror_alert_1_script_aler`. It is inert, but ugly.

## Accessibility

- Key inputs are `type=password` with sr-only labels. Switches and limit inputs have labels. Forget buttons have names ("Forget fal.ai key").
- Progress uses `role=status aria-live=polite` (generate, improve) and `aria-live` on the draft log. Errors use `role=alert`.
- The confirm is `role=alertdialog` with a label. Focus moves into dialogs. While running, focus sits on the dialog, because the Generate button is gone; Cancel is not focused.
- Template cards are `div role=button tabIndex=0`. They can be focused; Enter and Space were not checked.

## Abuse and content

- The prompt `<img src=x onerror=alert(1)><script>alert(2)</script>…` showed as text in the toast, the asset name and the stored meta. No dialog opened and no CSP event fired. The same text in the draft idea was also inert.
- Generated images go through `acceptGenerated`. Oversize images are redrawn to the limit as WebP and re-checked with the upload rules. Anything that does not decode is refused. Drafted stories pass the engine validator and then `importStory`, the same rules as a file import. `sanitize()` strips assets, sprites and `$schema` from model output.

## Production gating (`?ai=fake`)

After merge, anyone can add `?ai=fake` on the live Studio. It only swaps the worker to the local placeholder provider. There is no network, no cost, and the "Fake AI is on" alert and "fake" badge show. Upload checks, the validator and import rules still run. Assets are tagged `source: "fake"` and the image says "AI placeholder (fake provider)". A shared `?ai=fake` link makes real keys do nothing, which is confusing but harmless. **Not harmful;** no fix needed.

## What is strong

- The key holder is a worker with no read-back op, and its replies were checked live. Redaction works on hostile provider bodies.
- The worker has its own host allowlist, `credentials:"omit"`, `no-referrer`, and refuses `key=` in URLs.
- The cost confirm, Cancel with refund, a single request slot, and "caps can only be lowered" all work.
- AI output goes through the same validator, import and upload checks as user files.
- A real fake provider makes the whole flow testable with no key.

## Not checked

Real keys and real provider latency; the fal `https` image path (`fal.media`); the sprite path and background removal; whether a speaker sprite stored as a raw `data:` URL (`Editor.tsx`, `sprite: a.dataUrl`) survives export and re-import; the Credits view in my own run (seen only in the PR screenshot); keyboard-only end to end, Enter/Space on template cards and screen-reader speech; Firefox and Safari; narrow widths; the preview iframe's own message log (cross-origin OOPIF, not reachable with this tool).
