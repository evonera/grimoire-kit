---
inclusion: always
---

# Engine conventions

- Language: TypeScript, strict mode. No `any` in `packages/engine`.
- Zero runtime dependencies in `packages/engine`. Dev dependencies (vitest, fast-check) are fine.
- Pure functions and immutable state. Never mutate a state object; return a new one.
- No `Date.now()`, `Math.random()`, `localStorage` or `fetch` inside the engine. Anything that needs the outside world goes through an adapter.
- Problems in story data produce diagnostics, not exceptions. Throw only for programmer errors.
- Names: node ids and variable ids are `snake_case` and match `^[a-z][a-z0-9_]*$`.
- The engine knows nothing about genres. No horror or quiz terms in `packages/engine`; `fx` names are opaque strings.
- Keep files small and single-purpose (see the layout in the design spec).
- Every public function gets a unit test, and every invariant in the design spec gets a property test.
