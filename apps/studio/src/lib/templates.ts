import type { Story } from "@grimoire/engine";
import { blankStory } from "./ops.ts";
import { DEPLOYED } from "./urls.ts";

export interface TemplateInfo {
  id: "blank" | "hollow" | "dungeon";
  name: string;
  blurb: string;
}

export const TEMPLATES: TemplateInfo[] = [
  { id: "blank", name: "Blank", blurb: "Four scenes, one choice, two endings. The same starter as create-app." },
  { id: "hollow", name: "The Hollow", blurb: "A five-minute horror story with seven endings and painted backdrops." },
  { id: "dungeon", name: "Exam Dungeon", blurb: "A quiz crawl where each room is one question." },
];

/** Point relative asset paths at the deployed app so previews show its art and sound. */
export function absolutizeAssets(story: Story, base: string): Story {
  const fix = (p: string): string => (/^[a-z][a-z0-9+.-]*:/i.test(p) ? p : base + p.replace(/^\/+/, ""));
  const map = (m?: Record<string, string>): Record<string, string> | undefined =>
    m ? Object.fromEntries(Object.entries(m).map(([k, v]) => [k, fix(v)])) : undefined;
  const assets: NonNullable<Story["assets"]> = {};
  const images = map(story.assets?.images);
  const music = map(story.assets?.music);
  const sfx = map(story.assets?.sfx);
  if (images) assets.images = images;
  if (music) assets.music = music;
  if (sfx) assets.sfx = sfx;
  const out: Story = { ...story, assets };
  if (story.speakers) {
    out.speakers = Object.fromEntries(
      Object.entries(story.speakers).map(([k, v]) => [k, v.sprite ? { ...v, sprite: fix(v.sprite) } : v]),
    );
  }
  if (!story.assets) delete out.assets;
  return out;
}

/** Load a template as a fresh Story. The big two load on demand so the editor opens fast. */
export async function loadTemplate(id: TemplateInfo["id"]): Promise<Story> {
  if (id === "blank") return blankStory();
  if (id === "hollow") {
    const mod = await import("../../../the-hollow/story.json");
    return absolutizeAssets(structuredClone(mod.default) as unknown as Story, DEPLOYED.hollow);
  }
  const mod = await import("../../../exam-dungeon/story.json");
  return absolutizeAssets(structuredClone(mod.default) as unknown as Story, DEPLOYED.dungeon);
}
