import type { Speaker, Story } from "@grimoire/engine";
import { uniqueId } from "./ids.ts";

export interface CastPreset {
  id: string;
  label: string;
  /** What the archetype is for, shown in the menu. */
  hint: string;
  speaker: Speaker;
}

/** Archetypes with a placeholder name and a colour; no sprite (upload or generate one). */
export const CAST_PRESETS: CastPreset[] = [
  { id: "narrator", label: "Narrator", hint: "A voice that tells the story", speaker: { name: "[Narrator]", color: "#b9b6c9" } },
  { id: "detective", label: "Detective", hint: "Asks questions, finds clues", speaker: { name: "[Detective name]", color: "#c9a227" } },
  { id: "rival", label: "Rival", hint: "Wants the same thing as the hero", speaker: { name: "[Rival name]", color: "#e0704a" } },
  { id: "mentor", label: "Mentor", hint: "Teaches and warns", speaker: { name: "[Mentor name]", color: "#7fb38f" } },
  { id: "companion", label: "Companion", hint: "Travels with the hero", speaker: { name: "[Companion name]", color: "#8fb3d9" } },
  { id: "antagonist", label: "Antagonist", hint: "Stands in the hero's way", speaker: { name: "[Antagonist name]", color: "#b0413e" } },
  { id: "ship_ai", label: "Ship AI", hint: "A calm machine voice", speaker: { name: "[Ship AI name]", color: "#7fd1d9" } },
];

/** Add a preset as a new speaker with a free id. */
export function addPreset(story: Story, presetId: string): { story: Story; id: string } | null {
  const p = CAST_PRESETS.find((x) => x.id === presetId);
  if (!p) return null;
  const id = uniqueId(p.id, Object.keys(story.speakers ?? {}));
  return { story: { ...story, speakers: { ...(story.speakers ?? {}), [id]: { ...p.speaker } } }, id };
}
