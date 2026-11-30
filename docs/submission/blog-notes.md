# Blog notes (Bonus Blog Prize)

This is a fact sheet, an outline and a rough draft. It is **not** a finished post. The blog prize is judged on originality, so the voice, the opinions and the final text must be yours.

## Hard requirements (from the brief; re-read the rules page before you publish, I could not fetch it)

- A public blog post about Kiro and the build.
- Published during the submission period (October 30 to December 4, 2026) on a third-party platform (for example dev.to, Medium, Hashnode), not only in the repo.
- It must say that it was written as part of the Kiroween 2026 hackathon. Put that sentence near the top.
- The post URL goes in the Devpost form.

## Fact sheet

Every item is from the repo or `git log`. Times are as printed by `git log` (IST on the owner's machine). The conductor and worker setup is from `KIRO.md`.

**How the work was split.** One Crew conductor session and one worker session per item. 25 pull requests merged on `evonera/grimoire-kit` (the docs pass is the 26th). The conductor reviewed each worker's report and decided on the next item. CI was waived, so each merge was gated on `pnpm check` run on the owner's machine.

**How long things took (git log).**

| What | Time |
|---|---|
| First commit (scaffold, schema, licence) | 2026-11-29 03:37 |
| Engine PR #1 merged | 2026-11-29 04:44 |
| UI shell PR #2 merged | 2026-11-30 10:24 |
| Exam Dungeon PR #3 | 10:34 |
| History fix PR #4 | 10:49 |
| The Hollow full story PR #5 | 10:55 |
| UI fixes PR #6 | 11:18 |
| Tooling PR #7 | 11:24 |
| Validator hardening PR #8 | 11:28 |
| Kiro depth PR #9 | 11:38 |
| Dungeon look PR #10 | 11:51 |
| Title screen PR #11 | 11:57 |
| Hollow look PR #12 | 12:10 |
| GitHub Pages PR #13 | 12:32 |
| Submission kit PR #14 | 12:44 |
| UI polish PR #15 | 13:09 |
| SVG scene art PR #16 | 13:34 |
| Art touch-ups PR #17 | 13:50 |
| Synthesised audio PR #18 | 15:59 |
| Docs pass PR #19 | 16:10 |
| Player UX overhaul PR #20 | 17:43 |
| Studio core PR #21 | 19:16 |
| Studio on the site PR #22 | 19:24 |
| Bring-your-own-key AI PR #23 | 23:25 |
| Cloudflare Pages PR #24 | 23:44 |
| Templates, snippets, quiz builder PR #25 | 2026-12-01 01:34 |

Between PR #1 and PR #2 there is a gap of about 30 hours. It was not 30 hours of work. The first model hit a monthly usage limit while writing the UI shell, and the UI was finished on another model. Say that plainly if you use the numbers. From the UI merge at 10:24 to the live deploy at 12:32 on 2026-11-30, 11 PRs merged in 2 hours 8 minutes.

**Things that went wrong or were surprising.**

1. **The 4 GB heap.** A retry loop in Exam Dungeon (`a -> a`) ran out of a 4 GB heap after about 50 steps. Each history entry held a copy of all earlier history. Before the fix, 22 steps produced a 2.3 MB save and size doubled roughly every 1.4 steps. After: history entries are flat, capped at 200, and 5,000 steps give a 12 KB save in 10 ms. A test caught it only after the Dungeon worker's long playthrough failed. Source: `KIRO.md` ("engine history bug"), `packages/engine/test/history.test.ts`, PR #4.
2. **Tailwind was never installed.** The UI shell was written with Tailwind classes. No Tailwind dependency or config existed. The built CSS file was 973 bytes. Nobody noticed until an independent reviewer session read the apps. The author's own review had missed it. The fix (PR #6) was plain CSS, which also kept "no dependencies" honest. A headless Chromium run in the same PR found a second bug: the player stalled if you only pressed next.
3. **A property test found an array hole.** Property 8 feeds random and damaged JSON to the validator. It deleted one element from a `choices` array, which left a hole, and `validate()` threw. It also found a deleted `meta` that threw. Source: PR #8.
4. **The first property test failed at once.** Rollback exactness failed on its second test run after seeding. A snapshot clone function had been written before the `ended` field existed, so restored state lost it. The shrunk counterexample was a 2-node story. Source: `KIRO.md` (engine-core entry), PR #1.
5. **`{a}` in a quiz question.** A generated question that contained `{a}` failed rule E004, because the engine reads braces as variable names. The fix is an invisible U+2060 after every `{`. Real quiz text about JavaScript would hit this.
6. **The licence finding that changed the build.** The asset spec compared image models before any code. FLUX.1 schnell is Apache-2.0 per fal's model page. FLUX.2 dev weights are under a non-commercial licence, and its output terms could not be confirmed from the vendor's own text. The ElevenLabs free tier needs attribution and is non-commercial. In the end no service was used: the 13 backdrops are SVG written as code by an AI model (PRs #16 and #17), and the 7 sounds are synthesised by `tools/gen-audio.mjs` (PR #18), with a test that two renders give an identical SHA-256. Source: `.kiro/specs/asset-pipeline/design.md`, `apps/the-hollow/public/assets/README.md`.
7. **The boundary test found a hit in its first run.** A comment in the UI source said "torch bar", which is a genre word in a package that should know no genre. Source: `KIRO.md` (Kiro depth entry).
8. **Docs had moved on.** When the Kiro worker read the current Kiro docs, hooks had changed to `.kiro/hooks/*.json` with `"version": "v1"`, and powers to `plugin.json` plus `mcp.json`. The scaffold used the older formats. The old hook file was kept next to the new one because the installed version was not confirmed.
9. **Pushback on the plan itself.** Plan v1 used inkjs, xyflow and howler. After cloning and reading Tuesday JS, inkjs and Vangard, the plan v2 (`docs/PLAN-v2.md`) dropped them and wrote a small own format. The reason in `KIRO.md`: Tuesday JS's engine is one 66 KB file, so a typed JSON interpreter is about a day of work, and inkjs is about 25,000 lines for features this project does not need.
10. **A second reviewer.** The second reviewer played the live apps and found no blockers but 3 high items: no art or sound (98 failed requests in one run), a script too dense for the time, and Kiro depth that was mostly claims. Source: `KIRO.md` (Independent review 2 entry).
11. **Reviewers with a browser found what readers could not.** On the Studio PRs, a code-review worker and a UX and security audit worker (Opus 5.5, real browser) ran before each merge. Jump crashed the editor to a blank page three times out of three. An upload that finished late overwrote edits made in the meantime. Source: `docs/reviews/audit-pr21-ux-security.md`.
12. **An AI key readable by other projects.** `localStorage` is shared across every page of one origin, and on GitHub Pages that origin is `evonera.github.io`. The audit of the AI PR showed a remembered key could be read by The Hollow or any other project page. Keys became memory-only inside a Web Worker, and the site moved to Cloudflare Pages for its own origin and real headers. Source: `docs/reviews/audit-pr23-ux-security.md`, PR #24.
13. **The spend caps were on the wrong side.** A page script could talk to the worker directly and skip the caps. They moved into the worker. Source: the same audit.
14. **A plan that was cut by a reviewer.** A spec-first reviewer said the three-PR Studio plan (editor, backend, hosted AI) was not realistic in three days. The Studio shipped as an editor with no backend and AI as bring-your-own-key. Source: `docs/reviews/review-studio-plan.md`.
15. **Nobody has made a real AI call.** The AI paths were tested with a fake provider and mocks. No Gemini or fal key was used while building. Say so if you write about the AI features.
16. **Not everything was run.** Nothing was run inside Kiro IDE or CLI. The hooks have never been seen firing. That is a real part of the story; say it.

**Numbers you can quote.** 12 engine source files; 12 error codes (E000 to E011) and 3 warnings; 8 properties in 9 test cases, plus one for the Studio quiz compiler; 368 tests (323 in the root run: 126 engine, 36 UI, 150 Studio, 11 games; 45 in the tools run); The Hollow 27 nodes, 7 endings, 706 words, 9 SVG backdrops and 7 synthesised sounds; Exam Dungeon 46 nodes, 4 endings, 20 questions, 1,189 words, 4 SVG backdrops; 25 merged PRs; 91 commits on `main` before the docs pass (`git log --oneline | wc -l`); 9 review and audit reports in `docs/reviews/`; Studio with 6 starters (4 to 13 scenes) plus The Hollow and Exam Dungeon as templates, 6 snippets, 6 cast presets; AI spend caps 20 images and 10 story requests per session; site on Cloudflare Pages.

## Suggested outline (6 headings)

1. **What I wanted, and what the rules asked for.** Skeleton Crew, two apps, one foundation. Say that this post is written as part of the Kiroween 2026 hackathon.
2. **Running a project from Crew.** Conductor and workers, what a work item looked like, what I checked myself, CI waived.
3. **The bugs that tests and a reviewer found.** Pick two or three from the fact sheet (heap, Tailwind, array hole).
4. **Specs, steering and MCP: what helped and what did not.** Be honest about the UI having no spec and the IDE features you did not run.
5. **Plan v1 against plan v2.** What got cut, and why that made the project finish.
6. **What I would do differently.** Your opinion. Nothing here should come from this file.

## Rough draft: opening and one section

**DRAFT, rewrite in your own voice.** These are placeholders to show shape and facts. Replace the sentences with your own, drop what you do not believe, add what I could not know.

> *Opening.* I wrote this as part of the Kiroween 2026 hackathon. I entered the Skeleton Crew category with Grimoire Kit: a story engine with no runtime dependencies, and two games built on it. The strangest bug was not in my code's logic. It was in a number: the engine's save file doubled in size every step and a test run ate 4 GB of memory.

> *Section: "The bugs that tests and a reviewer found".* The first bug a property test found was small. After restoring a saved state, one field was gone, because a copy function had been written before the field existed. The second was bigger. [Your account of the history bug: what you saw, what you thought first, what turned out to be true.] The third one I only know about because a different session read my UI and asked where Tailwind was. It was not installed. The CSS file was 973 bytes. [Your reaction. How this changed how you review.]

## Checklist before you publish

- [ ] The sentence "written as part of the Kiroween 2026 hackathon" is in the post.
- [ ] Published and public on a third-party platform, dated within October 30 to December 4, 2026.
- [ ] Every number was checked against the repo on the day you publish.
- [ ] It says what you did not do (IDE, CLI, hooks not seen firing) if that is still true.
- [ ] URL pasted into the Devpost form and into `docs/submission/checklist.md`.
