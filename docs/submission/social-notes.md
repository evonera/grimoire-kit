# Social Blitz notes

This is not a finished post. Judges score original thoughts against AI writing, so the post must be yours. Use this file to pick what is true and specific.

## The rule (from the brief; re-read the rules page, I could not fetch it)

- The post must **start with** `#KiroweenHackathon26`. The hashtag is the first thing in the post.
- Share your favourite thing about Kiro and how it changed the way you build.
- Judged on original thoughts versus AI writing.
- Post on a public social platform and put the link in the Devpost form (check the form for the exact field).

## What the judges score

Original thought. A specific moment with a real detail scores higher than a list of features. Anything that sounds like a product page, or like this file, scores lower. Write it yourself, in your own words, in your own voice, then read it aloud once.

## Five observations from this project, with evidence

Pick one or two you actually agree with. Drop the rest. Change the wording.

1. **A reviewer that did not write the code found what the author could not.** The UI was written with Tailwind classes and Tailwind was never installed. Built CSS: 973 bytes. A separate review session found it. Evidence: `KIRO.md` ("UI fixes (PR #6)" and "Independent review"), PR #6.
2. **A property test found a bug with a two-node story.** `rollback` restored state without the `ended` field. Fast-check shrank the failure to a two-node story. Evidence: `KIRO.md` engine-core entry, `packages/engine/test/pbt.test.ts`.
3. **A rule in a steering file only became real once it was a test.** `skeleton-boundary.md` says the engine knows no genre. `tools/boundary.test.ts` made it fail the build, and on its first run it found "torch bar" in a comment. Evidence: `.kiro/steering/skeleton-boundary.md`, `tools/boundary.test.ts`.
4. **Reading the current docs first changed the output.** The scaffold used old formats for hooks and powers. Reading the live Kiro docs showed new ones, so files were replaced. Evidence: `KIRO.md` "Kiro depth" entry, `.kiro/hooks/validate-story.json`.
5. **Writing a spec for the asset pipeline before code changed two decisions.** The price and licence check showed FLUX.2 dev and the ElevenLabs free tier are non-commercial. In the end the art became SVG written as code and the sound became a deterministic synthesiser, so no service was used. Evidence: `.kiro/specs/asset-pipeline/design.md`, `tools/gen-audio.mjs`.

6. **An auditor with a real browser found a crash a reader could not.** On the Studio PR the audit worker clicked Jump three times and the editor went blank three times. The code review had approved. Evidence: `docs/reviews/review-pr21-code.md` against `docs/reviews/audit-pr21-ux-security.md`.
7. **`localStorage` is per origin, not per page.** A remembered AI key on a GitHub Pages project site was readable by every other project page of the same account. That is why the key is memory-only now and why the site moved to Cloudflare. Evidence: `docs/reviews/audit-pr23-ux-security.md`.

Others, if none of those fit: a retry loop used 4 GB of memory because history doubled every 1.4 steps (PR #4); CI was waived and a local `pnpm check` took its place (`package.json`).

## Two rough starting sentences (rough, do not post as is)

- `#KiroweenHackathon26` The thing I did not expect: the most useful agent on my project was the one that never wrote any code, it only read mine.
- `#KiroweenHackathon26` I put "the engine knows no genre" in a steering file, and nothing happened until I turned that sentence into a failing test.

## Before you post

- [ ] First characters of the post are `#KiroweenHackathon26`.
- [ ] You can defend every claim (open the file named above and look).
- [ ] The text is in your voice. No sentence from this file is copied.
- [ ] Link to the live apps or repo, if the platform allows: https://github.com/evonera/grimoire-kit
- [ ] URL pasted into the Devpost form and `docs/submission/checklist.md`.
