import { useEffect, useRef, useState } from "react";
import { AlertCircle, KeyRound, Loader2, Sparkles } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { Pick } from "../kit";
import { useAi } from "./AiContext";
import { AiError } from "../../lib/ai/client";
import { estimate, imageCost } from "../../lib/ai/cost";
import { capNoun } from "../../lib/ai/spend";
import { FAL, GEMINI } from "../../lib/ai/models";
import { STYLES } from "../../lib/ai/types";
import type { ImageKind, ImageResult, Provider, Style } from "../../lib/ai/types";
import { acceptGenerated } from "../../lib/assetFiles";
import type { AssetMeta } from "../../lib/addAsset";
import { nameFromPrompt } from "../../lib/ai/disclosure";

export interface GeneratedAsset {
  kind: "background" | "sprite";
  name: string;
  dataUrl: string;
  meta: AssetMeta;
}

type Phase = { at: "form" } | { at: "confirm" } | { at: "running" } | { at: "result"; result: ImageResult; dataUrl: string } | { at: "error"; message: string };

const PROMPT_MAX = 600;

export function GenerateDialog({ open, onOpenChange, kind: initialKind, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; kind: ImageKind; onAdd: (a: GeneratedAsset) => void }) {
  const { client, openSettings } = useAi();
  const ready = (p: Provider) => client.ready(p);
  const [kind, setKind] = useState<ImageKind>(initialKind);
  const [provider, setProvider] = useState<Provider>(ready("gemini") ? "gemini" : "fal");
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<Style>("painterly_horror");
  const [removeBg, setRemoveBg] = useState(true);
  const [name, setName] = useState("");
  const [phase, setPhase] = useState<Phase>({ at: "form" });
  const ctl = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setPhase({ at: "form" });
    setProvider(ready("gemini") ? "gemini" : "fal");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKind]);

  const anyReady = ready("gemini") || ready("fal");
  const usesBg = provider === "fal" && kind === "sprite" && removeBg;
  const cost = imageCost(provider, kind, usesBg);
  const left = client.spend.left("image");

  const run = async () => {
    setPhase({ at: "running" });
    ctl.current = new AbortController();
    try {
      const result = await client.image({ provider, kind, prompt, style, removeBackground: usesBg }, ctl.current.signal);
      // The same checks as an upload; too large is redrawn smaller first.
      const checked = await acceptGenerated(result.dataUrl, kind === "backdrop" ? "background" : "sprite");
      if (!checked.ok) return setPhase({ at: "error", message: `The generated image was refused: ${checked.message}` });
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

  const pricing = provider === "gemini" ? GEMINI.pricingPage : FAL.pricingPage;
  const model = provider === "gemini" ? GEMINI.imageModel : FAL.imageModel;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" /> Generate art with AI
          </DialogTitle>
          <DialogDescription>Uses your own key. The image goes through the same checks as an upload and is marked as AI-made.</DialogDescription>
        </DialogHeader>

        {!anyReady ? (
          <Alert>
            <KeyRound />
            <AlertTitle>Add your key in Settings</AlertTitle>
            <AlertDescription>
              <p>Image generation needs a Gemini or fal.ai key of your own.</p>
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
              <span className="text-xs text-muted-foreground" id="gen-kind">
                What to make
              </span>
              <ToggleGroup type="single" variant="outline" aria-labelledby="gen-kind" value={kind} onValueChange={(v) => v && setKind(v as ImageKind)}>
                <ToggleGroupItem value="backdrop">Backdrop (16:9)</ToggleGroupItem>
                <ToggleGroupItem value="sprite">Character sprite (portrait)</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="gen-provider" className="text-xs text-muted-foreground">
                  Provider
                </Label>
                <Pick id="gen-provider" value={provider} onChange={(e) => setProvider(e.target.value as Provider)}>
                  <option value="gemini">{`Gemini${ready("gemini") ? "" : " (no key)"}`}</option>
                  <option value="fal">{`fal.ai${ready("fal") ? "" : " (no key)"}`}</option>
                </Pick>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="gen-style" className="text-xs text-muted-foreground">
                  Style
                </Label>
                <Pick id="gen-style" value={style} onChange={(e) => setStyle(e.target.value as Style)}>
                  {Object.entries(STYLES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </Pick>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="gen-prompt" className="text-xs text-muted-foreground">
                Describe it
              </Label>
              <Textarea id="gen-prompt" rows={3} maxLength={PROMPT_MAX} placeholder={kind === "backdrop" ? "An abandoned lighthouse at dusk, fog rolling in" : "A tired lighthouse keeper in a long oilskin coat"} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            </div>
            {kind === "sprite" && provider === "fal" && (
              <div className="flex items-center gap-2">
                <Switch id="gen-bg" checked={removeBg} onCheckedChange={setRemoveBg} />
                <Label htmlFor="gen-bg" className="text-xs">
                  Remove background (a second fal call, BiRefNet)
                </Label>
              </div>
            )}
            {kind === "sprite" && provider === "gemini" && <p className="text-xs text-warning">Gemini cannot make transparent backgrounds. The sprite will have a plain background. Use fal.ai to get a cut-out.</p>}
            {!ready(provider) && <p className="text-xs text-warning">No {provider === "gemini" ? "Gemini" : "fal.ai"} key yet. Add one in AI settings or pick the other provider.</p>}
            {left <= 0 && (
              <p role="status" className="text-xs text-warning">
                You reached this session's limit of {client.spend.caps.image} {capNoun("image", client.spend.caps.image)}. Reload the page to start a new session.
              </p>
            )}

            {phase.at === "confirm" ? (
              <Alert role="alertdialog" aria-labelledby="gen-confirm-t">
                <AlertTitle id="gen-confirm-t">Generate 1 image with {model}?</AlertTitle>
                <AlertDescription>
                  <p>
                    Estimated cost: <strong>{estimate(cost, client.status.fake)}</strong>
                    {usesBg ? " (plus background removal, listed as free)" : ""}. This is an estimate from the{" "}
                    <a className="-my-3.5 inline-block py-3.5 underline" href={pricing} target="_blank" rel="noreferrer noopener">
                      price page
                    </a>
                    ; your provider bills the real amount. {left} of {client.spend.caps.image} {capNoun("image", client.spend.caps.image)} left this session.{client.status.fake ? " Fake AI is on: nothing is sent and nothing is charged." : ""}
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
                <span className="mr-auto self-center text-xs text-muted-foreground">
                  {estimate(cost, client.status.fake)} · {left} left
                </span>
                <Button disabled={prompt.trim().length < 3 || !ready(provider) || left <= 0 || client.spend.busy} onClick={() => setPhase({ at: "confirm" })}>
                  <Sparkles /> Continue
                </Button>
              </DialogFooter>
            )}
          </div>
        ) : phase.at === "running" ? (
          <div className="grid justify-items-center gap-3 py-8" role="status" aria-live="polite">
            <Loader2 className="size-6 animate-spin text-primary" />
            <p className="text-sm">Generating with {client.status.fake ? "the fake provider" : model}…</p>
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
            <div className={kind === "sprite" ? "mx-auto h-72 rounded-md bg-[repeating-conic-gradient(#2a2e48_0_25%,#171a2b_0_50%)] [background-size:16px_16px]" : "overflow-hidden rounded-md"}>
              <img src={phase.dataUrl} alt={`Generated ${kind}: ${prompt}`} className={kind === "sprite" ? "h-72 w-auto" : "w-full"} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">
                <Sparkles className="size-3" /> AI · {phase.result.model}
              </Badge>
              {phase.result.transparent && <Badge variant="outline">Transparent background</Badge>}
            </div>
            {phase.result.note && <p className="text-xs text-muted-foreground">{phase.result.note}</p>}
            <div className="grid gap-1.5">
              <Label htmlFor="gen-name" className="text-xs text-muted-foreground">
                Asset name
              </Label>
              <Input id="gen-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPhase({ at: "form" })}>
                Discard and try again
              </Button>
              <Button
                onClick={() => {
                  onAdd({
                    kind: kind === "backdrop" ? "background" : "sprite",
                    name: name || "generated",
                    dataUrl: phase.dataUrl,
                    meta: { source: phase.result.provider === "fake" ? "fake" : phase.result.provider, model: phase.result.model, prompt: `${prompt} [${STYLES[style].label}]`, createdAt: new Date().toISOString() },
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
