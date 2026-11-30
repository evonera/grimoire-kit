/**
 * Pure sfx trigger logic. A trigger is `<scene entry>|<sfx key>`; it only
 * changes when the player enters a scene-setting node, so re-renders and
 * later scene-less nodes never replay the sound.
 */
export const sfxTrigger = (sceneEntry: string | null, sfx: string | undefined): string | null =>
  sceneEntry !== null && sfx ? `${sceneEntry}|${sfx}` : null;

/** Play when there is a trigger and it differs from the last one that played. */
export const shouldPlaySfx = (last: string | null, next: string | null): boolean =>
  next !== null && next !== last;
