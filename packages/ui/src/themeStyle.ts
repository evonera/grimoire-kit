import { themeVars } from "@grimoire/engine";
import type { Story } from "@grimoire/engine";

/**
 * The player's inline custom properties. The story's own theme (meta.theme as an object) goes
 * first and the `theme` prop goes over it, so an app that passes a theme looks exactly as before.
 */
export function playerStyle(story: Story, theme: Record<string, string> | undefined, textScale: number): Record<string, string> {
  return { ...themeVars(story.meta.theme), ...(theme ?? {}), "--gk-text-scale": String(textScale) };
}
