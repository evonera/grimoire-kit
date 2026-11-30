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
import { Switch } from "../ui/switch";
import type { AiClient } from "../../lib/ai/client";
import { formatUsd } from "../../lib/ai/cost";
import { FAL, GEMINI } from "../../lib/ai/models";
import { DEFAULT_CAPS } from "../../lib/ai/spend";
import type { Provider } from "../../lib/ai/types";

const PROVIDERS: Array<{ id: Provider; name: string; uses: string; keyPage: string; pricing: string }> = [
  { id: "gemini", name: "Google Gemini", uses: "Art (Nano Banana) and the story agent", keyPage: GEMINI.keyPage, pricing: GEMINI.pricingPage },
  { id: "fal", name: "fal.ai", uses: "Art (FLUX schnell) and background removal for sprites", keyPage: FAL.keyPage, pricing: FAL.pricingPage },
];

function KeyRow({ client, p }: { client: AiClient; p: (typeof PROVIDERS)[number] }) {
  const [value, setValue] = useState("");
  const [remember, setRemember] = useState(client.remembered(p.id));
  const [busy, setBusy] = useState(false);
  const set = client.status[p.id];
  const save = async () => {
    setBusy(true);
    try {
      await client.setKey(p.id, value, remember);
      setValue("");
      toast.success(`${p.name} key set${remember ? " and remembered on this device" : " for this tab"}.`);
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
        <a className="underline underline-offset-2" href={p.keyPage} target="_blank" rel="noreferrer noopener">
          Get a key
        </a>{" "}
        ·{" "}
        <a className="underline underline-offset-2" href={p.pricing} target="_blank" rel="noreferrer noopener">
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
        <Button variant="outline" disabled={!set && !client.remembered(p.id)} onClick={() => void client.forget(p.id).then(() => toast.success(`${p.name} key forgotten.`))} aria-label={`Forget ${p.name} key`}>
          <Trash2 /> Forget key
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <Switch id={`${id}-remember`} checked={remember} onCheckedChange={setRemember} />
        <Label htmlFor={`${id}-remember`} className="text-xs">
          Remember on this device
        </Label>
      </div>
      {remember && <p className="text-xs text-amber-300">Remembered keys are stored in this browser's storage, readable by anyone who uses this browser profile. Leave this off on shared computers.</p>}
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
          <AlertDescription>Use a key with a spending limit and revoke it when you are done. Keys are kept in a separate worker and never go into your story, exports or saved projects.</AlertDescription>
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
            Estimated spend so far: <strong className="text-foreground">{formatUsd(s.total)}</strong> (an estimate from the providers' price pages). One request runs at a time. Limits reset when you reload.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {(["image", "story"] as const).map((k) => (
              <div key={k} className="grid gap-1">
                <Label htmlFor={`cap-${k}`} className="text-xs text-muted-foreground">
                  {k === "image" ? "Images" : "Story requests"} (used {s.used[k]} of {s.caps[k]}, at most {DEFAULT_CAPS[k]})
                </Label>
                <Input id={`cap-${k}`} type="number" min={0} max={DEFAULT_CAPS[k]} value={s.caps[k]} onChange={(e) => s.setCap(k, Number(e.target.value))} />
              </div>
            ))}
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}
