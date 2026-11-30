/**
 * Removes anything that looks like an API key from text before it is shown,
 * logged or sent anywhere. Pattern from docs/audit-pr21-ux-security.md:
 * Google keys (AIza...), fal "Key ..." headers and fal id:secret pairs.
 * `known` adds exact strings (the keys the worker holds) for belt and braces.
 */
const KEY_LIKE = /(AIza[\w-]{30,}|Key\s+\S+|[0-9a-f-]{36}:[0-9a-f]{32})/g;

export function redact(text: string, known: readonly string[] = []): string {
  let out = String(text);
  for (const k of known) if (k.length >= 8) out = out.split(k).join("[key hidden]");
  return out.replace(KEY_LIKE, "[key hidden]");
}

/** True if the text still contains something key-like. Used by tests and the export check. */
export function looksLikeKey(text: string): boolean {
  KEY_LIKE.lastIndex = 0;
  const hit = KEY_LIKE.test(text);
  KEY_LIKE.lastIndex = 0;
  return hit;
}
