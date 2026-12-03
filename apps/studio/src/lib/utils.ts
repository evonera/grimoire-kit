export { cn } from "cn"
import type { Story } from "@grimoire/engine";

/** The shortcut key name people see: ⌘ on Apple devices, Ctrl elsewhere. The handlers accept both. */
export const MOD: string = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl"

/** One size format for the whole Studio: KB under 1 MB, MB with two decimals above. */
export const fmtBytes = (n: number): string => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(2).replace(/\.?0+$/, "")} MB`)

/** "Title", or "Title 2", "Title 3"... when that name is taken. */
export function uniqueTitle(title: string, taken: readonly string[], max = 80): string {
  const used = new Set(taken.map((t) => t.trim().toLowerCase()));
  if (!used.has(title.trim().toLowerCase())) return title;
  const base = title.replace(/ \d+$/, "");
  for (let n = 2; ; n++) {
    const next = `${base.slice(0, max - String(n).length - 1)} ${n}`;
    if (!used.has(next.toLowerCase())) return next;
  }
}

/** True for a path like "assets/img/bg.svg": a file that stayed with the game, not in this project. Data, blob and web URLs are loadable. */
export const isUnbundledPath = (url: string): boolean => !/^(data:|blob:|https?:\/\/)/i.test(url);

/** Drops linked files that stayed with the game (relative paths): the preview cannot reach them, so asking would only log 404s. */
export function withoutUnbundled(story: Story): Story {
  if (!story.assets) return story;
  const assets: Record<string, Record<string, string>> = {};
  for (const [group, entries] of Object.entries(story.assets as Record<string, Record<string, string> | undefined>)) {
    assets[group] = Object.fromEntries(Object.entries(entries ?? {}).filter(([, url]) => !isUnbundledPath(url)));
  }
  return { ...story, assets } as Story;
}

