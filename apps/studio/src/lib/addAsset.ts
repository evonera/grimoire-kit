/**
 * The one way an asset enters a story. Uploads call it today; a "Generate"
 * source (bring-your-own-key image models) can call it later with the same
 * data URL plus `meta`. Assets stay plain data URLs inside the story.
 */
import type { Story } from "@grimoire/engine";
import { slugId, uniqueId } from "./ids.ts";
import type { AssetKind } from "./limits.ts";
import type { AssetGroup } from "./ops.ts";

/** Where an asset came from. Kept in the project (not in story.json), keyed `group:key`. */
export interface AssetMeta {
  source: "upload" | "generated";
  prompt?: string;
  model?: string;
}

export const groupOf = (kind: AssetKind): AssetGroup => (kind === "music" ? "music" : kind === "sfx" ? "sfx" : "images");

export const metaKey = (group: AssetGroup, key: string): string => `${group}:${key}`;

export function addAsset(story: Story, kind: AssetKind, name: string, dataUrl: string): { story: Story; key: string; group: AssetGroup } {
  const group = groupOf(kind);
  const base = slugId(name, kind === "sprite" ? "sprite" : "asset");
  // Sprites share the images map with backdrops; the `sprite_` prefix tells them apart.
  const wanted = kind === "sprite" ? (base.startsWith("sprite_") ? base : `sprite_${base}`) : group === "images" && base.startsWith("sprite_") ? `bg_${base}` : base;
  const key = uniqueId(wanted.slice(0, 40), Object.keys(story.assets?.[group] ?? {}));
  const assets = { ...(story.assets ?? {}), [group]: { ...(story.assets?.[group] ?? {}), [key]: dataUrl } };
  return { story: { ...story, assets }, key, group };
}
