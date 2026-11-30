/**
 * loadStoryFromObject: shape-check an already-parsed story document.
 * Pure and browser-safe. File reading and JSON Schema checks live in
 * `node.ts` (`@grimoire/engine/node`).
 */
import type { Story, Diagnostic } from "./types.ts";

export interface LoadResult {
  story: Story | null;
  diagnostics: Diagnostic[];
}

export function loadStoryFromObject(raw: unknown): LoadResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {
      story: null,
      diagnostics: [
        {
          code: "E011",
          severity: "error",
          message: "Story must be a JSON object",
        },
      ],
    };
  }
  return { story: raw as Story, diagnostics: [] };
}
