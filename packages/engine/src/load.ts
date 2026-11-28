/**
 * loadStory: parse + JSON-Schema-validate a story document.
 * Returns the typed Story on success, or throws with diagnostics on failure.
 *
 * AJV is a devDependency at the workspace root (never a runtime dep of the
 * engine). The CLI and test helpers use this; the engine itself is passed
 * an already-validated Story object.
 */
import type { Story, Diagnostic } from "./types.ts";

export interface LoadResult {
  story: Story | null;
  diagnostics: Diagnostic[];
}

/**
 * Load a story from a plain-object (already JSON.parsed).
 * Validates against the JSON Schema if AJV is available.
 */
export async function loadStory(
  raw: unknown,
  schemaPath?: string,
): Promise<LoadResult> {
  const diags: Diagnostic[] = [];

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

  // Try JSON Schema validation with AJV (optional at runtime in browser)
  if (schemaPath) {
    try {
      // Dynamic import so this file stays tree-shakeable in browser bundles.
      // AJV is never bundled into production assets; this only runs in Node.
      const { default: Ajv } = await import("ajv" as string);
      const { readFileSync } = await import("node:fs");
      const schema = JSON.parse(readFileSync(schemaPath, "utf-8")) as unknown;
      const ajv = new Ajv({ strict: false, allErrors: true });
      const valid = ajv.validate(schema, raw);
      if (!valid) {
        for (const e of ajv.errors ?? []) {
          diags.push({
            code: "E002",
            severity: "error",
            message: `JSON Schema: ${e.instancePath} ${e.message ?? "invalid"}`,
          });
        }
        return { story: null, diagnostics: diags };
      }
    } catch (err) {
      // AJV not available or file not found — skip schema check
      diags.push({
        code: "W001",
        severity: "warning",
        message: `Schema check skipped: ${(err as Error).message}`,
      });
    }
  }

  return { story: raw as Story, diagnostics: diags };
}
