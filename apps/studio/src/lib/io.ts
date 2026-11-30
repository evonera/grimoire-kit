import { loadStoryFromObject, validate } from "@grimoire/engine";
import type { Diagnostic, Story } from "@grimoire/engine";
import { LIMITS } from "./limits.ts";
import { limitProblems } from "./ops.ts";
import { disallowedAssets } from "./urls.ts";

/** Pretty JSON with a trailing newline. Assets are whatever the story holds (data URLs for uploads). */
export function exportStory(story: Story): string {
  return JSON.stringify(story, null, 2) + "\n";
}

export const storyBytes = (story: Story): number => new TextEncoder().encode(JSON.stringify(story)).length;

export type ImportResult =
  | { ok: true; story: Story; diagnostics: Diagnostic[] }
  | { ok: false; message: string };

/**
 * Parse, shape-check and validate an imported story. Stories with fixable
 * errors (bad jump, missing variable) import and show up in the validator.
 * Refused: bad JSON, malformed shape, disallowed asset URLs, over-limit text.
 */
export function importStory(text: string, origin?: string): ImportResult {
  if (text.length > LIMITS.projectMax) return { ok: false, message: "This file is larger than 8 MB." };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, message: "This file is not valid JSON." };
  }
  const loaded = loadStoryFromObject(raw);
  if (!loaded.story) return { ok: false, message: loaded.diagnostics[0]?.message ?? "Not a story." };
  const diagnostics = validate(loaded.story);
  const broken = diagnostics.find((d) => d.code === "E000");
  if (broken) return { ok: false, message: broken.message };
  const story = loaded.story;
  if (Object.keys(story.nodes).length === 0) return { ok: false, message: "The story has no scenes." };
  const bad = disallowedAssets(story, origin);
  if (bad.length > 0) {
    return { ok: false, message: `Refused: ${bad.length} asset URL(s) are not allowed (${bad.slice(0, 3).join(", ")}). Only PNG/JPEG/WebP and MP3/OGG data URLs, blob: and the Grimoire demo apps are accepted.` };
  }
  const over = limitProblems(story);
  if (over.length > 0) return { ok: false, message: `Over the Studio limits: ${over.slice(0, 3).join("; ")}${over.length > 3 ? ` (+${over.length - 3} more)` : ""}.` };
  return { ok: true, story, diagnostics };
}
