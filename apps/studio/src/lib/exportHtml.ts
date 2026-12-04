import type { Story } from "@grimoire/engine";

/** Warn above this size (base64 makes assets about a third bigger than the files). */
export const HTML_WARN_BYTES = 10 * 1024 * 1024;

const MIME_BY_EXT: Record<string, string> = {
  svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  wav: "audio/wav", mp3: "audio/mpeg", ogg: "audio/ogg",
};

export type Fetcher = (url: string) => Promise<{ ok: boolean; headers: { get(name: string): string | null }; arrayBuffer(): Promise<ArrayBuffer> }>;

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function toDataUrl(url: string, fetcher: Fetcher): Promise<string> {
  const res = await fetcher(url);
  if (!res.ok) throw new Error("not found");
  const ext = new URL(url, "http://x/").pathname.split(".").pop()?.toLowerCase() ?? "";
  const header = (res.headers.get("content-type") ?? "").split(";")[0]!.trim();
  // Trust the file extension first: static hosts often send octet-stream or text/plain for .wav/.svg.
  const mime = MIME_BY_EXT[ext] ?? (/^(image|audio)\//.test(header) ? header : "application/octet-stream");
  return `data:${mime};base64,${toBase64(await res.arrayBuffer())}`;
}

/**
 * Replace every http(s) asset URL with a data URL so the file works offline.
 * Data URLs stay as they are. A URL that cannot be fetched stays unchanged and is listed in `failed`
 * (the game still opens, that picture or sound is just missing).
 * No import allowlist runs here: the sources are the Studio's own sibling apps.
 */
export async function inlineAssets(story: Story, fetcher: Fetcher = (u) => fetch(u)): Promise<{ story: Story; failed: string[] }> {
  const out = structuredClone(story);
  const failed: string[] = [];
  const cache = new Map<string, Promise<string>>();
  const inline = async (where: string, url: string): Promise<string> => {
    if (/^data:/i.test(url)) return url;
    // blob: links die with the page that made them, and a relative path has nothing to be read from. The file's CSP would block both.
    if (!/^https?:/i.test(url)) {
      failed.push(where);
      return url;
    }
    if (!cache.has(url)) cache.set(url, toDataUrl(url, fetcher));
    try {
      return await cache.get(url)!;
    } catch {
      failed.push(where);
      return url;
    }
  };
  for (const group of ["images", "music", "sfx"] as const) {
    const map = out.assets?.[group];
    if (!map) continue;
    for (const key of Object.keys(map)) map[key] = await inline(`assets.${group}.${key}`, map[key]!);
  }
  for (const [id, sp] of Object.entries(out.speakers ?? {})) {
    if (sp.sprite) sp.sprite = await inline(`speakers.${id}.sprite`, sp.sprite);
  }
  return { story: out, failed };
}

/** JSON that is safe inside an inline script tag: every "<" becomes \u003c, so "</script>" and "<!--" cannot occur. */
export function jsonForScript(story: Story): string {
  return JSON.stringify(story).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

const escapeHtml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Keep player code from closing its own script tag or opening an HTML comment. */
const safeScript = (js: string): string => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");

async function sha256Base64(text: string): Promise<string> {
  return toBase64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** The whole file. `playerJs` is the IIFE from vite.player.config.ts. */
export async function buildHtml(story: Story, playerJs: string): Promise<string> {
  const js = safeScript(playerJs);
  // Only this one script may run. Nothing may connect anywhere: the game is offline.
  const csp = `default-src 'none'; script-src 'sha256-${await sha256Base64(js)}'; style-src 'unsafe-inline'; img-src data:; media-src data:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta http-equiv="Content-Security-Policy" content="${csp}" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(story.meta.title)}</title>
<style>html,body,#root{height:100%;margin:0}</style>
</head>
<body>
<div id="root"></div>
<script type="application/json" id="grimoire-story">${jsonForScript(story)}</script>
<script>${js}</script>
</body>
</html>
`;
}

export interface HtmlExport {
  html: string;
  bytes: number;
  tooBig: boolean;
  failed: string[];
}

export async function exportHtml(story: Story, playerJs: string, fetcher?: Fetcher): Promise<HtmlExport> {
  const { story: inlined, failed } = await inlineAssets(story, fetcher);
  const html = await buildHtml(inlined, playerJs);
  const bytes = new TextEncoder().encode(html).length;
  return { html, bytes, tooBig: bytes > HTML_WARN_BYTES, failed };
}

/** The toast text for pictures or sounds that could not be fetched: right singular/plural, names up to 3, then "and N more". */
export function failedAssetsMessage(failed: string[]): string {
  const n = failed.length;
  const names = failed.slice(0, 3).join(", ") + (n > 3 ? ` and ${n - 3} more` : "");
  return `${n} ${n === 1 ? "picture or sound was" : "pictures or sounds were"} not fetched and ${n === 1 ? "is" : "are"} missing from the file (${names}).`;
}
