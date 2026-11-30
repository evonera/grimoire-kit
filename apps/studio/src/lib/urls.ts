import type { Story } from "@grimoire/engine";

/** The two deployed demo apps. Their asset URLs are allowed in imported stories. */
export const DEPLOYED = {
  hollow: "https://evonera.github.io/grimoire-kit/the-hollow/",
  dungeon: "https://evonera.github.io/grimoire-kit/exam-dungeon/",
} as const;

const DATA_RE = /^data:(image\/(?:png|jpeg|webp)|audio\/(?:mpeg|ogg));base64,[A-Za-z0-9+/]+={0,2}$/;

/**
 * True when an asset URL may appear in a story. Allowed: base64 data URLs for
 * PNG/JPEG/WebP/MP3/OGG, blob:, same-origin paths and the two deployed apps.
 * Everything else (javascript:, other http(s), SVG data URLs) is refused.
 */
export function isAllowedAssetUrl(url: string, origin: string = globalThis.location?.origin ?? "http://localhost"): boolean {
  if (typeof url !== "string" || url === "") return false;
  if (url.startsWith("data:")) return DATA_RE.test(url);
  if (url.startsWith("blob:")) return true;
  let u: URL;
  try {
    u = new URL(url, origin);
  } catch {
    return false;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  if (u.origin === origin) return true;
  return Object.values(DEPLOYED).some((base) => u.href.startsWith(base));
}

/** Every asset URL in a story that fails the allowlist, as readable locations. */
export function disallowedAssets(story: Story, origin?: string): string[] {
  const bad: string[] = [];
  for (const [group, map] of Object.entries(story.assets ?? {})) {
    for (const [key, url] of Object.entries(map ?? {})) {
      if (!isAllowedAssetUrl(url as string, origin)) bad.push(`assets.${group}.${key}`);
    }
  }
  for (const [id, sp] of Object.entries(story.speakers ?? {})) {
    if (sp.sprite !== undefined && !isAllowedAssetUrl(sp.sprite, origin)) bad.push(`speakers.${id}.sprite`);
  }
  return bad;
}
