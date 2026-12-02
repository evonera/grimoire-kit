export { cn } from "cn"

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
