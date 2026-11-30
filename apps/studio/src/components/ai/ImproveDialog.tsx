import { useEffect, useRef, useState } from "react";
import { AlertCircle, KeyRound, Loader2, Minus, Plus, Sparkles } from "lucide-react";
import type { Id, Node, Story } from "@grimoire/engine";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { useAi } from "./AiContext";
import { AiError } from "../../lib/ai/client";
import { improveScene, sceneDiff } from "../../lib/ai/agent";
import { formatUsd, textCost } from "../../lib/ai/cost";
import { GEMINI } from "../../lib/ai/models";
import { cn } from "../../lib/utils";

type Phase = { at: "form" } | { at: "running" } | { at: "review"; node: Node } | { at: "error"; message: string };

/** "Improve this scene": a rewrite shown as a diff the user accepts or rejects. */
export function ImproveDialog({ open, onOpenChange, story, id, onAccept }: { open: boolean; onOpenChange: (o: boolean) => void; story: Story; id: Id; onAccept: (n: Node) => void }) {
  const { client, openSettings } = useAi();
  const [wish, setWish] = useState("");
  const [phase, setPhase] = useState<Phase>({ at: "form" });
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => {
    if (open) setPhase({ at: "form" });
  }, [open, id]);

  const run = async () => {
    setPhase({ at: "running" });
    ctl.current = new AbortController();
    const signal = ctl.current.signal;
    try {
      const r = await improveScene(story, id, wish, (req) => client.text(req, signal));
      setPhase(r.ok ? { at: "review", node: r.node } : { at: "error", message: r.message });
    } catch (e) {
      if (e instanceof AiError && e.cancelled) setPhase({ at: "form" });
      else setPhase({ at: "error", message: (e as Error).message });
    } finally {
      ctl.current = null;
    }
  };
  const close = (o: boolean) => {
    if (!o) ctl.current?.abort();
    onOpenChange(o);
  };
  const before = story.nodes[id];
  const cost = client.status.fake ? 0 : textCost("improve");

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" /> Improve "{id}" with AI
          </DialogTitle>
          <DialogDescription>Gemini suggests a rewrite. You see every change and choose to keep it or not.</DialogDescription>
        </DialogHeader>
        {!client.ready("gemini") ? (
          <Alert>
            <KeyRound />
            <AlertTitle>Add your key in Settings</AlertTitle>
            <AlertDescription>
              <Button
                className="mt-2"
                size="sm"
                onClick={() => {
                  close(false);
                  openSettings();
                }}
              >
                Open AI settings
              </Button>
            </AlertDescription>
          </Alert>
        ) : phase.at === "form" ? (
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="imp-wish" className="text-xs text-muted-foreground">
                What should change?
              </Label>
              <Input id="imp-wish" maxLength={200} placeholder="More dread, and add a choice to hide" value={wish} onChange={(e) => setWish(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void run()} />
            </div>
            <DialogFooter>
              <span className="mr-auto self-center text-xs text-muted-foreground">
                {GEMINI.textModel} · about {formatUsd(cost)} (estimate) · {client.spend.left("story")} story requests left
              </span>
              <Button disabled={client.spend.left("story") <= 0 || client.spend.busy} onClick={() => void run()}>
                <Sparkles /> Suggest
              </Button>
            </DialogFooter>
          </div>
        ) : phase.at === "running" ? (
          <div className="grid justify-items-center gap-3 py-8" role="status" aria-live="polite">
            <Loader2 className="size-6 animate-spin text-primary" />
            <p className="text-sm">Rewriting the scene…</p>
            <Button variant="outline" onClick={() => ctl.current?.abort()}>
              Cancel
            </Button>
          </div>
        ) : phase.at === "error" ? (
          <div className="grid gap-3">
            <Alert variant="destructive" role="alert">
              <AlertCircle />
              <AlertTitle>No suggestion</AlertTitle>
              <AlertDescription>{phase.message}</AlertDescription>
            </Alert>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPhase({ at: "form" })}>
                Back
              </Button>
            </DialogFooter>
          </div>
        ) : (
          before && (
            <div className="grid gap-3">
              <ul className="grid gap-1 rounded-md border p-2 text-sm" aria-label="Changes">
                {sceneDiff(before, phase.node).map((d, i) => (
                  <li key={i} className={cn("flex gap-2 rounded px-2 py-1", d.kind === "added" && "bg-emerald-500/10 text-emerald-200", d.kind === "removed" && "bg-red-500/10 text-red-200 line-through")}>
                    <span className="sr-only">{d.kind === "added" ? "Added:" : d.kind === "removed" ? "Removed:" : "Unchanged:"}</span>
                    {d.kind === "added" ? <Plus className="mt-0.5 size-4 shrink-0" aria-hidden /> : d.kind === "removed" ? <Minus className="mt-0.5 size-4 shrink-0" aria-hidden /> : <span className="w-4 shrink-0" />}
                    <span>{d.text}</span>
                  </li>
                ))}
              </ul>
              <DialogFooter>
                <Button variant="outline" onClick={() => close(false)}>
                  Reject
                </Button>
                <Button
                  onClick={() => {
                    onAccept(phase.node);
                    close(false);
                  }}
                >
                  Accept changes
                </Button>
              </DialogFooter>
            </div>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}
