import { AlertTriangle, CheckCircle2, PenLine, XCircle } from "lucide-react";
import type { Diagnostic, Id, Stats } from "@grimoire/engine";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";
import { cn } from "../lib/utils";

export function ValidatorPanel({ diagnostics, stats, onSelect, guidance = [] }: { diagnostics: Diagnostic[]; stats: Stats; onSelect: (id: Id) => void; guidance?: Id[] }) {
  const errors = diagnostics.filter((d) => d.severity === "error");
  const warnings = diagnostics.filter((d) => d.severity === "warning");
  const ready = errors.length === 0;
  return (
    <section aria-label="Validator" className="flex min-h-0 flex-1 flex-col gap-3">
      <Alert
        role="status"
        data-testid="validator-state"
        data-state={ready ? "ready" : "errors"}
        className={cn(ready ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-red-500/40 bg-red-500/10 text-red-300")}
      >
        {ready ? <CheckCircle2 /> : <XCircle />}
        <AlertTitle>{ready ? "Ready to play" : `${errors.length} error${errors.length > 1 ? "s" : ""} to fix`}</AlertTitle>
        {warnings.length > 0 && <AlertDescription>{warnings.length} warning{warnings.length > 1 ? "s" : ""} to look at</AlertDescription>}
      </Alert>
      <div className="flex flex-wrap gap-1.5 text-xs">
        <Badge variant="secondary">{stats.nodeCount} scenes</Badge>
        <Badge variant="secondary">
          {stats.endingCount} {stats.endingCount === 1 ? "ending" : "endings"}
        </Badge>
        <Badge variant="secondary">{stats.wordCount} words</Badge>
        <Badge variant="secondary">about {Math.max(1, Math.round(stats.estimatedMinutes))} min</Badge>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {guidance.length > 0 && (
          <div data-testid="guidance" className="mb-2 grid gap-1 rounded-md border border-amber-400/40 bg-amber-400/5 p-2 pr-3">
            <p className="flex gap-2 text-sm text-amber-300">
              <PenLine className="mt-0.5 size-4 shrink-0" />
              {guidance.length} scene{guidance.length > 1 ? "s" : ""} still {guidance.length > 1 ? "have" : "has"} [guidance] to replace
            </p>
            <ul className="flex flex-wrap gap-1 pl-6">
              {guidance.map((id) => (
                <li key={id}>
                  <button type="button" className="rounded px-1.5 py-0.5 font-mono text-xs text-amber-200 hover:bg-accent" onClick={() => onSelect(id)} aria-label={`Open ${id}: it still has [guidance]`}>
                    {id}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ul className="grid gap-0.5 pr-3">
          {[...errors, ...warnings].map((d, i) => {
            const body = (
              <>
                {d.severity === "error" ? <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-400" />}
                <span className="min-w-0 text-left">
                  <span className="block text-xs text-muted-foreground">
                    {d.code}
                    {d.nodeId ? ` · ${d.nodeId}` : ""}
                  </span>
                  <span className="block text-sm">{d.message}</span>
                </span>
              </>
            );
            return (
              <li key={i}>
                {d.nodeId ? (
                  <button type="button" className="flex w-full gap-2 rounded-md px-2 py-1.5 hover:bg-accent" onClick={() => onSelect(d.nodeId as Id)} aria-label={`${d.severity} ${d.code} in ${d.nodeId}: ${d.message}`}>
                    {body}
                  </button>
                ) : (
                  <div className="flex gap-2 px-2 py-1.5">{body}</div>
                )}
              </li>
            );
          })}
          {diagnostics.length === 0 && <li className="px-2 py-1 text-sm text-muted-foreground">No problems found.</li>}
        </ul>
      </ScrollArea>
    </section>
  );
}
