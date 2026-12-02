import { ChevronDown, Plus, Sparkles, Trash2, UserPlus } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { CAST_PRESETS, addPreset } from "../lib/castPresets";
import type { Story } from "@grimoire/engine";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { CommitInput, Empty, Field, Pick, Section } from "./kit";
import type { Update } from "./kit";
import type { ConfirmState } from "./Confirm";
import { LIMITS } from "../lib/limits";
import { uniqueId } from "../lib/ids";
import { deleteSpeaker, renameSpeaker } from "../lib/ops";

export function CastTab({ story, update, confirm, onGenerateSprite }: { story: Story; update: Update; confirm: (c: ConfirmState) => void; onGenerateSprite?: (speakerId: string) => void }) {
  const speakers = Object.entries(story.speakers ?? {});
  const images = story.assets?.images ?? {};
  const sprites = Object.entries(images).filter(([k]) => k.startsWith("sprite_"));
  const usage = (id: string) => Object.values(story.nodes).reduce((n, node) => n + node.lines.filter((l) => l.speaker === id).length, 0);

  return (
    <div className="@container grid gap-4">
      <Section
        title="Cast"
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  <UserPlus /> Add from preset <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <p className="px-2 py-1.5 text-xs text-muted-foreground">Narration needs no speaker: leave a line's speaker on "Narrator".</p>
                {CAST_PRESETS.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onSelect={() =>
                      update((s) => addPreset(s, p.id)?.story ?? s, undefined, `add ${p.label.toLowerCase()}`)
                    }
                    className="items-start"
                  >
                    <span className="mt-1 size-3 shrink-0 rounded-full" style={{ background: p.speaker.color }} aria-hidden />
                    <span className="grid">
                      <span className="font-medium">{p.label}</span>
                      <span className="text-xs text-muted-foreground">{p.hint}</span>
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                update((s) => {
                  const id = uniqueId("speaker", Object.keys(s.speakers ?? {}));
                  return { ...s, speakers: { ...(s.speakers ?? {}), [id]: { name: "New speaker", color: "#c9a227" } } };
                })
              }
            >
              <Plus /> Add speaker
            </Button>
          </div>
        }
      >
        {speakers.length === 0 && <Empty>No speakers yet. Add one or pick a preset (Detective, Mentor, Ship AI…), then choose them on a line. Lines with no speaker are narration.</Empty>}
        {speakers.map(([id, sp]) => (
          <div key={id} className="grid grid-cols-1 gap-3 rounded-md border bg-background/40 p-3 @md:grid-cols-2">
            <Field label="Id">
              {(fid) => (
                <CommitInput
                  id={fid}
                  validate="id"
                  value={id}
                  maxLength={LIMITS.name}
                  onCommit={(to) => {
                    const r = renameSpeaker(story, id, to);
                    if (!r.ok) return r.message;
                    update(() => r.value);
                  }}
                />
              )}
            </Field>
            <Field label="Name">
              {(fid) => (
                <Input id={fid} value={sp.name} maxLength={LIMITS.name} onChange={(e) => update((s) => ({ ...s, speakers: { ...s.speakers, [id]: { ...sp, name: e.target.value } } }), `sp:${id}:name`)} />
              )}
            </Field>
            <Field label="Colour">
              {(fid) => (
                <div className="flex items-center gap-2">
                  <input
                    id={fid}
                    type="color"
                    data-touch-target
                    className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1"
                    value={sp.color ?? "#c9a227"}
                    onChange={(e) => update((s) => ({ ...s, speakers: { ...s.speakers, [id]: { ...sp, color: e.target.value } } }), `sp:${id}:color`)}
                  />
                  <code className="text-xs text-muted-foreground">{sp.color ?? "#c9a227"}</code>
                </div>
              )}
            </Field>
            <Field label="Sprite" hint={sprites.length === 0 ? (onGenerateSprite ? "Upload one in Assets, or generate one." : "Upload one in Assets.") : undefined}>
              {(fid) => (
                <div className="flex min-w-0 gap-1 [&>button:first-child]:min-w-0 [&>button:first-child]:flex-1">
                <Pick
                  id={fid}
                  value={sp.sprite ?? ""}
                  onChange={(e) =>
                    update((s) => {
                      const { sprite: _x, ...rest } = sp;
                      return { ...s, speakers: { ...s.speakers, [id]: e.target.value ? { ...rest, sprite: e.target.value } : rest } };
                    })
                  }
                >
                  <option value="">No sprite</option>
                  {sprites.map(([k, url]) => (
                    <option key={k} value={url}>
                      {k.replace(/^sprite_/, "")}
                    </option>
                  ))}
                  {sp.sprite && !sprites.some(([, u]) => u === sp.sprite) && <option value={sp.sprite}>(custom URL)</option>}
                </Pick>
                {onGenerateSprite && (
                  <Button variant="outline" size="icon" onClick={() => onGenerateSprite(id)} aria-label={`Generate a sprite for ${sp.name} with AI`} title="Generate a sprite with AI">
                    <Sparkles />
                  </Button>
                )}
                </div>
              )}
            </Field>
            <Button
              className="justify-self-end @md:col-span-2"
              variant="ghost"
              size="sm"
              aria-label={`Delete speaker ${sp.name}`}
              onClick={() =>
                confirm({
                  title: `Delete ${sp.name}?`,
                  action: "Delete speaker", destructive: true,
                  body: usage(id) ? `${usage(id)} line(s) use this speaker and will become narration.` : "No line uses this speaker.",
                  run: () => update((s) => deleteSpeaker(s, id)),
                })
              }
            >
              <Trash2 /> Delete speaker
            </Button>
          </div>
        ))}
      </Section>
    </div>
  );
}

