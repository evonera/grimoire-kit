import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Copy, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "./ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { isAiMeta, metaKey } from "../lib/addAsset";
import type { AssetMeta } from "../lib/addAsset";
import type { Story } from "@grimoire/engine";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";
import { Empty, Section } from "./kit";
import type { Update } from "./kit";
import type { ConfirmState } from "./Confirm";
import { LIMITS } from "../lib/limits";
import { fmtBytes, isUnbundledPath } from "../lib/utils";
import type { AssetKind } from "../lib/limits";
import { readAssetFile } from "../lib/assetFiles";
import { deleteAsset } from "../lib/ops";
import type { AssetGroup } from "../lib/ops";

interface Kind {
  kind: AssetKind;
  group: AssetGroup;
  title: string;
  accept: string;
  rule: string;
}

const KINDS: Kind[] = [
  { kind: "background", group: "images", title: "Backgrounds", accept: ".png,.jpg,.jpeg,.webp", rule: "PNG, JPG or WebP. Up to 2 MB and 1920x1080." },
  { kind: "sprite", group: "images", title: "Sprites", accept: ".png,.webp", rule: "PNG or WebP. Up to 1 MB and 1024x1536." },
  { kind: "music", group: "music", title: "Music", accept: ".mp3,.ogg", rule: "MP3 or OGG. Up to 3 MB." },
  { kind: "sfx", group: "sfx", title: "Sound effects", accept: ".mp3,.ogg", rule: "MP3 or OGG. Up to 3 MB." },
];

const fmt = fmtBytes;
const approxBytes = (url: string) => (url.startsWith("data:") ? Math.round(((url.length - url.indexOf(",") - 1) * 3) / 4) : 0);

export function AssetsTab({ story, update, projectBytes, confirm, onAdd, assetMeta = {}, onGenerate, onGenerateSound }: { story: Story; update: Update; projectBytes: number; confirm: (c: ConfirmState) => void; onAdd: (kind: AssetKind, name: string, dataUrl: string) => void; assetMeta?: Record<string, AssetMeta>; onGenerate?: (kind: "backdrop" | "sprite") => void; onGenerateSound?: (kind: "music" | "sfx") => void }) {
  const [notes, setNotes] = useState<Array<{ ok: boolean; text: string; n: number }>>([]);
  const counter = useRef(0);
  const say = (ok: boolean, text: string) => setNotes((x) => [{ ok, text, n: counter.current++ }, ...x].slice(0, 4));

  const upload = async (k: Kind, files: FileList | null) => {
    if (!files) return;
    let running = projectBytes;
    for (const file of Array.from(files)) {
      const r = await readAssetFile(file, k.kind);
      if (!r.ok) {
        say(false, `${file.name}: ${r.message}`);
        continue;
      }
      if (running + r.dataUrl.length > LIMITS.projectMax) {
        say(false, `${file.name}: the project would pass the 8 MB limit. Remove something first.`);
        continue;
      }
      running += r.dataUrl.length;
      // The key is chosen inside the update, from the story as it is then, so edits made while the file decoded are kept.
      onAdd(k.kind, file.name, r.dataUrl);
      say(true, `${file.name}: added (${fmt(r.bytes)}).`);
    }
  };

  const used = (group: AssetGroup, key: string): number => {
    const f = group === "images" ? "image" : group;
    return Object.values(story.nodes).filter((n) => n.scene?.[f] === key).length;
  };

  return (
    <div className="@container grid gap-4">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
          <span className="text-muted-foreground">Uploads are stored inside the story, so one exported <code>story.json</code> holds everything.</span>
          <span className="shrink-0 tabular-nums">{fmt(projectBytes)} of {fmt(LIMITS.projectMax)}</span>
        </div>
        <Progress aria-label="Project size" value={Math.min(100, (projectBytes / LIMITS.projectMax) * 100)} className="h-1.5" />
        <p className="text-xs text-muted-foreground">It warns at 4 MB and stops at 8 MB.</p>
      </div>
      <div aria-live="polite" className="grid gap-2">
        {notes.map((n) => (
          <Alert key={n.n} variant={n.ok ? "default" : "destructive"} role={n.ok ? "status" : "alert"}>
            {n.ok ? <CheckCircle2 /> : <AlertCircle />}
            <AlertDescription>{n.text}</AlertDescription>
          </Alert>
        ))}
      </div>
      {KINDS.map((k) => {
        const all = Object.entries(story.assets?.[k.group] ?? {});
        const items = all.filter(([key]) => (k.kind === "sprite" ? key.startsWith("sprite_") : k.kind === "background" ? !key.startsWith("sprite_") : true));
        return (
          <Section
            key={k.kind}
            title={k.title}
            action={
              <div className="flex flex-wrap justify-end gap-2">
              {onGenerate && (k.kind === "background" || k.kind === "sprite") && (
                <Button size="sm" variant="outline" onClick={() => onGenerate(k.kind === "background" ? "backdrop" : "sprite")} aria-label={`Generate ${k.kind === "background" ? "a backdrop" : "a sprite"} with AI`}>
                  <Sparkles /> Generate
                </Button>
              )}
              {onGenerateSound && (k.kind === "music" || k.kind === "sfx") && (
                <Button size="sm" variant="outline" onClick={() => onGenerateSound(k.kind as "music" | "sfx")} aria-label={`Generate ${k.kind === "music" ? "music" : "a sound effect"} with AI`}>
                  <Sparkles /> Generate
                </Button>
              )}
              <label className="inline-flex">
                <input type="file" tabIndex={-1} multiple accept={k.accept} className="sr-only peer" aria-label={`Upload ${k.title.toLowerCase()}`} onChange={(e) => { void upload(k, e.target.files); e.target.value = ""; }} />
                <span data-touch-target className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                  <Upload className="size-4" /> Upload
                </span>
              </label>
              </div>
            }
          >
            <p className="text-xs text-muted-foreground">{k.rule}</p>
            {items.length === 0 && <Empty>None yet.</Empty>}
            <ul className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
              {items.map(([key, url]) => (
                <li key={key} className="flex flex-wrap items-center gap-3 rounded-md border bg-background/40 p-2 @sm:flex-nowrap">
                  {isUnbundledPath(url) ? (
                    <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded border border-dashed px-1 text-center text-[10px] leading-tight text-muted-foreground">Not in this project</div>
                  ) : k.group === "images" ? (
                    <img src={url} alt="" className="h-14 w-20 shrink-0 rounded object-cover" />
                  ) : (
                    <audio src={url} controls preload="none" className="h-9 w-full shrink-0 @sm:w-40" aria-label={`Play ${key}`} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" title={key}>
                      {key}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      {isAiMeta(assetMeta[metaKey(k.group, key)]) && (
                        <Badge variant="secondary" className="gap-1 px-1.5" title={`AI-generated with ${assetMeta[metaKey(k.group, key)]?.model ?? "AI"}`}>
                          <Sparkles className="size-3" aria-hidden /> AI
                        </Badge>
                      )}
                      {url.startsWith("data:") ? fmt(approxBytes(url)) : isUnbundledPath(url) ? "file stayed with the game" : "linked"}
                      {k.group !== "images" || k.kind === "background" ? ` · used ${used(k.group, key)}x` : ""}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${key}`}
                    onClick={() =>
                      confirm({
                        title: `Delete ${key}?`,
                        action: "Delete asset", destructive: true,
                        body: used(k.group, key) ? `${used(k.group, key)} scene(s) use it and will lose it.` : "No scene uses it.",
                        run: () => update((s) => deleteAsset(s, k.group, key)),
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          </Section>
        );
      })}
      <Credits story={story} assetMeta={assetMeta} />
    </div>
  );
}

/** AI disclosure: every AI-made asset still in the story, with model, prompt and date. */
function Credits({ story, assetMeta }: { story: Story; assetMeta: Record<string, AssetMeta> }) {
  const rows = Object.entries(assetMeta).filter(([mk, m]) => {
    if (!isAiMeta(m)) return false;
    const [group, key] = mk.split(":") as [AssetGroup, string];
    return !!story.assets?.[group]?.[key];
  });
  const text = rows.map(([mk, m]) => `${mk.split(":")[1]}: AI-generated with ${m.model ?? m.source}${m.createdAt ? ` on ${m.createdAt.slice(0, 10)}` : ""}. Prompt: ${m.prompt ?? "(none)"}`).join("\n");
  return (
    <Section
      title="Credits"
      action={
        rows.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(text).then(() => toast.success("Credits copied."), () => toast.error("Could not copy."))}>
            <Copy /> Copy credits
          </Button>
        )
      }
    >
      {rows.length === 0 ? (
        <Empty>No AI-made assets. Generated art is listed here so you can credit it when you share your game.</Empty>
      ) : (
        <Table className="table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[32%]">Asset</TableHead>
              <TableHead className="w-[22%]">Made with</TableHead>
              <TableHead>Prompt</TableHead>
              <TableHead className="w-24">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(([mk, m]) => (
              <TableRow key={mk}>
                <TableCell className="truncate font-mono text-xs" title={mk.split(":")[1]}>{mk.split(":")[1]}</TableCell>
                <TableCell className="truncate text-xs" title={m.model ?? m.source}>{m.model ?? m.source}</TableCell>
                <TableCell className="truncate text-xs" title={m.prompt}>
                  {m.prompt}
                </TableCell>
                <TableCell className="text-xs">{m.createdAt?.slice(0, 10)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Section>
  );
}
