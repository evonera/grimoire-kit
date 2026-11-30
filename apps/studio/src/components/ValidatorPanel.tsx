import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { Diagnostic, Id, Stats } from "@grimoire/engine";
import { cn } from "@/lib/utils";

export function ValidatorPanel({ diagnostics, stats, onSelect }: { diagnostics: Diagnostic[]; stats: Stats; onSelect: (id: Id) => void }) {
  const errors = diagnostics.filter((d) => d.severity === "error");
  const warnings = diagnostics.filter((d) => d.severity === "warning");
  const ready = errors.length === 0;
  return (
    <section aria-label="Validator" className="flex min-h-0 flex-col gap-2">
      <div
        role="status"
        data-testid="validator-state"
        data-state={ready ? "ready" : "errors"}
        className={cn("flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium", ready ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-red-500/40 bg-red-500/10 text-red-300")}
      >
        {ready ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
        {ready ? (warnings.length ? `Ready to play · ${warnings.length} warning${warnings.length > 1 ? "s" : ""}` : "Ready to play") : `${errors.length} error${errors.length > 1 ? "s" : ""} to fix`}
      </div>
      <p className="text-xs text-muted-foreground">
        {stats.nodeCount} scenes · {stats.endingCount} {stats.endingCount === 1 ? "ending" : "endings"} · {stats.wordCount} words · about {Math.max(1, Math.round(stats.estimatedMinutes))} min
      </p>
      <ul className="min-h-0 flex-1 overflow-y-auto">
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
    </section>
  );
}
