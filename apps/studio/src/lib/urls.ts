import type { Story } from "@grimoire/engine";

/**
 * Where a sibling demo app lives: next to the Studio on the same site
 * ("/studio/" -> "/the-hollow/"), so template art is same-origin and needs
 * no extra CSP host. Computed from the Studio's own base, never hardcoded.
 */
export function siblingAppUrl(dir: "the-hollow" | "exam-dungeon", here: string = globalThis.location?.href ?? "http://localhost/studio/", base: string = import.meta.env?.BASE_URL ?? "./"): string {
  return new URL(`../${dir}/`, new URL(base, here)).href;
}

/** The Studio's own folder ("/studio/"), for the art it ships in public/. */
export function ownAppUrl(here: string = globalThis.location?.href ?? "http://localhost/studio/", base: string = import.meta.env?.BASE_URL ?? "./"): string {
  return new URL(base, here).href;
}

const DATA_RE = /^data:(image\/(?:png|jpeg|webp)|audio\/(?:mpeg|ogg));base64,[A-Za-z0-9+/]+={0,2}$/;

/**
 * True when an asset URL may appear in a story. Allowed: base64 data URLs for
 * PNG/JPEG/WebP/MP3/OGG, blob: and same-origin URLs (which include the sibling demo apps).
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
  return u.origin === origin;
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
