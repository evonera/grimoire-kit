import { useState } from "react";
import { AlertTriangle, CheckCircle2, ListChecks, PenLine, XCircle } from "lucide-react";
import type { Diagnostic, Id, Stats } from "@grimoire/engine";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet";
import { ScrollArea } from "./ui/scroll-area";
import { cn } from "../lib/utils";
import { plainProblem } from "../lib/problems";

/**
 * Status, stats and the list of problems. `compact` (narrow windows) keeps the status and stats
 * in place and moves the list into a side sheet, so the preview keeps its height.
 */
export function ValidatorPanel({ diagnostics, stats, onSelect, guidance = [], compact = false }: { diagnostics: Diagnostic[]; stats: Stats; onSelect: (id: Id) => void; guidance?: Id[]; compact?: boolean }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const errors = diagnostics.filter((d) => d.severity === "error");
  const warnings = diagnostics.filter((d) => d.severity === "warning");
  const ready = errors.length === 0;
  const count = errors.length + warnings.length;
  // `testid` is false inside the sheet: the compact view keeps its own always-mounted summary with the id.
  const list = (pick: (id: Id) => void, testid = true) => (
    <>
        {guidance.length > 0 && (
          <div data-testid={testid ? "guidance" : undefined} className="mb-2 grid gap-1 rounded-md border border-warning/40 bg-warning/5 p-2 pr-3">
            <p className="flex gap-2 text-sm text-warning">
              <PenLine className="mt-0.5 size-4 shrink-0" />
              {guidance.length} scene{guidance.length > 1 ? "s" : ""} still {guidance.length > 1 ? "have" : "has"} [guidance] to replace
            </p>
            <ul className="flex flex-wrap gap-1 pl-6">
              {guidance.map((id) => (
                <li key={id}>
                  <button type="button" data-touch-target className="min-h-8 rounded px-2 font-mono text-xs text-warning hover:bg-accent" onClick={() => pick(id)} aria-label={`Open ${id}: it still has [guidance]`}>
                    {id}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ul className="grid gap-0.5 pr-3">
          {[...errors, ...warnings].map((d, i) => {
            const plain = plainProblem(d);
            const body = (
              <>
                {d.severity === "error" ? <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />}
                <span className="min-w-0 text-left">
                  {d.nodeId && <span className="block text-xs text-muted-foreground">{d.nodeId}</span>}
                  <span className="block text-sm">{plain}</span>
                </span>
              </>
            );
            return (
              <li key={i} data-code={d.code}>
                {d.nodeId ? (
                  <button type="button" className="flex w-full gap-2 rounded-md px-2 py-1.5 hover:bg-accent" onClick={() => pick(d.nodeId as Id)} aria-label={`${d.severity} in ${d.nodeId}: ${plain}`}>
                    {body}
                  </button>
                ) : (
                  <div className="flex gap-2 px-2 py-1.5">{body}</div>
                )}
              </li>
            );
          })}
          {diagnostics.length === 0 && <li className="px-2 py-1 text-sm text-muted-foreground">{guidance.length ? "No errors." : "No problems found."}</li>}
        </ul>
    </>
  );
  return (
    <section aria-label="Validator" className="flex min-h-0 flex-1 flex-col gap-3">
      <Alert
        role="status"
        data-testid="validator-state"
        data-state={ready ? "ready" : "errors"}
        data-warnings={warnings.length || undefined}
        className={cn(!ready ? "border-destructive/40 bg-destructive/10 text-destructive" : warnings.length ? "border-warning/40 bg-warning/10 text-warning" : "border-success/40 bg-success/10 text-success")}
      >
        {!ready ? <XCircle /> : warnings.length ? <AlertTriangle /> : <CheckCircle2 />}
        <AlertTitle>{ready ? "Ready to play" : `${errors.length} error${errors.length > 1 ? "s" : ""} to fix`}</AlertTitle>
        {warnings.length > 0 && " "}
        {warnings.length > 0 && <AlertDescription>{warnings.length} warning{warnings.length > 1 ? "s" : ""} to look at. {compact ? "Show problems lists them." : "They are listed below."}</AlertDescription>}
      </Alert>
      <div className="flex flex-wrap gap-1.5 text-xs">
        <Badge variant="secondary">{stats.nodeCount} scenes</Badge>
        <Badge variant="secondary">
          {stats.endingCount} {stats.endingCount === 1 ? "ending" : "endings"}
        </Badge>
        <Badge variant="secondary">{stats.wordCount} words</Badge>
        <Badge variant="secondary">about {Math.max(1, Math.round(stats.estimatedMinutes))} min</Badge>
      </div>
      {compact && guidance.length > 0 && (
        <p data-testid="guidance" className="flex gap-2 text-sm text-warning">
          <PenLine className="mt-0.5 size-4 shrink-0" />
          {guidance.length} scene{guidance.length > 1 ? "s" : ""} still {guidance.length > 1 ? "have" : "has"} [guidance] to replace
        </p>
      )}
      {compact ? (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="w-fit">
              <ListChecks /> {count ? `Show ${count} problem${count > 1 ? "s" : ""}` : guidance.length ? "Show the [guidance] list" : "Show problems"}
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[min(420px,90vw)] gap-0 sm:max-w-none">
            <SheetHeader>
              <SheetTitle>Problems</SheetTitle>
              <SheetDescription>Pick one to open its scene.</SheetDescription>
            </SheetHeader>
            <ScrollArea className="min-h-0 flex-1 px-4 pb-4">{list((id) => { setSheetOpen(false); onSelect(id); }, false)}</ScrollArea>
          </SheetContent>
        </Sheet>
      ) : (
        <ScrollArea className="min-h-0 flex-1">{list(onSelect)}</ScrollArea>
      )}
    </section>
  );
}
