/**
 * Node-only entry (`@grimoire/engine/node`). Reads files and runs the JSON
 * Schema check. Never import this from browser code.
 * ajv is an optional peer dependency (see package.json), not a runtime
 * dependency. If a consumer has not installed it, the import below fails and
 * loadStory returns a warning diagnostic instead of crashing.
 */
import { readFileSync } from "node:fs";
import type { Diagnostic } from "./types.ts";
import { loadStoryFromObject } from "./load.ts";
import type { LoadResult } from "./load.ts";

/** Parse a story file and, when `schemaPath` is given, check it against the schema. */
export async function loadStory(
  raw: unknown,
  schemaPath?: string,
): Promise<LoadResult> {
  const loaded = loadStoryFromObject(raw);
  if (!loaded.story || !schemaPath) return loaded;

  const diags: Diagnostic[] = [];
  try {
    const { default: Ajv } = await import("ajv/dist/2020.js");
    const schema = JSON.parse(readFileSync(schemaPath, "utf-8")) as object;
    const ajv = new Ajv({ strict: false, allErrors: true });
    if (!ajv.validate(schema, raw)) {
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
    diags.push({
      code: "W001",
      severity: "warning",
      message: `Schema check skipped (is the optional peer "ajv" installed?): ${(err as Error).message}`,
    });
  }
  return { story: loaded.story, diagnostics: diags };
}

/** Read and JSON.parse a story file, then load it. */
export async function loadStoryFile(
  storyPath: string,
  schemaPath?: string,
): Promise<LoadResult> {
  return loadStory(JSON.parse(readFileSync(storyPath, "utf-8")) as unknown, schemaPath);
}
