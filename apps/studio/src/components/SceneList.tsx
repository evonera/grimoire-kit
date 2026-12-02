import { useMemo, useState } from "react";
import { Play, Plus, Search } from "lucide-react";
import type { Diagnostic, Id, Story } from "@grimoire/engine";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./ui/input-group";
import { ScrollArea } from "./ui/scroll-area";
import { SnippetMenu } from "./SnippetMenu";
import type { SnippetId } from "../lib/snippets";
import { cn } from "../lib/utils";
import { Empty } from "./kit";
import { SceneContextMenu } from "./SceneActions";
import type { SceneActionsFor } from "./SceneActions";

export function SceneList({ story, selected, actions, onSelect, onAdd, onSnippet, diagnostics, guidance = [] }: { story: Story; selected: Id; actions: SceneActionsFor; onSelect: (id: Id) => void; onAdd: () => void; onSnippet: (id: SnippetId) => void; diagnostics: Diagnostic[]; guidance?: Id[] }) {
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
  const todo = useMemo(() => new Set(guidance), [guidance]);
  const ids = Object.keys(story.nodes).filter((id) => {
    if (!q.trim()) return true;
    const needle = q.toLowerCase();
    return id.includes(needle) || (story.nodes[id]?.lines[0]?.text ?? "").toLowerCase().includes(needle);
  });
  return (
    <nav aria-label="Scenes" className="flex h-full min-h-0 flex-col gap-3 p-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">
          Scenes <span className="font-normal text-muted-foreground">{Object.keys(story.nodes).length}</span>
        </h2>
        <SnippetMenu at={selected} onEmpty={onAdd} onSnippet={onSnippet} />
      </div>
      <InputGroup>
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput aria-label="Search scenes" placeholder="Search scenes" value={q} onChange={(e) => setQ(e.target.value)} />
      </InputGroup>
      <ScrollArea className="min-h-0 flex-1">
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5 pr-3">
          {ids.length === 0 && (
            <li>
              <Empty>No scene matches "{q}".</Empty>
            </li>
          )}
          {ids.map((id) => {
            const st = status.get(id) ?? (todo.has(id) ? "guidance" : undefined);
            const first = story.nodes[id]?.lines[0]?.text ?? "";
            return (
              <li key={id}>
                <SceneContextMenu id={id} actions={actions}>
                <button
                  type="button"
                  onClick={() => onSelect(id)}
                  aria-current={id === selected ? "true" : undefined}
                  className={cn("flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent", id === selected && "bg-accent ring-1 ring-primary/60")}
                >
                  <span
                    className={cn("size-2 shrink-0 rounded-full", st === "error" ? "bg-destructive" : st === "warning" ? "bg-warning" : st === "guidance" ? "bg-warning/80" : "bg-success/70")}
                    role="img"
                    aria-label={st === "error" ? "has errors" : st === "warning" ? "has warnings" : st === "guidance" ? "has [guidance] to replace" : "no problems"}
                    data-status={st ?? "ok"}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{id}</span>
                    <span className="block truncate text-xs text-muted-foreground">{first}</span>
                  </span>
                  {story.meta.start === id && (
                    <Badge variant="secondary" className="gap-1 px-1.5" aria-label="start scene">
                      <Play className="size-3" />
                    </Badge>
                  )}
                </button>
                </SceneContextMenu>
              </li>
            );
          })}
        </ul>
      </ScrollArea>
    </nav>
  );
}
