# UI/UX plan: one look for the landing page, the games and the Studio

Status: plan only. Written 2026-12-01 against `origin/main` 977f070. Nothing here is built yet.
Budget: one implementation day by one worker, then one fix round. Freeze: Dec 2 night IST.

The owner asked: "analyse shadcn ui components and change the overall theme of the website, it looks
very vibecoded … make a plan to improve the ui ux, add shadcn components mainly in the dropdownmenu and more".

## 1. What reads as "vibe-coded" today

Checked live on https://grimoire-kit.pages.dev in ego-browser at 1440 x 900 and 390 x 844.
The computed-style counts come from `getComputedStyle` over every visible text node.

| # | Page | Element | What looks generated | Evidence |
|---|------|---------|----------------------|----------|
| V1 | `/` landing | tag line, card hover, footer link | Generic violet `#c9a6ff`. Nothing else in the product uses violet: the Studio and the games are gold. | `tools/deploy-pages.mjs:96-105`, also `:153` (redirect page) |
| V2 | `/` | whole page | No hero and no call to action. Three equal cards, then 40% of the 1440 viewport is empty. This is the "stock card grid" pattern. | screenshot `land-1440` |
| V3 | `/` | cards | Card heights differ (Studio 312 px, the others 288 px) because the blurb lengths differ. | screenshot `land-1440` |
| V4 | `/` | type | `system-ui` body with a Baskerville `h1`. The serif appears once, so it looks accidental. | 2 families, 4 sizes |
| V5 | `/studio/` home | eyebrow | Sparkle-icon pill "Grimoire Studio" above the h1. This is the common AI-template eyebrow. | `Home.tsx:84-86` |
| V6 | `/studio/` | icons | `<Sparkles` appears 17 times in Studio components (eyebrow, AI card, buttons, "AI-drafted" badge, editor AI button, dialogs). | `grep -rn '<Sparkles' apps/studio/src` |
| V7 | `/studio/` | section label | Tracked ALL-CAPS "FULL EXAMPLES TO LEARN FROM". The Anthropic skill names this as a template tell. | `Home.tsx:143` |
| V8 | `/studio/` | template grid | Seven cards in a 4-column grid leave one empty slot. The Quiz builder card is dashed with no cover. | screenshot `studio-1440` |
| V9 | `/studio/` + editor | type scale | 6 text sizes on the home page (10, 11, 12, 14, 16, 30 px) and Inter Variable everywhere. Inter is the default AI face. | stats `studio` |
| V10 | Studio editor | radii | 10 radius values on one screen: 4, 6, 8, 10, 14, 26 px, pill, and half-rounded tabs. The "Start scene" chip is a 26 px pill beside 8 px buttons. | stats `editor`, `SceneEditor.tsx:205` |
| V11 | Studio editor | header | 9 controls of equal weight in one row. "Export story.json" shows twice: as a primary button and inside the File menu. | `Editor.tsx:460-478` |
| V12 | Studio editor | File menu | It holds only 2 items, and its 1-word labels wrap ("Import / story.json…"). It is too thin to justify a menu. | screenshot `editor-file-1440` |
| V13 | Studio editor | scene actions | 5 outline buttons (Start, Play from here, Insert, Improve with AI, Delete) wrap onto 2 rows at 1237 px. | screenshot `editor-1440` |
| V14 | Studio editor | colours | Two yellows side by side: gold `--primary` and Tailwind `amber-200/400` for guidance and warnings. `emerald-*` and `red-*` are hard-coded in 21 places. | `grep amber-\|emerald-\|red-[0-9]` |
| V15 | Studio | tokens | `index.css` still carries the full shadcn neutral `:root`/`.dark` set, then overrides `.dark` with hex. Two palettes, one dead. | `index.css:52-150` |
| V16 | Studio | motion | No `prefers-reduced-motion` rule. Menus, dialogs and the pulse dot animate for everyone. The games do have one. | `grep prefers-reduced-motion` |
| V17 | `/exam-dungeon/` | title | The "EXAM DUNGEON" title sits on the circuit-panel art, and "Begin" sits over the 3 decorative cards (1440 and 390). | screenshots `dungeon-*` |
| V18 | all | brand | Three accents for one product: violet (landing), gold (Studio, Hollow), orange (Dungeon). Radius is 8 px on the landing, 2 px in Dungeon, 8 to 26 px in the Studio. | stats above |

What already works and must stay: The Hollow's title screen (painted scene, display serif, one gold
button), the Studio's live preview card, the resizable 3-pane editor, the toasts, the Ctrl K palette.
No emoji appear anywhere.

## 2. Sources used

- shadcn/ui theming, tokens and radius scale: https://ui.shadcn.com/docs/theming
- shadcn/ui component list (Menubar, Context Menu, Hover Card, Sheet, Popover, Breadcrumb, Sidebar, Spinner): https://ui.shadcn.com/docs/components
- shadcn/ui DropdownMenu anatomy (Group, Label, Sub, Shortcut, CheckboxItem, RadioGroup, `variant="destructive"`): https://ui.shadcn.com/docs/components/radix/dropdown-menu
- shadcn create and the styles (Vega, Nova, Maia, Lyra, Mira): https://ui.shadcn.com/docs/changelog/2025-12-shadcn-create
- tweakcn presets (Amber Minimal, Solar Dusk, Cosmic Night, Elegant Luxury): https://github.com/jnsahaj/tweakcn and https://adminlte.io/blog/shadcn-ui-themes/
- Anthropic frontend-design skill (template tells, type rules, "spend your boldness in one place"): https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md
- Vercel Web Interface Guidelines (focus, hit targets, ellipsis on menu items that open dialogs, reduced motion): https://vercel.com/design/guidelines
- addyosmani frontend-ui-engineering, "Avoid the AI aesthetic" table: https://github.com/addyosmani/agent-skills/blob/main/skills/frontend-ui-engineering/SKILL.md
- Local skill `~/.kiro/crew/skills/living-ui/SKILL.md` (one lit element, reduced motion path, verify by screenshot)

How they shape the plan:
- shadcn: change the tokens and leave the component classes alone. Add new tokens (`--success`, `--warning`) the documented way: `:root`, `.dark` and `@theme inline`.
- tweakcn: none of its presets is used as-is. Each one is a known look, and a preset is itself a "template" signal. The palette below borrows only the method: OKLCH, one hue family, one accent.
- Anthropic and addyosmani: drop the eyebrow pill, the ALL-CAPS label, the purple and the identical-card grid. Use one deliberate display face, one bold element per screen, and a radius hierarchy instead of one value everywhere.
- Vercel: put an ellipsis on menu items that open a dialog ("Import story.json…", "AI settings…"). Keep visible `:focus-visible` rings, 24 px minimum hit targets (44 px on touch, already a game rule), a reduced-motion path and polite toasts. Sonner already provides the toasts.

## 3. Theme direction: "Ink and candle"

The idea is an old book read by candlelight. The ink is blue-black, the text is the colour of paper,
and the one accent is candle gold. The gold already lives in the Studio and The Hollow, so the brand
keeps it and drops the violet. One old printed display face is the one bold move. Everything else stays quiet.

This is not one of the five clusters the Anthropic skill names. The background is not cream, the accent is
not acid green or vermilion, there are no hairline broadsheet rules, the radius is not one size everywhere,
and there are no eyebrows.

### 3.1 Colour tokens (shadcn names, OKLCH)

The Studio stays dark (it adds `class="dark"` today). Light values are defined so `:root` is not left as the
dead neutral set, and so a later light mode or print view has correct pairs.

| Token | Dark (`.dark`) | Light (`:root`) | Use |
|-------|----------------|-----------------|-----|
| `--background` | `oklch(0.17 0.025 268)` | `oklch(0.97 0.012 85)` | page |
| `--foreground` | `oklch(0.93 0.02 85)` | `oklch(0.22 0.03 268)` | text |
| `--card` | `oklch(0.205 0.028 268)` | `oklch(0.99 0.008 85)` | panels |
| `--card-foreground` | `oklch(0.93 0.02 85)` | `oklch(0.22 0.03 268)` | |
| `--popover` | `oklch(0.23 0.03 268)` | `oklch(0.99 0.008 85)` | menus, dialogs |
| `--popover-foreground` | `oklch(0.95 0.018 85)` | `oklch(0.22 0.03 268)` | |
| `--primary` | `oklch(0.80 0.13 82)` | `oklch(0.52 0.11 70)` | the one accent: candle gold |
| `--primary-foreground` | `oklch(0.19 0.03 268)` | `oklch(0.98 0.01 85)` | |
| `--secondary` | `oklch(0.26 0.03 268)` | `oklch(0.93 0.015 85)` | |
| `--secondary-foreground` | `oklch(0.93 0.02 85)` | `oklch(0.22 0.03 268)` | |
| `--muted` | `oklch(0.235 0.025 268)` | `oklch(0.94 0.012 85)` | |
| `--muted-foreground` | `oklch(0.72 0.03 265)` | `oklch(0.48 0.03 265)` | hints (AA on background) |
| `--accent` | `oklch(0.29 0.04 268)` | `oklch(0.92 0.02 85)` | hover and selected rows |
| `--accent-foreground` | `oklch(0.97 0.015 85)` | `oklch(0.22 0.03 268)` | |
| `--destructive` | `oklch(0.68 0.17 25)` | `oklch(0.55 0.19 27)` | wax red |
| `--success` (new) | `oklch(0.75 0.11 170)` | `oklch(0.50 0.10 170)` | verdigris: "Saved", "Ready to play" |
| `--warning` (new) | `oklch(0.77 0.15 55)` | `oklch(0.56 0.14 50)` | ember: guidance, size warning. Hue 55 is far from gold 82, which fixes V14. |
| `--border` | `oklch(0.93 0.02 85 / 12%)` | `oklch(0.22 0.03 268 / 12%)` | |
| `--input` | `oklch(0.93 0.02 85 / 18%)` | `oklch(0.22 0.03 268 / 18%)` | |
| `--ring` | `oklch(0.80 0.13 82)` | `oklch(0.52 0.11 70)` | focus = accent |
| `--chart-1..5` | gold, verdigris, ember, `oklch(0.70 0.08 268)`, `oklch(0.55 0.03 268)` | same hues, light L | unused today |
| `--sidebar*` | copy card, foreground, primary, accent, border, ring | same | unused today |

Contrast: check these with the browser's contrast picker during M9; do not assume them. Targets are
foreground on background at 7:1 or more, muted-foreground on card at 4.5:1 or more, and
primary-foreground on primary at 4.5:1 or more.

### 3.2 Type

| Role | Face | Package (self-hosted, CSP `font-src 'self'`) | Where |
|------|------|-------------------------------------------|-------|
| Display | IM Fell English, 400 regular and italic | `@fontsource/im-fell-english@5.3.0` | landing h1, Studio home h1, dialog titles, game titles (`--gk-font-display`) |
| Text / UI | Atkinson Hyperlegible Next Variable, 200 to 800 | `@fontsource-variable/atkinson-hyperlegible-next@5.3.0` | everything else in the Studio and on the landing |
| Mono | system `ui-monospace` stack (no change) | none | scene ids, `[guidance]`, code |

Why these two: IM Fell is a digitised 17th-century printing type, the face of an actual grimoire, and it is
rare in generated UIs. Atkinson Hyperlegible was made for low-vision readers, which fits the teachers the
Studio targets, and it replaces Inter (V9). Remove `@fontsource-variable/inter` from `apps/studio/package.json`.

Scale: 4 sizes plus one display size. The Studio uses only Tailwind `text-xs` (12), `text-sm` (14),
`text-base` (16), `text-lg` (18) and the display size `text-4xl` (36, IM Fell, h1 only). Remove `text-[10px]`
and `text-[11px]` (V9). Use sentence case everywhere. No `uppercase tracking-wide` labels.

The games keep their story text faces (Hollow Charter, Dungeon mono) because those are part of each world.
They share the display face for titles, so all three apps read as one product.

### 3.3 Radius, shadow, spacing, motion

- `--radius: 0.375rem` (6 px). In the derived scale `rounded-md` is about 5 px for inputs and buttons, `rounded-lg` is 6 px for menus, and `rounded-xl` is about 8 px for cards and dialogs. Pills (`rounded-full`) are only for status dots and avatar-like round icons. This fixes V10.
- Shadows: menus and dialogs only, `0 8px 24px oklch(0.05 0.02 268 / 55%)`. Cards get a border and no shadow.
- Spacing: Tailwind 4 px steps only. Use 2/3/4/6/8 (8, 12, 16, 24, 32 px). Panel padding is 16 px. Gaps between sections are 24 px.
- Motion: use the existing shadcn/tw-animate enters (fade and zoom, about 150 ms) and nothing new. Allow one orchestrated moment: the landing hero fades in once over 400 ms. Add reduced motion to `index.css`:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
```

### 3.4 Same tokens in `packages/ui/src/theme.css` (games and the Studio preview)

`packages/ui` stays plain CSS with no dependencies and no font files. It only names font families,
and the apps load the files. `tools/boundary.test.ts` bans the words `hollow|horror|quiz|dungeon|exam|ghost|torch`
in `packages/engine` and `packages/ui`, so comments must not say "spooky story" or name a game.

| shadcn token | `--gk-*` default in `packages/ui/src/theme.css :root` | Note |
|--------------|-----------------------------------------------------|------|
| `--background` | `--gk-bg: oklch(0.17 0.025 268)` | was `#1a1a2e` |
| `--foreground` | `--gk-text` and `--gk-choice-text: oklch(0.93 0.02 85)` | |
| `--primary` | `--gk-accent: oklch(0.80 0.13 82)` | same gold family as today's `#c9a227`, a little lighter |
| `--muted-foreground` | `--gk-muted: oklch(0.72 0.03 265)` | |
| `--ring` | `--gk-focus: var(--gk-accent)` | was white |
| `--radius` | `--gk-radius: 6px` | the r-sm, r-md and r-lg tokens derive from it already |
| `--font-heading` | `--gk-font-display: "IM Fell English", Baskerville, Garamond, serif` | family name only |
| `--font-sans` | `--gk-font: "Atkinson Hyperlegible Next Variable", system-ui, sans-serif` | apps may override |

All derived tokens (`--gk-surface`, `--gk-line`, `--gk-lit` and the rest) use `color-mix(in srgb, …)`. That
accepts OKLCH inputs, so the derived tokens need no change. `ThemeConfig` keeps working because it overrides
the same variables inline.

Per game, in `main.tsx` (app level, allowed):
- The Hollow keeps its navy, amber and bone colours and Charter text. Add `import "@fontsource/im-fell-english";` and set `--gk-font-display` to `"IM Fell English", Baskerville, serif`. Set `--gk-radius: 6px`.
- Exam Dungeon keeps stone and torch orange, which marks the second app as a different world, and keeps mono text. Make the same font import and the same `--gk-font-display`. Change `--gk-radius` from 2 px to 4 px so it stays boxier but on the same scale.
- Landing: inline `@font-face` for both faces. `buildSite` copies the woff2 files to `fonts/`. Use the same OKLCH values as the dark column above.

## 4. shadcn parts: what is there, what is unused, what to add

The 29 parts in `apps/studio/src/components/ui` were counted by imports outside `ui/`.
Every one is imported at least once except `toggle`, which is used only inside `toggle-group`. That is fine and needs no change.
So the job is not unused parts. The job is to put actions into menus with structure and to drop the button rows.

Underused today:
- `dropdown-menu`: used 4 times with only Item and Separator. It never uses Group, Label, Sub, Shortcut, CheckboxItem or `variant="destructive"`.
- `kbd`: used once.
- `tooltip`: used through `IconTip` in the editor header only.

Add with `pnpm dlx shadcn@4.23.1 add <name>` run inside `apps/studio`, with style `radix-vega` and no change to `components.json`:

| Part | Why | Rows |
|------|-----|------|
| `menubar` | Editor File / Edit / Scene / AI / View menus replace the 9-button header | M3 |
| `context-menu` | right-click (and Shift F10) on scene rows and map nodes, with the same items as the overflow menu | C1 |
| `hover-card` | map node preview (first line, choices count) | C3 |
| `sheet` | Problems panel at narrow widths | C4 |
| `popover` | size meter details instead of a `title` attribute | C6 |
| `spinner` | loading state on AI dialog buttons ("Drafting…") | C7 |

After each `add`: the existing parts import `cn` from the `cn` package (28 files), but the CLI writes
`@/lib/utils`. Both work. Pick `cn` from `"cn"` to match the 28 existing files and fix the import in each new file.
Do not re-run `add` on existing parts, because that overwrites earlier token edits.

Not adding:
- `sidebar`: it would fight `ResizablePanelGroup` and the 1024 px minimum.
- `breadcrumb`: the header already has the title input, and a breadcrumb would add a row.
- `navigation-menu`: there is no site navigation in the Studio.
- A style switch to Nova or Lyra: it means regenerating 29 parts on freeze day.

### 4.1 Menu map (the DropdownMenu work the owner asked for)

Editor header, after M3. Left: `← Projects`, title input, save dot. Centre: `Menubar`. Right: Undo/Redo
(ButtonGroup), `Jump Ctrl K`, and the one primary button `Export story.json`.

```
File                     Edit                    Scene                         AI                         View
 Import story.json…       Undo            Ctrl Z   Add empty scene               Draft a scene…             ☑ Map fills window
 Export story.json        Redo      Shift Ctrl Z   Insert structure       ▸      Improve this scene…        Full window preview
 Copy credits             ─────────               ─────────                    Generate backdrop…         ─────────
 ─────────                Jump to scene…  Ctrl K   Play from this scene          Generate sprite…           Restart preview
 Back to projects                                  Set as start scene           ─────────
                                                   ─────────                    AI settings…
                                                   Delete scene…  Del (destr.)  Label: "Fake AI on: no key" (when ?ai=fake)
```

- "Insert structure ▸" is a `MenubarSub` fed by the same `SNIPPETS` array as `SnippetMenu`. Reuse the array and the `ICONS` map. Do not copy them.
- Show only shortcuts the editor really handles (`Editor.tsx:290-311`): Ctrl K, Ctrl Z, Shift Ctrl Z / Ctrl Y, Delete. Use `MenubarShortcut`. Do not add new key bindings on freeze day.
- The `File ▾` DropdownMenu and the duplicate Export item go away (V11, V12).
- Owner ruling (PR #29 fix round, audit finding 5): "Export story.json" stays in both places, in the File menu (so the menu is complete) and as the one primary header button.
- The AI button keeps its `aria-label` text, "AI settings (fake AI on)", on the "AI settings…" item, so the audits' wording still holds.

Scene panel, after M4. One row: `▶ Play from this scene` (outline), `Insert ▾` (existing SnippetMenu), and a
`⋯` DropdownMenu labelled "More scene actions". The `⋯` menu holds: Set as start, Improve with AI…,
separator, and Delete scene… (`variant="destructive"`). The "Start scene" pill becomes a plain `Badge`
(6 px radius) beside the scene id.

Studio home, after M5:
- The "Draft with AI" card's two buttons become a ButtonGroup: `Draft with AI` plus a `▾` DropdownMenu with "AI settings…" and "Use fake AI (no key)". The second shows only as a label when fake is already on.
- A "New story ▾" DropdownMenu in the page header: From template ▸ (Sub: the 6 starters), From an example ▸ (The Hollow, Exam Dungeon), Quiz builder…, separator, Import story.json….
- Project cards keep their existing `⋯` menu. Add `DropdownMenuShortcut`-free labels with ellipses ("Rename…") and make Delete `variant="destructive"`.

## 5. The plan, ordered by judge impact per hour

"Must" is about 7 h for one worker. "Cut if late" is ordered too, so stop wherever the clock says.

| Row | Set | Change | Exact files | shadcn part | Est. | How to check |
|-----|-----|--------|-------------|-------------|------|--------------|
| M1 | must | One OKLCH token set (section 3.1). Delete the dead neutral set and the hex `.dark` block. Add `--success` and `--warning` through `@theme inline`. Set `--radius: 0.375rem`. Swap the 21 hard-coded `amber-*`, `emerald-*` and `red-*` classes for `text-warning`, `text-success`, `bg-success/10` and `text-destructive`. | `apps/studio/src/index.css`; class swaps only in `Editor.tsx`, `SceneEditor.tsx`, `SceneList.tsx`, `StoryGraph.tsx`, `ValidatorPanel.tsx`, `kit.tsx`, `ai/AiSettingsDialog.tsx`, `ai/DraftDialog.tsx`, `ai/GenerateDialog.tsx`, `ai/ImproveDialog.tsx` | none | 1.0 h | `grep -rn 'amber-\|emerald-\|red-[0-9]\|#[0-9a-f]\{6\}' apps/studio/src --include=*.tsx` is empty outside `ui/`; screenshot editor 1440 |
| M2 | must | Fonts (section 3.2). Remove Inter. Map `--font-sans` and `--font-heading`. h1 and `DialogTitle` use `font-heading`. Remove `text-[10px]` and `text-[11px]`. | `apps/studio/package.json`, `pnpm-lock.yaml`, `apps/studio/src/index.css`, `Home.tsx`, `ui/dialog.tsx` (token class only) | none | 0.5 h | DevTools Network: 2 woff2 files from self, no CSP error; the stats script shows at most 5 sizes |
| M3 | must | Editor header becomes a Menubar (section 4.1). Remove the `File ▾` menu and the duplicate Export. Keep Undo/Redo, Jump and the primary Export. | `apps/studio/src/components/Editor.tsx`, new `ui/menubar.tsx` | `menubar` | 1.5 h | Keyboard: Tab to the menubar, arrows move between menus, Esc closes; each item does what the old button did; `?ai=fake` shows the fake label |
| M4 | must | Scene actions: one row plus a `⋯` DropdownMenu with destructive Delete. Start pill becomes a Badge. **Delete key:** `Editor.tsx:309` clicks `#delete-scene-button`, and a closed menu item is not in the DOM. Change it to call the same `requestDelete` (lift it, or pass a ref callback), then remove the id. | `SceneEditor.tsx`, `Editor.tsx` | `dropdown-menu` (existing) | 0.75 h | Select a scene, press Delete: the confirm dialog opens. The `⋯` menu Delete opens the same dialog. The row does not wrap at 1024 px. |
| M5 | must | Studio home: drop the sparkle eyebrow and the ALL-CAPS label. h1 in IM Fell. AI split button. A "New story ▾" menu. The template grid becomes 3 columns of equal-height cards holding the 6 starters (2 full rows). The Quiz builder card keeps its element, `data-testid="quiz-builder"`, `ref={quizCard}` (focus return) and aria-label, and becomes one full-width horizontal card below the grid, with a solid border, not dashed. "New story ▾" also opens it. `Sparkles` stays only on AI actions. | `apps/studio/src/components/Home.tsx` | `dropdown-menu`, `button-group` (existing) | 1.0 h | Screenshots home at 1440 and 390; no empty grid cell; all buttons reachable by Tab |
| M6 | must | Landing: tokens, inline `@font-face`, gold instead of violet (V1) in landing, 404 and redirect pages. Hero is the h1 "Grimoire Kit" in IM Fell, one sentence, and two links: "Open the Studio" (primary) and "Play The Hollow". Cards get equal height (`display:grid; grid-template-rows: auto 1fr`). The footer keeps the GitHub link. The hero fades in once and respects reduced motion. | `tools/deploy-pages.mjs` (`landingHtml`, `notFoundHtml`, `redirectHtml`, `buildSite` copies 2 woff2 from `apps/studio/node_modules/@fontsource…/files/` to `fonts/`), `tools/deploy-pages.test.ts` | none | 1.0 h | `pnpm test` (tools). Add asserts: `@font-face` present, `fonts/…woff2` copied, no `#c9a6ff`. Existing asserts stay: no `<link stylesheet>`, no external src. `pnpm preflight` 0 FAIL. |
| M7 | must | Shared game tokens (section 3.4): defaults in `packages/ui/src/theme.css` `:root` and focus ring = accent. Games import IM Fell and set display font and radius. | `packages/ui/src/theme.css` (the `:root` block only), `apps/the-hollow/src/main.tsx`, `apps/the-hollow/package.json`, `apps/exam-dungeon/src/main.tsx`, `apps/exam-dungeon/package.json`, `pnpm-lock.yaml` | none | 0.75 h | `pnpm test` (boundary: no genre words); title screens at 1440 and 390 for both games; Studio preview still themed by story |
| M8 | must | Reduced-motion block and one `:focus-visible` rule in Studio (section 3.3). | `apps/studio/src/index.css` | none | 0.15 h | DevTools "Emulate prefers-reduced-motion": menus open with no animation |
| M9 | must | Verify and capture: `pnpm check` (typecheck, test, validate, build:apps). Before and after screenshots at 1440 and 390 for `/`, `/studio/`, the editor, `/the-hollow/` and `/exam-dungeon/`, plus one reduced-motion shot. Each under 400 kB. Run a contrast check of the 3 pairs in 3.1 and record the results in the PR body. | `docs/screenshots/theme-*.png` | | 0.75 h | the PR body lists each check and its result |
| C1 | cut if late | Context menu on scene rows and map nodes, with the same items as `⋯`. Build the items from one shared array so the two menus cannot drift. | `SceneList.tsx`, `StoryGraph.tsx`, `SceneEditor.tsx` (export the items), new `ui/context-menu.tsx` | `context-menu` | 1.0 h | right-click and Shift F10 open it; Delete asks to confirm |
| C2 | cut if late | Exam Dungeon title overlap (V17): move the title block above the panel art or lower the art opacity behind text. Do this at app level only. | `apps/exam-dungeon/src/dungeon.css` | none | 0.5 h | screenshots 1440 and 390: title and Begin are clear of the art |
| C3 | cut if late | Hover card on map nodes: scene id, first line (60 chars), choice count. It opens on focus too. | `StoryGraph.tsx`, new `ui/hover-card.tsx` | `hover-card` | 0.75 h | hover and keyboard focus both show it; it does not block a click |
| C4 | cut if late | Problems in a Sheet below 1280 px, opened from the "Ready to play" or "N problems" status. | `Editor.tsx`, `ValidatorPanel.tsx`, new `ui/sheet.tsx` | `sheet` | 1.0 h | at 1024 px the preview gets the full height; the sheet traps and returns focus |
| C5 | cut if late | Size meter Popover (bytes used, 4 MB warn, 8 MB stop) instead of `title`. | `Editor.tsx`, new `ui/popover.tsx` | `popover` | 0.25 h | `data-testid="size-state"` and `data-state` are unchanged |
| C6 | cut if late | Spinner and ellipsis labels on AI dialog buttons ("Drafting…", "Generating…"). | `ai/DraftDialog.tsx`, `ai/GenerateDialog.tsx`, `ai/ImproveDialog.tsx`, new `ui/spinner.tsx` | `spinner` | 0.25 h | `?ai=fake` run shows the spinner, then the result |
| C7 | cut if late | Game settings icon tooltip and same radius in the settings panel. | `packages/ui/src/theme.css` (tokens only) | none | 0.25 h | games at 390: panel corners match buttons |

Order inside the day: M1 → M2 → M8 (tokens first, so every later screenshot is final) → M3 → M4 → M5 → M6 → M7 → M9.
Commit after each row so a late cut leaves a working tree.

## 6. File ownership (one implementer, one branch `ui-theme`)

Owns and may edit:
- `apps/studio/src/index.css`, `apps/studio/package.json`
- `apps/studio/src/components/*.tsx` and `components/ai/*.tsx`, for the class swaps and the rows above
- `apps/studio/src/components/ui/`: new files from `shadcn add`, and token-only edits to `dialog.tsx`
- `tools/deploy-pages.mjs`, `tools/deploy-pages.test.ts`
- `packages/ui/src/theme.css`, the `:root` defaults block and C7 only
- `apps/the-hollow/src/main.tsx`, `apps/the-hollow/package.json`, `apps/exam-dungeon/src/main.tsx`, `apps/exam-dungeon/package.json`, `apps/exam-dungeon/src/dungeon.css` (C2)
- `pnpm-lock.yaml`, and new `docs/screenshots/theme-*.png`

Does not touch:
- `packages/engine/**`, any `story.json`, the compiler, `public/assets/**`
- `tools/boundary.test.ts`, `tools/deploy-cloudflare.mjs` (CSP stays as is), `apps/*/index.html` CSP meta tags
- `README.md`, `KIRO.md`, `docs/KIRO-WRITEUP.md`, `.kiro/**`. The docs worker updates screenshots in the README later.
- `apps/studio/src/lib/**`: no behaviour change except the M4 delete hook

## 7. Invariants (break one and the PR is not done)

1. The engine stays zero-dependency and genre-free. No Tailwind and no React in `packages/engine`. `packages/ui` stays plain CSS and gains no dependency. Run `pnpm test` (boundary).
2. CSP is unchanged: `script-src 'self'`, `font-src 'self'`, no CDN and no external font. Fonts come only from `@fontsource*` packages at the versions in 3.2, bundled by Vite or copied by `buildSite`.
3. New dependencies are exactly `@fontsource/im-fell-english@5.3.0` (studio, the-hollow, exam-dungeon) and `@fontsource-variable/atkinson-hyperlegible-next@5.3.0` (studio). `@fontsource-variable/inter` is removed. The `shadcn add` runs may add `@radix-ui/*` only if `radix-ui@1.8.1` does not already cover the part. Check `package.json` after each add.
4. `data-testid` values stay unchanged and on the same meaning: `draft-summary`, `guidance`, `preview-box`, `quiz-builder`, `save-state`, `size-state` (with `data-state`), `story-graph`, `validator-state`.
5. `apps/studio/test/boundary.test.ts` needs the button labels "Reload" and "Back to projects". `jump.test.ts` renders the jump palette, so keep `CommandDialog` and its labels.
6. Every action that leaves a button for a menu keeps its accessible name, and Undo, Redo, Export, Jump and Delete keep a key binding or a visible button. Menu items that open dialogs end with "…".
7. 44 px touch targets in the games. Colours in `packages/ui` and the games only through `--gk-*` variables. No emoji.
8. The editor still works at 1024 px wide (the `MIN_WIDTH` rule).

## 8. Risks to existing tests and behaviour

- **M4 Delete key** (`Editor.tsx:309` uses `getElementById("delete-scene-button")`): this breaks silently if the button moves into a menu. The fix is in the row. Check it by hand in M4.
- **M5 quiz card**: `data-testid="quiz-builder"` sits on the Home card (`Home.tsx:127`), and `quizCard` returns focus to it when the dialog closes. Move the card, but keep the element, the id and the ref.
- **M6 landing test**: `deploy-pages.test.ts` bans `<link … stylesheet>` and `src|href="https?://` other than GitHub. Inline `@font-face` with `url(fonts/…)` passes both. The `<title>` and "Kiroween 2026, Skeleton Crew: one engine, three apps" strings are asserted, so keep them word for word.
- **`buildSite` font copy**: if `apps/studio/node_modules/@fontsource…` is missing (no install), the deploy fails. Throw a clear error naming `pnpm install`, and do not skip the copy silently.
- **Preflight** checks the live URLs, so it changes only after deploy. Run `pnpm preflight` offline in M9 and online after the owner deploys.
- **`shadcn add`** may try to edit `index.css` (it adds CSS variables for some parts). Read the diff and keep the M1 tokens.
- **OKLCH in `color-mix(in srgb, …)`**: supported in current Chrome, Safari and Firefox. If the Hollow's derived panel colours shift visibly, keep Hollow's own inline hex in `main.tsx`. Its colours are app-owned anyway.
- **Screenshots in `docs/screenshots/studio-*`** used by the README and landing (`studio-home.png`) will look old. Retake `studio-home.png` in M9 because the landing card uses it.

## 9. Not checked

- WCAG contrast of the new OKLCH pairs: the values are planned, not measured. M9 measures them.
- How IM Fell English renders at small sizes and how wide its glyphs run. It is planned for display sizes only, at 24 px and up.
- Whether `pnpm dlx shadcn@4.23.1 add menubar` under `radix-vega` writes files that use `radix-ui@1.8.1` imports like the existing parts. The plan assumes it does.
- How far the Hollow's and the Dungeon's derived `color-mix` panel colours shift with the new `:root` defaults. Both games set their own `--gk-bg`, `--gk-accent` and `--gk-text` inline, so the shift should be small.
- Live pages were checked at 1440 x 900 and 390 x 844 only. In the editor capture the viewport came out at 1237 x 737 (device scale quirk). Not checked: 1024 px, touch input, Firefox, Safari.
- Screenshots from this audit live in scratch (`$KIROCREW_SCRATCH/shots/*.png`) and are not committed.
