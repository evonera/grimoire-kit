# Kiro usage log

One short entry per work session. This becomes the hackathon write-up, so only record what actually happened.

## Template

**Date / time (IST):**
**Surface used:** IDE / CLI / Web / Crew
**What I asked for:**
**What worked / what didn't:**
**Credits (rough):**
**Evidence:** link to spec, commit, screenshot or transcript

## Judge-question checklist

- [ ] IDE vs CLI vs Web vs Crew: how did they differ in practice?
- [ ] Custom agents: which one, where, what did it change?
- [ ] Hooks: what workflow, and how did it help?
- [ ] Spec-driven development: how did the spec compare to vibe coding?
- [ ] Steering: which file made the biggest difference?
- [ ] MCP: what did it enable (Context7, validator server)?
- [ ] Property-based testing: one concrete bug it caught
- [ ] Powers: which one, and what changed?

## Sessions


## 2026-11-29 (Sunday)

**Date / time (IST):** 2026-11-29, ~16:00
**Surface used:** Crew (dashboard session)
**What I asked for:** Repo analysis (cloned Tuesday JS, Vangard, inkjs and read the code), build plan v2, review of the .kiro scaffold produced in Kiro IDE, repo init.
**What worked / what didn't:** Read Tuesday JS's engine (single 66 KB file) to confirm a typed JSON-story interpreter is ~a day of work; inkjs (~25k lines) removed from the plan — its weaves/threads/tunnels are unneeded; Vangard's diagnostics table adopted as the validator rule list. Scaffold hand-checked: The Hollow story passes every design rule (reachability, ending-reach, no soft-locks, cycles legal).
**Credits (rough):** normal session use.
**Evidence:** commits in this repo; `docs/PLAN-v2.md`; `.kiro/specs/story-format/`.

**Tool split decision:** Engine, UI, tests, debugging → **Kiro IDE** (spec-first, tight edit-test loop). Crew (this session) → story/node drafting, question-bank authoring, scheduled validate+test runs while IDE work proceeds. Recorded here so the write-up describes what actually happened on each surface.
