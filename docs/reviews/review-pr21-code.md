# Code review: PR #21 (Studio core)

Ref reviewed: `247c8fd69855272743f92098ddbbce6edfc4648c` (detached worktree, clean tree before my checks). Report only; nothing posted to GitHub.
Method: Addy Osmani code-review-and-quality (tests first, five axes, mutation experiment, dependency discipline) plus the Anthropic code-review filter (high signal only; every kept finding re-checked against the code). No sub-agents, no browser, no dev server.

## VERDICT: Approve (no Critical findings; 2 Required fixes recommended before merge, both small)

Local checks at the head: `pnpm vitest run` 216/216 pass, `tsc --noEmit` clean in `apps/studio`, `pnpm build` ok. No file under `packages/*` or `tools/` or the two other apps changed (diff outside `apps/studio` is only `pnpm-lock.yaml` and 7 screenshots). Studio imports only `@grimoire/engine` (24 imports) and `@grimoire/ui` (1 import, `GrimoirePlayer`/`StoryMap`), no deep import.

Counts: Critical 0 | Required 2 | Consider 4 | Nit 1 | FYI 3.

## Findings (ordered by leverage)

1. **Required: lost edits during upload.** `apps/studio/src/components/AssetsTab.tsx:56-58` builds `added.story` from the `story` prop captured before the `await readAssetFile` (line 46), then calls `update(() => added.story)`. Anything the user changed while decode ran (or during a multi-file loop) is overwritten, and it is one undo step that also reverts it. Fix: `update((s) => addAsset(s, k.kind, file.name, r.dataUrl).story)` and read key/group from the returned value (compute the key from the same `s`); track `running` separately.
2. **Required: `pnpm-lock.yaml` is out of sync with `apps/studio/package.json`.** `pnpm install --frozen-lockfile` fails at the head: "4 dependencies were added: cmdk, next-themes, react-resizable-panels, sonner" (lockfile had 0 `cmdk` entries; a normal install adds 75 lines). CI uses `--no-frozen-lockfile` (`.github/workflows/ci.yml:26`) so it will not fail there, but the committed lockfile does not pin what ships. Fix: run `pnpm install` and commit the lockfile.
3. **Consider: dead code, about 770 lines of unused shadcn files and one unused dependency.** Not imported anywhere: `components/ui/{accordion,avatar,checkbox,collapsible,field,hover-card,popover,sheet,spinner}.tsx`. `next-themes` is in `package.json:15` but never imported in `src/`. `src/preview-main.tsx:36` keeps a `?view=map` branch using the skeleton `StoryMap`, but every `<PreviewFrame>` call passes `view="player"` (`Editor.tsx:233,395`) and the PR text says `StoryMap` is not used. Fix: delete them (the shadcn CLI re-adds on demand).
4. **Consider: global Ctrl/Cmd+Z hijacks text fields.** `Editor.tsx:198-200` calls `preventDefault()` and runs story undo even when focus is in an `INPUT`/`TEXTAREA` (the `typing` guard is only applied to Delete). Native per-field undo is lost and a typo fix undoes a whole coalesced edit. Fix: when `typing`, let the browser handle it (or only take over when the field is unchanged since the last commit).
5. **Consider: IndexedDB content is trusted on load.** `lib/db.ts:43` returns the stored `Story` straight into `Editor` with no `loadStoryFromObject`, `disallowedAssets` or `limitProblems`; only import runs those. Reaching it needs same-origin script or devtools, so impact is low today, but the next PR (keys, generated assets) raises the value of the origin. Fix: run `importStory(JSON.stringify(p.story))`-style validation in `getProject`/`listProjects` and drop the project into the error state on failure.
6. **Consider: coverage gaps found by mutation (see below).** Missing tests: deleting the start scene (`deleteNode` fallback start), a scheme-bearing URL (e.g. a `data:`/`blob:` URL) passing through `absolutizeAssets`, `detectVars` type taken from a later typed use, and the exact-limit upload size (`size === max`).
7. **Nit: `Editor.tsx:98-103` filters W003 by `d.message.includes('images["key"]')`.** It depends on the engine's message text (`packages/engine/src/validate.ts:341`). Works today; a diagnostic field for the asset key would be sturdier. Not for this PR.
8. **FYI: no flush on tab close.** Autosave is a 500 ms timer (`Editor.tsx:117-123`); `leave()` flushes, closing the tab inside that window loses the last half second. Acceptable for a local-first editor.
9. **FYI: templates import another app's file.** `templates/hollow.ts:11` does `import("../../../the-hollow/story.json")` (and the dungeon one likewise). That couples Studio's build to the sibling apps' folder layout; it does not touch the skeleton, so it is not a boundary violation.
10. **FYI: change size.** About 10.8k added lines, but about 3.3k are generated `components/ui/*` and 7 are screenshots, so about 6.4k hand-written TS/TSX across `lib` (11 small pure modules) and components. A clean split would have been: (a) `lib/` + tests, (b) shell, templates, home, (c) scene editor, cast, variables, (d) assets + uploads + preview iframe, (e) map. Not blocking.

## Security review (focus list)

- Upload: magic bytes sniffed from the real bytes, not `file.type` (`assetFiles.ts:14-16`); SVG refused including when renamed `.png` (sniffed on the first 1 KB, `sniff.ts:21`); `createImageBitmap` decode plus dimension cap before accepting; sizes judged on the decoded byte length. Fine.
- Import allowlist (`urls.ts`): `javascript:`, `data:image/svg+xml`, `data:text/html`, external http(s), `file:`, protocol-relative `//evil` and a look-alike host prefix are all refused and covered by the test at `test/lib.test.ts:101-102`. The data-URL regex is anchored and linear. Allowlist covers `assets.*` and `speakers.*.sprite`, the only URL-bearing fields in the format. Fine.
- `innerHTML`/`dangerouslySetInnerHTML`: none in `apps/studio/src` (grep). The skeleton puts asset URLs into `style={{backgroundImage: url("...")}}` (`packages/ui/src/SceneLayer.tsx:56`); a quote in a URL can at most make that one declaration invalid, so no injection. Fine.
- Iframe preview: same-origin `preview.html`. No `sandbox` attribute (`PreviewFrame.tsx:49`); with the same origin, `allow-scripts allow-same-origin` would add nothing, so this is not a finding. Both directions check `e.origin === location.origin` and `e.source` (the frame window / `window.parent`), and shape-check the payload (`protocol.ts`); both sends use `location.origin`, never `*`. Fine.
- Text caps: UI `maxLength` plus import `limitProblems`; editing paths have `maxLength`. Fine.

## Correctness walk-through

- Rename with reference rewrite (`ops.ts:52-70`): rewrites `next`, every choice `go`, `meta.start`; refuses empty/dup/invalid ids. Tested; mutations die.
- Delete with incoming links: leaves dangling links on purpose so the validator flags them; confirm dialog lists incoming links. Start scene falls back to the first remaining key (untested, see 6).
- Undo/redo (`history.ts`): reference snapshots, 30 steps, coalescing keyed by field and 1 s window. Correct.
- Autosave: debounce clears on change and unmount; `leave()` flushes. No lost-write race found beyond 8.
- Export then import: plain JSON round-trip; test asserts equality; the imported file passes the same allowlist (template URLs stay allowed through `DEPLOYED`).
- Variable auto-detect, template path rewrite (`assetUrls.ts`): correct for relative paths; scheme check untested (6).

## Next-PR readiness (bring-your-own-key AI)

- CSP: `pnpm build` output has no inline `<script>`, no `eval`/`new Function` in `dist/assets/*.js`, no `style=` in the HTML. A strict CSP would still need `style-src 'unsafe-inline'` (React `style` props in the skeleton), `img-src`/`media-src` with `data:` and `blob:` plus `https://evonera.github.io` (template assets), and `connect-src` for the model API.
- One add-asset function: yes, `lib/addAsset.ts` is the only function that writes into `story.assets`; the Assets tab is its only caller. Fix 1 above should be done first, because a generated asset arriving after an await has the same race.

## Mutation experiments

Each mutation applied to one line, `pnpm vitest run apps/studio` run, file restored from a copy (tree clean after).

| File: mutation | Result |
|---|---|
| ops.ts: duplicate-id check inverted | caught (2 fail) |
| ops.ts: rename skips `next` rewrite | caught |
| ops.ts: incoming-link choice test inverted | caught |
| ops.ts: `deleteNode` start fallback inverted | **survived** |
| ops.ts: `detectVars` keep-first type | **survived** |
| urls.ts: same-origin test inverted | caught (8 fail) |
| urls.ts: protocol check removed | survived, equivalent (a `javascript:` URL still fails the origin and prefix checks) |
| urls.ts: `blob:` refused | caught |
| urls.ts: data URL regex bypassed | caught (3 fail) |
| sniff.ts: MP3 version bits inverted | caught |
| sniff.ts: SVG sniff broken | caught |
| upload.ts: `size > max` to `>=` | **survived** (no test at exactly the limit) |
| upload.ts: dimension `\|\|` to `&&` | caught |
| history.ts: coalesce inverted | caught (2 fail) |
| history.ts: limit keeps oldest | caught |
| io.ts: E000 ignored / allowlist skipped / limits skipped | all caught |
| assetUrls.ts: scheme check broken | **survived** |

Result: 20 mutants, 16 killed, 3 survivors worth a test (listed in finding 6), 1 equivalent.

## Dependencies (new in `apps/studio/package.json`)

| Package | Use | Notes |
|---|---|---|
| radix-ui ^1.8.1 | shadcn primitives | MIT, active; heavy but tree-shaken |
| cmdk ^1.1.1 | command palette | MIT, small |
| sonner ^2.0.8 | toasts | MIT, small |
| react-resizable-panels ^4.27.0 | split panes | MIT, active |
| class-variance-authority ^0.7.1 | shadcn variants | MIT, small |
| cn ^0.5.2 | class merging (shadcn's `cn`, maintainer shadcn, repo shadcn-ui/cn, 2026-11-02) | MIT; real, not a typosquat |
| shadcn ^4.23.1 | only `shadcn/tailwind.css` import (`index.css:3`) | MIT; a CLI package as a runtime dependency pulls its tree into installs |
| lucide-react ^1.84.0 | icons | ISC, tree-shaken |
| tw-animate-css ^1.4.0 | animation utilities | MIT |
| @fontsource-variable/inter ^5.3.0 | bundled font (no CDN) | OFL |
| next-themes ^0.4.6 | **unused** | remove |
| dev: tailwindcss/@tailwindcss/vite ^4, vite ^6, @vitejs/plugin-react ^4 | build | MIT |

Lockfile: out of sync (finding 2). I did not run `npm audit`. Studio main JS is 412 kB (129 kB gzip), preview JS 34 kB.

## Checked and fine

Skeleton boundary (no `packages/*` change, public exports only); magic-byte upload checks; SVG refusal; URL allowlist and its tests; iframe messaging origins and `targetOrigin`; no HTML injection sinks; text caps; rename/delete/undo/export-import logic; template path rewriting for relative paths; build has no inline script or eval; 216 tests green; tsc clean.

Not checked: browser behaviour (covered by a separate audit), Firefox/Safari, accessibility, `npm audit`, the engine's own tests beyond running them.
