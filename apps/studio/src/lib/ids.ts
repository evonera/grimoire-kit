/** Engine id pattern: ^[a-z][a-z0-9_]*$ */
export const ID_RE = /^[a-z][a-z0-9_]*$/;

export const isId = (s: string): boolean => ID_RE.test(s);

/** Turn a free-form name or file name into an engine id. Never returns an empty string. */
export function slugId(raw: string, fallback = "item"): string {
  const base = raw.replace(/\.[A-Za-z0-9]{1,5}$/, "");
  let s = base
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (s === "") s = fallback;
  if (!/^[a-z]/.test(s)) s = `${fallback}_${s}`;
  return s.slice(0, 40);
}

/** `base`, or `base_2`, `base_3` ... the first one not in `taken`. */
export function uniqueId(base: string, taken: Iterable<string>): string {
  const set = new Set(taken);
  if (!set.has(base)) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base}_${i}`;
    if (!set.has(candidate)) return candidate;
  }
}
