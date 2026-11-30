/**
 * AI disclosure that travels with an exported game. The story format has no
 * free-form meta fields (`meta` is `additionalProperties: false` in
 * packages/engine/schema/story.schema.json), so the Studio does not invent
 * `meta.credits`. It uses the two text fields the format already has:
 * `meta.author` says a story was drafted with AI, and `meta.description`
 * gets an "AI credits:" paragraph listing generated assets.
 */
import type { Story } from "@grimoire/engine";
import { isAiMeta } from "../addAsset.ts";
import type { AssetMeta } from "../addAsset.ts";
import type { AssetGroup } from "../ops.ts";

export const CREDITS_HEADING = "AI credits:";

/** One line per AI-made asset still in the story. */
export function creditLines(story: Story, assetMeta: Record<string, AssetMeta>): string[] {
  return Object.entries(assetMeta)
    .filter(([mk, m]) => {
      if (!isAiMeta(m)) return false;
      const [group, key] = mk.split(":") as [AssetGroup, string];
      return !!story.assets?.[group]?.[key];
    })
    .map(([mk, m]) => `${mk.split(":")[1]}: ${m.model ?? m.source}${m.createdAt ? `, ${m.createdAt.slice(0, 10)}` : ""}${m.prompt ? `, prompt "${m.prompt.slice(0, 120)}"` : ""}`);
}

/** The story as exported: any old "AI credits:" paragraph replaced by the current one. Unchanged if nothing is AI-made. */
export function withCredits(story: Story, assetMeta: Record<string, AssetMeta>): Story {
  const lines = creditLines(story, assetMeta);
  const base = (story.meta.description ?? "").split(`\n\n${CREDITS_HEADING}`)[0]!.replace(new RegExp(`^${CREDITS_HEADING}[\\s\\S]*$`), "").trimEnd();
  if (lines.length === 0) {
    if (base === (story.meta.description ?? "")) return story;
    const meta = { ...story.meta };
    if (base) meta.description = base;
    else delete meta.description;
    return { ...story, meta };
  }
  const block = `${CREDITS_HEADING}\n${lines.map((l) => `- ${l}`).join("\n")}`;
  return { ...story, meta: { ...story.meta, description: base ? `${base}\n\n${block}` : block } };
}

/** Text for an asset name taken from a prompt: visible words only, no HTML-looking text. */
export function nameFromPrompt(prompt: string): string {
  const words = prompt
    .replace(/<[^>]*>?/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4);
  return (words.join(" ") || "generated").slice(0, 40);
}
