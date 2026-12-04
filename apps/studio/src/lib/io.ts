import { loadStoryFromObject, validate } from "@grimoire/engine";
import type { Diagnostic, Story } from "@grimoire/engine";
import { LIMITS } from "./limits.ts";
import { dropEmptyVar, limitProblems } from "./ops.ts";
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
/** The refusal for a file that is too big, or null. Check `file.size` before `file.text()` so a huge file is never read into memory. */
export function oversizeMessage(size: number): string | null {
  return size > LIMITS.projectMax ? `This file is ${(size / 1024 / 1024).toFixed(1)} MB. The Studio opens stories up to 8 MB.` : null;
}

export function importStory(text: string, origin?: string): ImportResult {
  const big = oversizeMessage(text.length);
  if (big) return { ok: false, message: big };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, message: "This file is not valid JSON. Is it a story.json exported from the Studio?" };
  }
  const loaded = loadStoryFromObject(raw);
  if (!loaded.story) return { ok: false, message: "This file is not a story. A story.json is one JSON object with meta, variables and nodes." };
  const diagnostics = validate(loaded.story);
  const broken = diagnostics.find((d) => d.code === "E000");
  if (broken) return { ok: false, message: `This file does not look like a Grimoire story (${broken.message.replace(/^story is structurally malformed: /, "")}).` };
  const badTheme = diagnostics.find((d) => d.code === "E012");
  if (badTheme) return { ok: false, message: `The story's theme was refused: ${badTheme.message}.` };
  const story = dropEmptyVar(loaded.story);
  if (Object.keys(story.nodes).length === 0) return { ok: false, message: "The story has no scenes." };
  const colours = badColours(story);
  if (colours.length > 0) return { ok: false, message: `Speaker colour must look like #c9a227. Fix: ${colours.slice(0, 3).join(", ")}.` };
  const bad = disallowedAssets(story, origin);
  if (bad.length > 0) {
    return { ok: false, message: `Refused: ${bad.length} asset URL(s) are not allowed (${bad.slice(0, 3).join(", ")}). Only PNG/JPEG/WebP and MP3/OGG data URLs, blob: and the Grimoire demo apps are accepted.` };
  }
  const over = limitProblems(story);
  if (over.length > 0) return { ok: false, message: `Over the Studio limits: ${over.slice(0, 3).join("; ")}${over.length > 3 ? ` (+${over.length - 3} more)` : ""}.` };
  return { ok: true, story, diagnostics: story === loaded.story ? diagnostics : validate(story) };
}

const COLOUR_RE = /^#[0-9a-fA-F]{6}$/;

/** Speakers whose colour is not #rrggbb. The format allows only that; anything else could be a style injection. */
export function badColours(story: Story): string[] {
  return Object.entries(story.speakers ?? {})
    .filter(([, sp]) => sp.color !== undefined && !COLOUR_RE.test(sp.color))
    .map(([id]) => id);
}

/** Check a story read back from IndexedDB with the same rules as an import. */
export function checkStored(story: unknown, origin?: string): { ok: true } | { ok: false; message: string } {
  let text: string;
  try {
    text = JSON.stringify(story) ?? "";
  } catch {
    return { ok: false, message: "The saved data cannot be read." };
  }
  const r = importStory(text, origin);
  return r.ok ? { ok: true } : { ok: false, message: r.message };
}
