import { useEffect, useRef, useState } from "react";
import { AlertCircle, KeyRound, Loader2, Sparkles } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { Pick } from "../kit";
import { useAi } from "./AiContext";
import { AiError } from "../../lib/ai/client";
import { audioCost, estimate } from "../../lib/ai/cost";
import { capNoun } from "../../lib/ai/spend";
import { FAL, FAL_AUDIO, audioModel } from "../../lib/ai/models";
import type { AudioKind } from "../../lib/ai/models";
import type { AudioResult } from "../../lib/ai/types";
import { acceptGeneratedAudio } from "../../lib/assetFiles";
import type { AssetMeta } from "../../lib/addAsset";
import { nameFromPrompt } from "../../lib/ai/disclosure";

export interface GeneratedSound {
  kind: AudioKind;
  name: string;
  dataUrl: string;
  meta: AssetMeta;
}

type Phase = { at: "form" } | { at: "confirm" } | { at: "running" } | { at: "result"; result: AudioResult; dataUrl: string } | { at: "error"; message: string };

const PROMPT_MAX = 400;
const REMEMBER = "grimoire-studio-ai-sound-model:";

/** The model id a user picked before (a model id is not a secret). Empty until they pick one. */
const remembered = (kind: AudioKind): string => {
  try {
    const id = localStorage.getItem(REMEMBER + kind) ?? "";
    return audioModel(id)?.kind === kind ? id : "";
  } catch {
    return "";
  }
};

export function SoundDialog({ open, onOpenChange, kind: initialKind, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; kind: AudioKind; onAdd: (a: GeneratedSound) => void }) {
  const { client, openSettings } = useAi();
  const [kind, setKind] = useState<AudioKind>(initialKind);
  // No default model: it stays empty until the user picks one. The first pick is remembered for next time.
  const [modelId, setModelId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [seconds, setSeconds] = useState(4);
  const [name, setName] = useState("");
  const [phase, setPhase] = useState<Phase>({ at: "form" });
  const ctl = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setModelId(remembered(initialKind));
    setSeconds(audioModel(remembered(initialKind))?.defaultSeconds ?? (initialKind === "sfx" ? 4 : 30));
    setPhase({ at: "form" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKind]);

  const model = audioModel(modelId);
  const models = FAL_AUDIO.filter((m) => m.kind === kind);
  const ready = client.ready("fal");
  const left = client.spend.left("audio");
  const secs = model ? Math.min(model.maxSeconds, Math.max(model.minSeconds, Math.round(seconds) || model.defaultSeconds)) : 0;
  const cost = model ? audioCost(model.id, secs) : 0;

  const pickKind = (k: AudioKind) => {
    setKind(k);
    const id = remembered(k);
    setModelId(id);
    const m = audioModel(id) ?? FAL_AUDIO.find((x) => x.kind === k)!;
    setSeconds(m.defaultSeconds);
  };
  const pickModel = (id: string) => {
    setModelId(id);
    const m = audioModel(id);
    if (!m) return;
    setSeconds(m.defaultSeconds);
    try {
      // The first pick is remembered; a later pick replaces it.
      localStorage.setItem(REMEMBER + kind, id);
    } catch {
      /* storage blocked: nothing remembered */
    }
  };

  const run = async () => {
    if (!model) return;
    setPhase({ at: "running" });
    ctl.current = new AbortController();
    try {
      const result = await client.audio({ model: model.id, kind, prompt, seconds: secs }, ctl.current.signal);
      const checked = await acceptGeneratedAudio(result.dataUrl, kind);
      if (!checked.ok) return setPhase({ at: "error", message: `The sound was refused: ${checked.message}` });
      setName(nameFromPrompt(prompt));
      setPhase({ at: "result", result, dataUrl: checked.dataUrl });
    } catch (e) {
      if (e instanceof AiError && e.cancelled) return setPhase({ at: "form" });
      setPhase({ at: "error", message: (e as Error).message });
    } finally {
      ctl.current = null;
    }
  };

  const close = (o: boolean) => {
    if (!o) ctl.current?.abort();
    onOpenChange(o);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" /> Make sound with AI
          </DialogTitle>
          <DialogDescription>Uses your own fal key. The clip goes through the same checks as an upload (MP3 or OGG, up to 3 MB) and is marked as AI-made.</DialogDescription>
        </DialogHeader>

        {!ready ? (
          <Alert>
            <KeyRound />
            <AlertTitle>Add your fal key in Settings</AlertTitle>
            <AlertDescription>
              <p>Sound generation needs a fal.ai key of your own.</p>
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
        ) : phase.at === "form" || phase.at === "confirm" ? (
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <span className="text-xs text-muted-foreground" id="snd-kind">
                What to make
              </span>
              <ToggleGroup type="single" variant="outline" aria-labelledby="snd-kind" value={kind} onValueChange={(v) => v && pickKind(v as AudioKind)}>
                <ToggleGroupItem value="sfx">Sound effect</ToggleGroupItem>
                <ToggleGroupItem value="music">Music</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="snd-model" className="text-xs text-muted-foreground">
                Model (you choose; prices are fal's list prices)
              </Label>
              <Pick id="snd-model" value={modelId} onChange={(e) => pickModel(e.target.value)}>
                <option value="">Choose a model…</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {`${m.label} · ${m.price}`}
                  </option>
                ))}
              </Pick>
              {model && (
                <p className="text-xs text-muted-foreground">
                  Licence: {model.licence}{" "}
                  <a className="-my-3.5 inline-block py-3.5 underline" href={model.docs} target="_blank" rel="noreferrer noopener">
                    fal's page
                  </a>
                </p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="snd-prompt" className="text-xs text-muted-foreground">
                Describe it
              </Label>
              <Textarea id="snd-prompt" rows={3} maxLength={PROMPT_MAX} placeholder={kind === "sfx" ? "A heavy wooden door creaking open in an empty hall" : "Slow, eerie music box melody with low strings"} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            </div>
            {model && (
              <div className="grid w-40 gap-1.5">
                <Label htmlFor="snd-secs" className="text-xs text-muted-foreground">
                  Length in seconds ({model.minSeconds} to {model.maxSeconds})
                </Label>
                <Input id="snd-secs" type="number" min={model.minSeconds} max={model.maxSeconds} step={1} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} />
              </div>
            )}
            {left <= 0 && (
              <p role="status" className="text-xs text-warning">
                You reached this session's limit of {client.spend.caps.audio} {capNoun("audio", client.spend.caps.audio)}. Reload the page to start a new session.
              </p>
            )}

            {phase.at === "confirm" && model ? (
              <Alert role="alertdialog" aria-labelledby="snd-confirm-t">
                <AlertTitle id="snd-confirm-t">
                  Make 1 {kind === "sfx" ? "sound effect" : "music clip"} of {secs} s with {model.label}?
                </AlertTitle>
                <AlertDescription>
                  <p>
                    Estimated cost: <strong>{estimate(cost, client.status.fake)}</strong> ({model.price}). This is an estimate from{" "}
                    <a className="-my-3.5 inline-block py-3.5 underline" href={FAL.pricingPage} target="_blank" rel="noreferrer noopener">
                      fal's price page
                    </a>
                    ; fal bills the real amount. {left} of {client.spend.caps.audio} {capNoun("audio", client.spend.caps.audio)} left this session.{client.status.fake ? " Fake AI is on: nothing is sent and nothing is charged." : ""}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => void run()} autoFocus>
                      Generate
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setPhase({ at: "form" })}>
                      Back
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            ) : (
              <DialogFooter>
                <span className="mr-auto self-center text-xs text-muted-foreground">{model ? `${estimate(cost, client.status.fake)} · ${left} left` : "Pick a model to see the cost"}</span>
                <Button disabled={!model || prompt.trim().length < 3 || left <= 0 || client.spend.busy} onClick={() => setPhase({ at: "confirm" })}>
                  <Sparkles /> Continue
                </Button>
              </DialogFooter>
            )}
          </div>
        ) : phase.at === "running" ? (
          <div className="grid justify-items-center gap-3 py-8" role="status" aria-live="polite">
            <Loader2 className="size-6 animate-spin text-primary" />
            <p className="text-sm">Making sound with {client.status.fake ? "the fake provider" : model?.label}…</p>
            <Button variant="outline" onClick={() => ctl.current?.abort()}>
              Cancel
            </Button>
          </div>
        ) : phase.at === "error" ? (
          <div className="grid gap-3">
            <Alert variant="destructive" role="alert">
              <AlertCircle />
              <AlertTitle>That did not work</AlertTitle>
              <AlertDescription>{phase.message}</AlertDescription>
            </Alert>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPhase({ at: "form" })}>
                Back
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="grid gap-3">
            <audio src={phase.dataUrl} controls className="w-full" aria-label="Play the generated sound" />
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">
                <Sparkles className="size-3" /> AI · {phase.result.model}
              </Badge>
            </div>
            {phase.result.note && <p className="text-xs text-muted-foreground">{phase.result.note}</p>}
            <div className="grid gap-1.5">
              <Label htmlFor="snd-name" className="text-xs text-muted-foreground">
                Asset name
              </Label>
              <Input id="snd-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPhase({ at: "form" })}>
                Discard and try again
              </Button>
              <Button
                onClick={() => {
                  onAdd({
                    kind,
                    name: name || "sound",
                    dataUrl: phase.dataUrl,
                    meta: { source: phase.result.provider === "fake" ? "fake" : "fal", model: phase.result.model, prompt: `${prompt} [${secs} s]`, createdAt: new Date().toISOString() },
                  });
                  close(false);
                }}
              >
                Add to assets
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
