# Review and audit reports

Every report here was written by a separate agent session that wrote none of the code it checks, with report-only permission. The files are unchanged from what the reviewer wrote, so some fixed problems still read as open. The "what changed after" column names the commits or PRs that answered them.

Two kinds of gate ran on each Studio PR before merge, then one fix round (PR #23 needed three):

- **Code review.** Follows Addy Osmani's code-review-and-quality (tests first, five axes, mutation experiments, dependency discipline) plus the filter from Anthropic's code-review plugin (keep only high-signal findings, each re-checked in the code).
- **UX and security audit.** A real browser (Chromium through ego-browser, or Playwright on a local Cloudflare Pages server), hostile files and a candidate CSP. The owner set this worker to Opus 5.5.

The model of the other sessions is not written in their reports, so it is not stated here.

| Report | PR | Kind | Model | Verdict | Counts | What changed after |
|---|---|---|---|---|---|---|
| [review-1.md](review-1.md) | whole repo, before PR #6 | Independent review against the rules | not recorded | blockers found | 4 blocker, 6 high, 7 medium, 6 low | PR #6 (plain CSS, ending screen), #10 to #13 (HUD, looks, deploy) |
| [review-2.md](review-2.md) | whole repo, main at 985190d | Judge-style review on the live apps | not recorded | no disqualifying blocker | 0 blocker, 3 high, 6 medium, 5 low | PR #15 (UI polish), #16 to #18 (art, audio), #19 (docs) |
| [review-studio-plan.md](review-studio-plan.md) | Studio plan, before PR #21 | Spec-first review of the plan | not recorded | "not realistic in 3 days" as written | cut list, ranked | Studio shipped as a browser editor with no backend; AI came later as bring-your-own-key (PR #23) instead of a hosted service |
| [review-pr21-code.md](review-pr21-code.md) | #21 Studio core, head 247c8fd | Code review (Osmani + Anthropic filter) | not recorded | Approve | 0 critical, 2 required, 4 consider, 1 nit, 3 FYI | `f57cf75`: upload race fixed, lockfile, dead code removed, undo no longer hijacks text fields |
| [audit-pr21-ux-security.md](audit-pr21-ux-security.md) | #21, head 247c8fd | UX and security audit, real browser | Opus 5.5 | Merge after fixes | top 10 fixes | `f57cf75` (Jump crash, error boundary, bigger preview, toggle state, flush on tab close) and `4c3d6d5` (sandboxed preview, CSP meta tags, responsive home, readable map, focus return) |
| [review-pr23-code.md](review-pr23-code.md) | #23 BYOK AI, head c64162a | Code review | not recorded | Approve with changes | 2 required, 3 medium, 3 low | `6c316d2`, `a0ffbf4`, `805aa66` (three fix rounds: caps in the worker, Gemini request shape, improve checks the whole story, author set by the Studio) |
| [audit-pr23-ux-security.md](audit-pr23-ux-security.md) | #23, head c64162a | UX and security audit, real browser | Opus 5.5 | Merge after fixes 1 to 3 | top 10 fixes | Same commits. The remembered key was removed (memory only). Caps moved into the worker. |
| [review-pr25-code.md](review-pr25-code.md) | #25 templates, head 4dfc2a9 | Code review | not recorded | Approve with small fixes | 0 blocker, 0 high, 2 medium, 3 low | `aa58cd2` (one-pass CSV reader, escaped-length limits) and later fixes |
| [audit-pr25-ux.md](audit-pr25-ux.md) | #25, head 4dfc2a9 | UX and security audit, real browser | Opus 5.5 | Ship after 3 small fixes | top 8 fixes | `6ff5084`, `ab3c80a`, `e2c5a6d` (clipped choice menus, `[guidance]` check on export, empty quiz builder, padlock rule, snippet order, focus return, 1024 px editing) |
| [final-judge-audit.md](final-judge-audit.md) | whole repo, main at 9312f35 | Judge-style audit of the live site, real browser | Opus 5.5 | about 31/50, video missing | 7 broken items, top 10 moves | PR `judge-audit-fixes` (fake AI, Escape, header, torch gate, landing, headers, README, write-up, quiz backdrop) |
| [review-pr27-code.md](review-pr27-code.md) | #27 judge-audit fixes, head 5bdf801 | Code review | not recorded | Approve with one small change | 1 major, 4 minor, 3 nit | Fix round on PR #27 (stale write-up line, line counts, diagram, KIRO.md entry, cap stated in the Draft dialog) |
| [audit-pr27-ux-security.md](audit-pr27-ux-security.md) | #27, head 5bdf801 | UX and security audit, real browser | Opus 5.5 | Changes needed (small) | 2 major, 7 minor, 2 nit | Fix round on PR #27 (fake story body follows the idea, fake requests free, title backdrop above the art, focus returns, toolbar wraps at 320 px) |
| [review-pr29-code.md](review-pr29-code.md) | #29 UI theme "Ink and candle", head a965426 | Code review | not recorded | Approve with small changes | 0 blocker, 2 major, 5 minor, 3 nit | Fix round on PR #29 (always-mounted guidance summary, menubar focus return, scene menu from one action list, Delete-in-menu test, `span` in button) |
| [audit-pr29-ux.md](audit-pr29-ux.md) | #29, head a965426 | UX, design and accessibility audit, real browser | Opus 5.5 | Merge after the 3 majors | 3 major, 6 minor, 3 nit | Fix round on PR #29 (no faux bold, no card stripes or doubled genre, IM Fell in both games, red delete confirm, scene panel alignment, landing card, Dungeon title clear of the panel) |

Findings that mattered most:

- Jump crashed the whole editor to a blank page (audit of PR #21).
- An upload that finished late overwrote edits made while it ran (code review and audit of PR #21).
- A remembered AI key could be read by any page on the same origin (audit of PR #23). The key is now memory-only.
- Spend caps could be bypassed from page script (audit of PR #23). They now live in the worker.
- A CSV cell with a line break inside quotes broke the quiz import (code review of PR #25).
- A four-choice menu was clipped at the top of the preview (audit of PR #25). A player fix in `packages/ui` and a taller preview answered it.
- The first review found the UI used Tailwind class names with no Tailwind installed (973 bytes of CSS).
- The audit of PR #23 found that `localStorage` is shared by every page on `evonera.github.io`, so a stored key was readable by The Hollow and any other project page. That, and GitHub Pages not sending response headers, led to the move to Cloudflare Pages (PR #24) with its own origin and real headers.
