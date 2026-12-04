import { useEffect, useState } from "react";
import { KeyRound, ShieldAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Separator } from "../ui/separator";
import type { AiClient } from "../../lib/ai/client";
import { estimate } from "../../lib/ai/cost";
import { FAL, GEMINI } from "../../lib/ai/models";
import { DEFAULT_CAPS } from "../../lib/ai/spend";
import type { Provider } from "../../lib/ai/types";

const PROVIDERS: Array<{ id: Provider; name: string; uses: string; keyPage: string; pricing: string }> = [
  { id: "gemini", name: "Google Gemini", uses: "Art (Nano Banana) and the story agent", keyPage: GEMINI.keyPage, pricing: GEMINI.pricingPage },
  { id: "fal", name: "fal.ai", uses: "Art (FLUX schnell) and background removal for sprites", keyPage: FAL.keyPage, pricing: FAL.pricingPage },
];

function KeyRow({ client, p }: { client: AiClient; p: (typeof PROVIDERS)[number] }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const set = client.status[p.id];
  const save = async () => {
    setBusy(true);
    try {
      await client.setKey(p.id, value);
      setValue("");
      toast.success(`${p.name} key set for this tab. It is forgotten when the tab closes.`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const id = `key-${p.id}`;
  return (
    <section className="grid gap-2" aria-labelledby={`${id}-h`}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={`${id}-h`} className="text-sm font-semibold">
          {p.name}
        </h3>
        <Badge variant={set ? "default" : "secondary"}>{set ? "Key set" : "No key"}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        {p.uses}.{" "}
        <a className="-my-3.5 inline-block py-3.5 underline underline-offset-2" href={p.keyPage} target="_blank" rel="noreferrer noopener">
          Get a key
        </a>{" "}
        ·{" "}
        <a className="-my-3.5 inline-block py-3.5 underline underline-offset-2" href={p.pricing} target="_blank" rel="noreferrer noopener">
          Prices
        </a>
      </p>
      <div className="flex gap-2">
        <Label htmlFor={id} className="sr-only">
          {p.name} API key
        </Label>
        <Input
          id={id}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={set ? "Paste a new key to replace it" : "Paste your API key"}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && value && void save()}
        />
        <Button onClick={() => void save()} disabled={!value || busy}>
          <KeyRound /> Use key
        </Button>
        <Button variant="outline" disabled={!set} onClick={() => void client.forget(p.id).then(() => toast.success(`${p.name} key forgotten.`))} aria-label={`Forget ${p.name} key`}>
          <Trash2 /> Forget key
        </Button>
      </div>
    </section>
  );
}

export function AiSettingsDialog({ open, onOpenChange, client }: { open: boolean; onOpenChange: (o: boolean) => void; client: AiClient }) {
  const [, setTick] = useState(0);
  useEffect(() => client.subscribe(() => setTick((t) => t + 1)), [client]);
  const s = client.spend;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>AI settings</DialogTitle>
          <DialogDescription>Bring your own key. The Studio never sees your bill and has no server.</DialogDescription>
        </DialogHeader>
        <Alert>
          <ShieldAlert />
          <AlertTitle>Your key stays in this tab and is sent only to fal.ai or Google.</AlertTitle>
          <AlertDescription>
            <p>
              Browser extensions and other scripts on this site can see what you type. Use a key with a spending limit and revoke it when you are done. The key is kept only in memory, in a separate worker, and is forgotten when you close the tab. It never goes into your story, exports or saved projects.
            </p>
            <p className="mt-1">
              Key pages:{" "}
              <a className="-my-3.5 inline-block py-3.5 underline underline-offset-2" href={GEMINI.keyPage} target="_blank" rel="noreferrer noopener">
                Google AI Studio
              </a>{" "}
              ·{" "}
              <a className="-my-3.5 inline-block py-3.5 underline underline-offset-2" href={FAL.keyPage} target="_blank" rel="noreferrer noopener">
                fal.ai
              </a>
            </p>
          </AlertDescription>
        </Alert>
        {client.status.fake && (
          <Alert>
            <AlertTitle>Fake AI is on (?ai=fake)</AlertTitle>
            <AlertDescription>Requests return placeholders and a canned story. Nothing is sent anywhere and nothing costs money.</AlertDescription>
          </Alert>
        )}
        {PROVIDERS.map((p) => (
          <KeyRow key={p.id} client={client} p={p} />
        ))}
        <Separator />
        <section className="grid gap-2" aria-labelledby="ai-limits-h">
          <h3 id="ai-limits-h" className="text-sm font-semibold">
            This session
          </h3>
          <p className="text-xs text-muted-foreground">
            Estimated spend so far: <strong className="text-foreground">{estimate(s.total, client.status.fake)}</strong>, from the providers' price pages. One request runs at a time.
          </p>
          <p className="text-xs text-warning">
            These limits are a safety stop per session, not a budget: they reset when you reload. Set a spending limit in your provider account:{" "}
            <a className="-my-3.5 inline-block py-3.5 underline underline-offset-2" href={GEMINI.billingPage} target="_blank" rel="noreferrer noopener">
              Google
            </a>{" "}
            ·{" "}
            <a className="-my-3.5 inline-block py-3.5 underline underline-offset-2" href={FAL.billingPage} target="_blank" rel="noreferrer noopener">
              fal.ai
            </a>
            .
          </p>
          <div className="grid grid-cols-3 gap-3">
            {(["image", "story", "audio"] as const).map((k) => (
              <div key={k} className="grid gap-1">
                <Label htmlFor={`cap-${k}`} className="text-xs text-muted-foreground">
                  {k === "image" ? "Images" : k === "audio" ? "Sound clips" : "Story requests"} (used {s.used[k]} of {s.caps[k]}; can only be lowered)
                </Label>
                <Input
                  id={`cap-${k}`}
                  key={s.caps[k]}
                  type="number"
                  min={0}
                  max={s.caps[k]}
                  defaultValue={s.caps[k]}
                  onBlur={(e) => client.setCap(k, Number(e.target.value))}
                  onKeyDown={(e) => e.key === "Enter" && client.setCap(k, Number(e.currentTarget.value))}
                />
              </div>
            ))}
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}
