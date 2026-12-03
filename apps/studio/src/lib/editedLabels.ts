/** "2 Dec 2026, 04:55": a month name, so 02/12 cannot be read as 12 February. */
export const editedAt = (t: number): string => new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * One "edited ..." label per project id. Normally just the minute. When two stories share a title and a minute
 * they get " #1", " #2"... (oldest first), so the list and the Open buttons do not read the same.
 */
export function editedLabels(list: ReadonlyArray<{ id: string; updatedAt: number; story?: { meta?: { title?: string } } }>): Map<string, string> {
  const groups = new Map<string, typeof list[number][]>();
  for (const p of list) {
    const key = `${p.story?.meta?.title ?? ""}\u0000${editedAt(p.updatedAt)}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const out = new Map<string, string>();
  for (const g of groups.values()) {
    const sorted = [...g].sort((a, b) => a.updatedAt - b.updatedAt || a.id.localeCompare(b.id));
    sorted.forEach((p, i) => out.set(p.id, g.length > 1 ? `${editedAt(p.updatedAt)} #${i + 1}` : editedAt(p.updatedAt)));
  }
  return out;
}
