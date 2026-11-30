import { useRef, useState } from "react";
import { Trash2, Upload } from "lucide-react";
import type { Story } from "@grimoire/engine";
import { Button } from "@/components/ui/button";
import { Empty, Section } from "./kit";
import type { Update } from "./kit";
import type { ConfirmState } from "./Confirm";
import { LIMITS } from "@/lib/limits";
import type { AssetKind } from "@/lib/limits";
import { slugId, uniqueId } from "@/lib/ids";
import { readAssetFile } from "@/lib/assetFiles";
import { deleteAsset } from "@/lib/ops";
import type { AssetGroup } from "@/lib/ops";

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

const fmt = (n: number) => (n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`);
const approxBytes = (url: string) => (url.startsWith("data:") ? Math.round(((url.length - url.indexOf(",") - 1) * 3) / 4) : 0);

export function AssetsTab({ story, update, projectBytes, confirm }: { story: Story; update: Update; projectBytes: number; confirm: (c: ConfirmState) => void }) {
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
      let key = "";
      update((s) => {
        const base = slugId(file.name, k.kind === "sprite" ? "sprite" : "asset");
        const wanted = k.kind === "sprite" ? (base.startsWith("sprite_") ? base : `sprite_${base}`) : k.group === "images" && base.startsWith("sprite_") ? `bg_${base}` : base;
        key = uniqueId(wanted.slice(0, 40), Object.keys(s.assets?.[k.group] ?? {}));
        return { ...s, assets: { ...(s.assets ?? {}), [k.group]: { ...(s.assets?.[k.group] ?? {}), [key]: r.dataUrl } } };
      });
      say(true, `${file.name}: added (${fmt(r.bytes)}).`);
    }
  };

  const used = (group: AssetGroup, key: string): number => {
    const f = group === "images" ? "image" : group;
    return Object.values(story.nodes).filter((n) => n.scene?.[f] === key).length;
  };

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Uploads are stored inside the story as data, so one exported <code>story.json</code> holds everything. The project is {fmt(projectBytes)} now; it warns at 4 MB and stops at 8 MB.
      </p>
      <div aria-live="polite" className="grid gap-1">
        {notes.map((n) => (
          <p key={n.n} role={n.ok ? "status" : "alert"} className={n.ok ? "text-sm text-emerald-400" : "rounded-md border border-red-500/40 bg-red-500/10 p-2 text-sm text-red-300"}>
            {n.text}
          </p>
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
              <label className="inline-flex">
                <input type="file" multiple accept={k.accept} className="sr-only peer" aria-label={`Upload ${k.title.toLowerCase()}`} onChange={(e) => { void upload(k, e.target.files); e.target.value = ""; }} />
                <span className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                  <Upload className="size-4" /> Upload
                </span>
              </label>
            }
          >
            <p className="text-xs text-muted-foreground">{k.rule}</p>
            {items.length === 0 && <Empty>None yet.</Empty>}
            <ul className="grid grid-cols-2 gap-3">
              {items.map(([key, url]) => (
                <li key={key} className="flex items-center gap-3 rounded-md border bg-background/40 p-2">
                  {k.group === "images" ? (
                    <img src={url} alt="" className="h-14 w-20 shrink-0 rounded object-cover" />
                  ) : (
                    <audio src={url} controls preload="none" className="h-9 w-40 shrink-0" aria-label={`Play ${key}`} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{key}</p>
                    <p className="text-xs text-muted-foreground">
                      {url.startsWith("data:") ? fmt(approxBytes(url)) : "linked"}
                      {k.group !== "images" || k.kind === "background" ? ` · used in ${used(k.group, key)}` : ""}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${key}`}
                    onClick={() =>
                      confirm({
                        title: `Delete ${key}?`,
                        action: "Delete asset",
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
    </div>
  );
}
