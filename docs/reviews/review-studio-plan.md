# Review: Studio plan (report only, uncommitted)

## VERDICT
Studio A+B+C in 3 days with one worker at a time is not realistic. A is 6-8 h on paper; the plan as listed (cast, assets, variables, validator, map, zip export, undo/redo, IndexedDB, shadcn setup) is closer to 12-16 h with review rounds. B adds a second platform (Better Auth + anonymous plugin + storage + rate limiter) that needs the owner's cloud account, which is the one thing the host/owner cannot hurry. C is a demo garnish. **Do A only, trimmed, as the third app on the skeleton. Replace B with a no-backend "share" (story.json to a URL/file) and defer B and C.** A Studio that works offline and deploys beside the two apps strengthens "template + distinct apps". A half-working login + AI pipeline blurs it and risks the Dec 3 submission.

## CUT OR DEFER (ranked, cut first)
1. C (fal) whole. Hard dependency on spend, moderation and a key. Defer. Offer a "paste image URL / upload" instead.
2. B whole: auth, shares table, rate limiter, Convex storage. Defer to "future work" in README.
3. Zip export (needs a zip lib or hand-rolled store-only zip). Export `story.json` with assets inlined as data URLs, or story.json only.
4. Sprite/music upload checks beyond type+size (decoded dimensions check is cheap, keep it for images only).
5. Graph/map view: `StoryMap` already exists in `packages/ui` (186 lines). Reuse, do not rebuild.
6. Undo/redo: keep a simple snapshot stack (20 steps), no per-field history.
7. Mobile editor: desktop-only editor, mobile play only.
8. shadcn CLI. See risk R1: hand-write ~6 components or copy 6.

## KEEP (ranked by judge value per hour)
| # | Feature | h |
|---|---|---|
| 1 | Templates (blank, Hollow, Exam Dungeon) + import/export `story.json` | 1.5 |
| 2 | Scene editor: lines, speaker picker, choices (target, simple condition/effect forms), next/ending | 4 |
| 3 | Live preview with `GrimoirePlayer` + "play from here" | 1.5 |
| 4 | Live validator panel (`validate()`), click diagnostic -> node | 1.5 |
| 5 | Asset upload (images, music) with type/size/dimension checks, blob URLs | 2 |
| 6 | Cast tab (name, colour, sprite) | 1 |
| 7 | Autosave to localStorage/IndexedDB + reset | 1 |
| 8 | Deploy at `/grimoire-kit/studio/` | 1 |
| 9 | Map: reuse `StoryMap` | 0.5 |
Total about 14 h. Variables tab: auto-create variables from effects/conditions, edit initial values in a small table (1 h, optional).

## RISKS
- **R1 Tailwind 4 + shadcn in the monorepo.** Current docs show the Vite flow: `pnpm add tailwindcss @tailwindcss/vite`, `@import "tailwindcss"`, `@` alias in tsconfig and vite config, then `pnpm dlx shadcn@latest init` ([shadcn Vite](https://ui.shadcn.com/docs/installation/vite)). The CLI also has a `--monorepo` mode that creates a `packages/ui` workspace; do NOT use it, it collides with `@grimoire/ui`. Run `init` inside `apps/studio` only. Fix: timebox 45 min; fallback is plain CSS like the other apps. Also pnpm 11 `allowBuilds` may need new entries.
- **R2 CSS leak.** `packages/ui/theme.css` uses `gk-` classes, but Tailwind preflight resets in the same page can change the player's look in the preview. Fix: mount the preview in an iframe or scope check in a visual test early (hour 1).
- **R3 Better Auth + anonymous.** The Convex guide for React SPA needs `better-auth@~1.7.x` pinned, `crossDomain` plugin, `convexClient`, CORS routes, `SITE_URL`, `VITE_CONVEX_SITE_URL` ([React guide](https://labs.convex.dev/better-auth/framework-guides/react)). Plugins beyond the supported set need a "local install" with schema generation by the Better Auth CLI, Node 22.12+ ([local install](https://labs.convex.dev/better-auth/features/local-install)). I could not confirm the anonymous plugin is in the supported set; assume local install (+2-3 h). Needs `npx convex dev` and env vars in the owner's account.
- **R4 GitHub Pages + hash routing** works (no server rewrites). Convex CORS is handled per the above, with `trustedOrigins` exact (no wildcards). Origin is `https://<owner>.github.io`; Pages origin has no path, so one entry.
- **R5 Convex storage vs R2.** Upload via `generateUploadUrl`, or an HTTP action ([upload docs](https://docs.convex.dev/file-storage/upload-files), [overview](https://docs.convex.dev/file-storage/overview)). The upload-URL route cannot enforce size or type server-side beforehand; you must check after upload (metadata) and delete. R2 component is extra setup and a Cloudflare account; not worth it at 3 MB caps.
- **R6 Memory-tight host.** Vite + Tailwind + tsc + shadcn deps raise build load. Fix: no parallel dev servers; run the studio build alone, no `convex dev` watcher during other work.
- **R7 Hollow/Dungeon templates hold paths.** Their `assets` are URL strings relative to each app's public folder. See skeleton changes.

## REQUIRED SKELETON CHANGES (small; decide before A starts)
Read from code:
- Engine exports `validate`, `create`, `stats`, `loadStoryFromObject`, `evaluate`, `applyEffect(s)`, `initialVars`, types. Enough for the editor.
- `GrimoirePlayer` takes `story`, `assetBase`, `theme`, `autoStart`, `intro`, `showMap`, `renderHud`. Asset src is built as `${assetBase}${path}`, so blob: or data: URLs work with `assetBase=""`. No change needed there.
- **No `startAt` prop.** `warp` is inside `useEngine` and is not exposed from `GrimoirePlayer`. Workaround with no skeleton change: pass a copy of the story with `meta.start` set to the chosen node. Re-key the player on change. Good enough.
- `StoryMap` and `Panel` are in `packages/ui` but check `index.ts` exports `StoryMap` before relying on it.
- Template import: the apps keep `story.json` in the app folder; Studio must import it via Vite `?raw`/JSON import from `../the-hollow/story.json` and rewrite asset paths to the app's deployed base. Needs a helper; no skeleton change.
- The schema has no length caps on text; add Studio-side limits (see Security).

## SECURITY
- **XSS:** no `dangerouslySetInnerHTML`/`innerHTML` in `packages/ui/src` or `apps/*/src` (grep: none). Text renders as React text, so user lines are safe. Keep it that way; add a test that the player renders `<img onerror>` as text.
- **SVG:** refuse. Allow PNG/JPG/WebP and MP3/OGG only. Check magic bytes, not `file.type`, and decode images (`createImageBitmap`) before accepting.
- **Imported story.json:** run through `loadStoryFromObject` + `validate`; clamp asset URL schemes to `blob:`, `data:image/*`, same-origin, reject `javascript:` and external `http` (tracking pixels).
- **Shares (if B ever built):** serve stories as JSON, never HTML; escape; per-user caps on count/size.
- **fal key:** only in Convex env; action behind auth + rate limit + hard counter in a single mutation (atomic reserve before call, refund on fail).
- **Moderation:** public demo with AI/uploaded images needs a report/unpublish path and an owner kill switch. Another reason to defer B/C.
- Anonymous accounts are cheap to farm; rate limits per IP are not available in Convex functions, so per-user limits do not stop spam. Real cap = global counters.

## COST
- Local-first with an explicit Publish is far cheaper than autosave to Convex. If autosave to Convex is ever built, debounce 5-10 s and write only on change; one session of 30 min at 1 write/10 s is about 180 mutations + the document size per write (story JSON 20-60 KB) in bandwidth, roughly 10 MB/session. Subscription reads re-run on each write. Plausible but the owner is already over the free plan, so avoid it.
- Per shared play: 1 query for the story + N storage URL fetches. A story with 10 images (about 5 MB) is about 5 MB of bandwidth per play; 1,000 plays is 5 GB. Check current Convex bandwidth pricing before B (not verified here).
- fal FLUX schnell is billed per megapixel, on the order of a fraction of a cent per image (verify on fal pricing before setting the cap). The $5 cap equals roughly 1,000+ images at that rate, so "10/user/day, 200/day" is looser than needed; use 5/user/day and a $2 cap.

## MISSING FOR A CREDIBLE PRODUCT
Onboarding (a 3-step first-run tip + the Hollow template open by default), empty states ("No scenes yet: add one"), "unsaved" indicator, keyboard shortcuts, a11y (labels on all form controls, focus order, contrast), confirm before delete/overwrite, a size warning near localStorage/IndexedDB limits. Prefer IndexedDB only if storing blobs; for JSON + data URLs under 5 MB, localStorage is simpler. Demo-video moment: pick a template, add a line and a choice in 20 s, validator turns red then green, press "Play from here", then Export and open in the Hollow shell. This sells "skeleton" better than any backend.
README must state the Studio is built only on `@grimoire/engine` + `@grimoire/ui` public exports.

## REVISED PLAN
**PR 1: Studio core (about 8 h).** `apps/studio`, Vite+React+Tailwind 4 (shadcn only if the init works in 45 min). Templates, scene editor, cast, image/music upload with checks, validator panel with jump, live preview with play-from-here, `StoryMap` reuse, localStorage autosave, import/export `story.json`.
Acceptance: fresh load shows templates; build a 3-scene story with a choice and an ending from blank without errors; validator shows an error for a bad jump and clears when fixed; preview plays it; export then re-import gives an identical story; SVG and oversize files are refused with a message; no `innerHTML`; `pnpm -r test`, `tsc` clean in all packages; no change in `packages/engine` or `packages/ui` except exports if needed; the existing two apps still build.
**PR 2: Polish + deploy + docs (about 4 h).** Deploy at `/grimoire-kit/studio/` through `deploy-pages.mjs` (add to `APPS`, base `/grimoire-kit/studio/`), onboarding, empty states, undo/redo (snapshot stack), variables table, optional zip export, a11y pass, README/Kiro write-up section, screenshots, demo script.
Acceptance: live URL loads and exports a story; Lighthouse a11y >= 90 on the editor; keyboard-only path through add scene/choice; demo script rehearsed in under 60 s.
**PR 3 (only if >= 8 h remain after PR 2, owner decides): "Share by file/URL".** Encode story (no assets) into the URL hash or download; read-only play route `#/play`. No backend. B (Convex) and C (fal) stay in README "Roadmap".

Docs read: https://ui.shadcn.com/docs/installation/vite , https://labs.convex.dev/better-auth/framework-guides/react , https://labs.convex.dev/better-auth/features/local-install , https://docs.convex.dev/file-storage/upload-files , https://docs.convex.dev/file-storage/overview . Not verified: Convex plan prices, fal pricing, anonymous plugin support in the component.
