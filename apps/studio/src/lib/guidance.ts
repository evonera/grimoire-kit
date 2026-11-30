import type { Id, Story } from "@grimoire/engine";

/** A `[bracketed]` fill-in span, as the starters and snippets write them. Studio-only: brackets are legal story text. */
const GUIDANCE = /\[[^\]\n]{1,200}\]/;

export const hasGuidance = (text: string | undefined): boolean => !!text && GUIDANCE.test(text);

/** Scenes whose text (lines, choices, ending title, or a speaker name they use) still has guidance. In story order. */
export function guidanceScenes(story: Story): Id[] {
  const sp = story.speakers ?? {};
  return Object.entries(story.nodes)
    .filter(([, n]) => n.lines.some((l) => hasGuidance(l.text) || (l.speaker !== undefined && hasGuidance(sp[l.speaker]?.name))) || (n.choices ?? []).some((c) => hasGuidance(c.text)) || hasGuidance(n.ending?.title))
    .map(([id]) => id);
}

/** True when anything a player can see still has guidance: a scene, a speaker name or the title. */
export const storyHasGuidance = (story: Story): boolean => guidanceScenes(story).length > 0 || Object.values(story.speakers ?? {}).some((s) => hasGuidance(s.name)) || hasGuidance(story.meta.title);
