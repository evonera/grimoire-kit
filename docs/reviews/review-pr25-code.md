# Review: PR #25 (studio-templates), head 4dfc2a9

**VERDICT: APPROVE with small fixes.** 0 blockers, 0 high, 2 medium, 3 low. Studio tests 142/142 on the exact head. `apps/studio` only, no `packages/*` change, no dependency or lockfile change.

## Findings (by leverage)

1. **MEDIUM. The CSV parser claims RFC 4180 but cannot read a newline inside quotes.** `apps/studio/src/lib/quiz.ts:~170` (`parseQuizCsv` does `text.split(/\r?\n/)` before `splitCsvLine`). Evidence: `"Line1\nLine2",a,b,c,d,A,why` gives `Line 1: a quote is not closed.` Excel and Sheets export multi-line cells this way. Fix: use a one-pass state machine over the whole text, or say "one row per line" in the UI and the PR. Also the PR body says RFC 4180.
2. **MEDIUM. Brace escaping can push text over the Studio limits, and nothing checks it.** `quiz.ts:42` (`lit`), `quizProblems` (checks length before escaping). Evidence: a 400-char prompt of `{` compiles to 800 chars. `limitProblems` then reports 4 errors (line over 600, choice over 120), while `quizProblems` returns `[]` and the dialog creates the project (`QuizBuilderDialog.tsx:60`). Validator is clean, so the problem shows later on export. Fix: measure `lit(x).length` in `quizProblems`. The property test does not catch it because its strings are at most 80 characters.
3. **LOW. Pass-mark boundary is untested.** Mutation M6 (`>=` to `>` on the pass rank, `quiz.ts:~148`) leaves all 47 tests green. A player with exactly the pass mark would miss "Passed". Fix: one test that plays a run with score == passMark and expects ending "Passed".
4. **LOW. CSV duplicate answers are caught only at build time, and bad CSV can print thousands of errors.** `parseQuizCsv` has no duplicate-answer check, so the user sees the error after load, in the form. 3000 bad rows gave 3000 error strings; the 200 KB cap (`QuizBuilderDialog.tsx:122`) applies to upload only, not to pasted text. Fix: cap shown errors at about 20 with "and N more", and cap pasted length.
5. **LOW. Rank screen offers "Finish" next to the real rank** (`quiz.ts:~143`). A player who passed can choose "Finish" and get the neutral ending. Intended or not, it makes the pass mark optional. Fix: put `if` on Finish (score < passMark), or leave it and say so.

## Mutation results (restored from copy; tree clean)

| # | Mutation | Result |
|---|---|---|
| M1 | remove `lives > 0` guard on "Try again" | caught (1 test) |
| M2 | `lit` does nothing | caught (2 tests, including the property test) |
| M3 | retry copy scores a point | caught |
| M4 | gated snippet loses its fallback choice | caught (5 tests) |
| M5 | fork snippet drops the host's old exit | caught (4 tests) |
| M6 | pass rank `>=` to `>` | **survived** (finding 3) |

## Checked and fine

- **Compiler port:** no import across apps (`grep` shows only a comment). Semantics match compile.mjs, plus first-try scoring and a safe 0-lives path. `lives` below 1 is refused by `quizProblems`, so "0 lives" cannot be built. Run with 1 and 30 questions, duplicate prompts (ids are by index), empty explanation (refused), braces in title: all validate with 0 diagnostics.
- **CSV:** BOM, CRLF, quoted commas, `""`, wrong column count, answer E/AB/5, formula-looking cells (`=1+1`, `@a`, `-b`) all behave; formula cells are kept as plain text and never executed.
- **Property test:** generator covers 1 to 30 questions, lives 1 to 9, pass 0 to n, unique answers, random strings. It misses long and brace-heavy text (finding 2).
- **Snippets:** I ran every snippet on every scene of all 9 templates, twice in a row (1595 inserts). 0 errors, 0 duplicate ids, no new warnings, no limit problems. Old exit moves to the last scene; ids are unique under collision (`uniqueId`); scene limit checked. Undo is one step (`Editor.tsx:225-228`, a single `update`).
- **Templates:** all 5 starters have 0 errors and 0 warnings, pass `limitProblems`, survive import/export, and random players end. `[` brackets and `{` are handled (braces only inside `{var}` that exist).
- **Cast presets and Home:** ids are unique via `uniqueId`; no sprite; W002 is expected until used.
- **Scope:** no `packages/*`, no dependency change.

Not checked: browser rendering, a11y, mobile (no browser run, per the brief). I did not re-verify the PR's screenshots.
