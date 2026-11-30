/**
 * Removes anything that looks like an API key from text before it is shown,
 * logged or sent anywhere. Pattern from docs/audit-pr21-ux-security.md:
 * Google keys (AIza...), fal "Key ..." headers and fal id:secret pairs.
 * `known` adds exact strings (the keys the worker holds) for belt and braces.
 */
// "Key " needs a token-like value after it, so ordinary words ("Key point") stay.
const KEY_LIKE = /(AIza[\w-]{30,}|Key\s+[A-Za-z0-9_:.\-]{12,}|[0-9a-f-]{36}:[0-9a-f]{32})/g;
const MARK = "[key hidden]";

export function redact(text: string, known: readonly string[] = []): string {
  // Pattern pass first, then the exact keys, so one key never gets two marks.
  let out = String(text).replace(KEY_LIKE, MARK);
  for (const k of known) if (k.length >= 8) out = out.split(k).join(MARK);
  return out;
}

/** True if the text still contains something key-like. Used by tests and the export check. */
export function looksLikeKey(text: string): boolean {
  KEY_LIKE.lastIndex = 0;
  const hit = KEY_LIKE.test(text);
  KEY_LIKE.lastIndex = 0;
  return hit;
}
