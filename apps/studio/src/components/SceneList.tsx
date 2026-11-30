import { useMemo, useState } from "react";
import { Plus, Search, Star } from "lucide-react";
import type { Diagnostic, Id, Story } from "@grimoire/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Empty } from "./kit";

export function SceneList({ story, selected, onSelect, onAdd, diagnostics }: { story: Story; selected: Id; onSelect: (id: Id) => void; onAdd: () => void; diagnostics: Diagnostic[] }) {
  const [q, setQ] = useState("");
  const status = useMemo(() => {
    const m = new Map<Id, "error" | "warning">();
    for (const d of diagnostics) {
      if (!d.nodeId) continue;
      if (d.severity === "error") m.set(d.nodeId, "error");
      else if (!m.has(d.nodeId)) m.set(d.nodeId, "warning");
    }
    return m;
  }, [diagnostics]);
  const ids = Object.keys(story.nodes).filter((id) => {
    if (!q.trim()) return true;
    const needle = q.toLowerCase();
    return id.includes(needle) || (story.nodes[id]?.lines[0]?.text ?? "").toLowerCase().includes(needle);
  });
  return (
    <nav aria-label="Scenes" className="flex min-h-0 flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Scenes ({Object.keys(story.nodes).length})</h2>
        <Button size="sm" variant="outline" onClick={onAdd}>
          <Plus /> Add
        </Button>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-2.5 size-4 text-muted-foreground" />
        <Input aria-label="Search scenes" placeholder="Search scenes" className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto pr-1">
        {ids.length === 0 && (
          <li>
            <Empty>No scene matches "{q}".</Empty>
          </li>
        )}
        {ids.map((id) => {
          const st = status.get(id);
          const first = story.nodes[id]?.lines[0]?.text ?? "";
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onSelect(id)}
                aria-current={id === selected ? "true" : undefined}
                className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent", id === selected && "bg-accent text-accent-foreground ring-1 ring-primary/60")}
              >
                <span
                  className={cn("size-2 shrink-0 rounded-full", st === "error" ? "bg-red-500" : st === "warning" ? "bg-amber-400" : "bg-emerald-500/70")}
                  role="img"
                  aria-label={st === "error" ? "has errors" : st === "warning" ? "has warnings" : "no problems"}
                  data-status={st ?? "ok"}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{id}</span>
                  <span className="block truncate text-xs text-muted-foreground">{first}</span>
                </span>
                {story.meta.start === id && <Star className="size-3.5 shrink-0 text-primary" aria-label="start scene" />}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
