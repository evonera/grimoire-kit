import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Loader2, Sparkles, Wrench } from "lucide-react";
import type { Story } from "@grimoire/engine";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { Button } from "../ui/button";
import { useReturnFocus } from "../../lib/focus";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { useAi } from "./AiContext";
import { AiError } from "../../lib/ai/client";
import { MAX_ROUNDS, draftStory } from "../../lib/ai/agent";
import type { Idea, Progress } from "../../lib/ai/agent";
import { estimate, textCost } from "../../lib/ai/cost";
import { capNoun } from "../../lib/ai/spend";
import { GEMINI } from "../../lib/ai/models";

const clampInt = (v: string, lo: number, hi: number, dflt: number): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

function progressLine(p: Progress): string {
  if (p.status === "asking") return p.round === 1 ? "Draft 1: writing…" : `Draft ${p.round}: rewriting with the fixes…`;
  if (p.status === "checking") return `Draft ${p.round}: checking with the validator…`;
  if (p.status === "done") return `Draft ${p.round}: no problems. Ready.`;
  if (p.status === "failed") return `Draft ${p.round}: ${p.problems} problem${p.problems === 1 ? "" : "s"}. Out of attempts.`;
  return `Draft ${p.round}: ${p.problems} problem${p.problems === 1 ? "" : "s"}${p.first ? `, for example ${p.first}` : ""}. Fixing…`;
}

/** "Draft with AI": idea in, a checked story out as a NEW project. */
export function DraftDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (o: boolean) => void; onCreate: (s: Story, aiDrafted: string) => void }) {
  const { client, openSettings } = useAi();
  const returnFocus = useReturnFocus(open);
  const [idea, setIdea] = useState<Idea>({ idea: "", genre: "mystery", setting: "", length: "short", scenes: 8, endings: 3, quizQuestions: 0 });
  const [quiz, setQuiz] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [draftReady, setDraftReady] = useState<{ story: Story; by: string; rounds: number } | null>(null);
  const [error, setError] = useState<{ message: string; problems: string[] } | null>(null);
  const ctl = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setLog([]);
      setError(null);
      setConfirming(false);
      setDraftReady(null);
    }
  }, [open]);

  const ready = client.ready("gemini");
  const per = textCost("draft");
  const fake = client.status.fake;
  const left = client.spend.left("story");
  const locked = running || !!draftReady; // the form is frozen while a draft waits to be opened
  // A run can use up to MAX_ROUNDS requests; the fake provider costs nothing, so it is never blocked.
  const blocked = !fake && left < MAX_ROUNDS;
  const openBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (draftReady) openBtn.current?.focus();
  }, [draftReady]);

  const run = async () => {
    setConfirming(false);
    setRunning(true);
    setError(null);
    setLog([]);
    ctl.current = new AbortController();
    const signal = ctl.current.signal;
    try {
      const res = await draftStory({ ...idea, quizQuestions: quiz ? idea.quizQuestions || 5 : 0 }, (req) => client.text(req, signal), (p) =>
        setLog((l) => {
          const line = progressLine(p);
          const rest = l.filter((x) => !x.startsWith(`Draft ${p.round}:`));
          return [...rest, line];
        }),
      );
      if (res.ok) {
        // Disclosure: the story says it was drafted with AI unless an author is already set.
        const by = client.status.fake ? "Drafted with fake AI (demo)" : `Drafted with AI (${GEMINI.textModel})`;
        // Hold on a review step so the checks (and any repair) stay visible; the user opens the story.
        setDraftReady({ story: { ...res.story, meta: { ...res.story.meta, author: by } }, by, rounds: res.rounds });
      } else setError({ message: res.message, problems: res.problems });
    } catch (e) {
      if (!(e instanceof AiError && e.cancelled)) setError({ message: (e as Error).message, problems: [] });
      else setLog((l) => [...l, "Cancelled."]);
    } finally {
      setRunning(false);
      ctl.current = null;
    }
  };

  const set = <K extends keyof Idea>(k: K, v: Idea[K]) => setIdea((i) => ({ ...i, [k]: v }));
  const close = (o: boolean) => {
    if (!o) ctl.current?.abort();
    onOpenChange(o);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl" onCloseAutoFocus={returnFocus}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" /> Draft a story with AI
          </DialogTitle>
          <DialogDescription>{fake ? "Fake AI writes a first draft" : "Gemini writes a first draft"}; the Studio's validator checks it and asks for fixes. It opens as a new project, so nothing you have is changed.</DialogDescription>
        </DialogHeader>
        {!ready ? (
          <Alert>
            <KeyRound />
            <AlertTitle>Add your key in Settings</AlertTitle>
            <AlertDescription>
              <p>The story agent needs a Gemini key of your own.</p>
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
        ) : (
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="d-idea" className="text-xs text-muted-foreground">
                Your idea
              </Label>
              <Textarea id="d-idea" rows={3} maxLength={600} placeholder="For example: a lighthouse keeper's apprentice finds the lamp has gone out… (leave empty and the AI picks an idea)" value={idea.idea} onChange={(e) => set("idea", e.target.value)} disabled={locked} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="d-genre" className="text-xs text-muted-foreground">
                  Genre
                </Label>
                <Input id="d-genre" maxLength={40} value={idea.genre} onChange={(e) => set("genre", e.target.value)} disabled={locked} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="d-setting" className="text-xs text-muted-foreground">
                  Setting
                </Label>
                <Input id="d-setting" maxLength={60} placeholder="e.g. an island" value={idea.setting} onChange={(e) => set("setting", e.target.value)} disabled={locked} />
              </div>
            </div>
            <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
              <div className="col-span-2 grid gap-1.5">
                <span id="d-len" className="text-xs text-muted-foreground">
                  Length
                </span>
                <ToggleGroup type="single" variant="outline" aria-labelledby="d-len" value={idea.length} onValueChange={(v) => v && setIdea((i) => ({ ...i, length: v as Idea["length"], scenes: v === "short" ? 8 : 16 }))} disabled={locked}>
                  <ToggleGroupItem value="short">Short</ToggleGroupItem>
                  <ToggleGroupItem value="medium">Medium</ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="grid gap-1.5 sm:w-24">
                <Label htmlFor="d-scenes" className="text-xs text-muted-foreground">
                  Scenes
                </Label>
                <Input id="d-scenes" type="number" min={3} max={30} value={idea.scenes} onChange={(e) => set("scenes", clampInt(e.target.value, 3, 30, 8))} disabled={locked} />
              </div>
              <div className="grid gap-1.5 sm:w-24">
                <Label htmlFor="d-endings" className="text-xs text-muted-foreground">
                  Endings
                </Label>
                <Input id="d-endings" type="number" min={1} max={6} value={idea.endings} onChange={(e) => set("endings", clampInt(e.target.value, 1, 6, 3))} disabled={locked} />
              </div>
            </div>
            {fake && (
              <p className="-mt-2 text-xs text-muted-foreground">Fake AI keeps endings to about half the scenes, so a short story with many endings gets fewer. The summary shows the real counts.</p>
            )}
            <div className="flex items-center gap-3">
              <Switch id="d-quiz" checked={quiz} onCheckedChange={setQuiz} disabled={locked} />
              <Label htmlFor="d-quiz" className="text-xs">
                Quiz story
              </Label>
              {quiz && (
                <>
                  <Label htmlFor="d-quiz-n" className="text-xs text-muted-foreground">
                    Questions
                  </Label>
                  <Input id="d-quiz-n" className="w-20" type="number" min={2} max={15} value={idea.quizQuestions || 5} onChange={(e) => set("quizQuestions", clampInt(e.target.value, 2, 15, 5))} disabled={locked} />
                </>
              )}
            </div>

            {log.length > 0 && (
              <ol className="grid gap-1 rounded-md border bg-muted/40 p-3 text-sm" aria-live="polite" aria-label="Agent progress">
                {log.map((l, i) => (
                  <li key={i} className="flex items-start gap-2 [&>svg]:mt-0.5 [&>svg]:shrink-0">
                    {l.includes("Fixing") ? <Wrench className="size-4 text-warning" /> : l.includes("Ready") ? <CheckCircle2 className="size-4 text-success" /> : <Loader2 className={`size-4 ${running && i === log.length - 1 ? "animate-spin motion-reduce:animate-none" : ""}`} />}
                    {l}
                  </li>
                ))}
              </ol>
            )}
            {draftReady && (
              <p role="status" className="text-sm" data-testid="draft-summary">
                {draftReady.rounds === 1 ? "The first draft passed the validator." : `The first draft failed the validator and was repaired. Draft ${draftReady.rounds} is valid.`} “{draftReady.story.meta.title}”: {Object.keys(draftReady.story.nodes).length} scenes, {Object.values(draftReady.story.nodes).filter((n) => n.ending).length} endings.
              </p>
            )}
            {error && (
              <Alert variant="destructive" role="alert">
                <AlertCircle />
                <AlertTitle>No story this time</AlertTitle>
                <AlertDescription>
                  <p>{error.message}</p>
                  {error.problems.length > 0 && (
                    <ul className="mt-1 list-disc pl-5 text-xs">
                      {error.problems.slice(0, 5).map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  )}
                </AlertDescription>
              </Alert>
            )}

            {blocked && !running && !error && (
              <p role="status" className="text-xs text-warning">
                {left <= 0 ? `You reached this session's limit of ${client.spend.caps.story} ${capNoun("story", client.spend.caps.story)}.` : `Only ${left} story ${capNoun("story", left)} left this session, and one draft can use up to ${MAX_ROUNDS}.`} Reload the page to start a new session.
              </p>
            )}
            {confirming ? (
              <Alert role="alertdialog" aria-labelledby="d-confirm-t">
                <AlertTitle id="d-confirm-t">Ask {GEMINI.textModel} for a story?</AlertTitle>
                <AlertDescription>
                  <p>
                    Estimated cost: <strong>{estimate(per, fake)}</strong> per attempt, at most {MAX_ROUNDS} attempts ({fake ? "$0 (fake)" : `up to ${estimate(per * MAX_ROUNDS)}`}). An estimate from the{" "}
                    <a className="-my-3 inline-block py-3 underline" href={GEMINI.pricingPage} target="_blank" rel="noreferrer noopener">
                      price page
                    </a>
                    . {left} of {client.spend.caps.story} story requests left this session; each attempt uses one.{client.status.fake ? " Fake AI is on: nothing is sent and nothing is charged." : ""}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => void run()} autoFocus>
                      Draft it
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>
                      Back
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            ) : draftReady ? (
              <DialogFooter>
                <Button
                  ref={openBtn}
                  onClick={() => {
                    onCreate(draftReady.story, draftReady.by);
                    onOpenChange(false);
                  }}
                >
                  Open the story
                </Button>
              </DialogFooter>
            ) : (
              <DialogFooter>
                {running ? (
                  <Button variant="outline" onClick={() => ctl.current?.abort()}>
                    Cancel
                  </Button>
                ) : (
                  <>
                    <span className="mr-auto self-center text-xs text-muted-foreground">
                      {estimate(per, fake)} per attempt · {left} left
                    </span>
                    <Button disabled={blocked || client.spend.busy} onClick={() => setConfirming(true)}>
                      <Sparkles /> Continue
                    </Button>
                  </>
                )}
              </DialogFooter>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
