import { useId, useState } from "react";
import { trackUndoToast } from "../lib/undoToasts";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, MoreHorizontal, Play, Plus, Sparkles, Star, Trash2, X } from "lucide-react";
import type { Choice, Condition, Effect, Id, Node, Scalar, Story } from "@grimoire/engine";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { Counter, CommitInput, Empty, Field, Pick, Section } from "./kit";
import { SnippetMenu } from "./SnippetMenu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { SceneDropdownItems } from "./SceneActions";
import type { SceneAction } from "./SceneActions";
import type { SnippetId } from "../lib/snippets";
import type { Update } from "./kit";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { LIMITS } from "../lib/limits";
import { slugId } from "../lib/ids";
import { addNode, declareMissing, defaultVar, exitTypeOf, incomingLinks, renameNode, setExit, updateNode } from "../lib/ops";
import type { ExitType } from "../lib/ops";
import { hasGuidance } from "../lib/guidance";

/** fx names the player ships with. Other names (used by templates) are kept as chips. */
const BUILTIN_FX = ["glitch", "flicker", "shake"];
const OPS = ["==", "!=", ">", ">=", "<", "<="] as const;
type Op = (typeof OPS)[number];

interface Props {
  story: Story;
  id: Id;
  update: Update;
  onSelect: (id: Id) => void;
  onPlayFrom: (id: Id) => void;
  /** This scene's actions, built once in the Editor (shared with the right-click menu). */
  actions: SceneAction[];
  /** Opens AI art generation; the new backdrop is set on this scene. */
  onGenerateBackdrop?: () => void;
  /** Inserts a ready-made structure after this scene. */
  onSnippet?: (id: SnippetId) => void;
}

const imageKeys = (s: Story): string[] => Object.keys(s.assets?.images ?? {}).filter((k) => !k.startsWith("sprite_"));

/** A scalar input shaped by the variable's declared type. */
function ValueInput({ story, name, value, onChange, label }: { story: Story; name: Id; value: Scalar; onChange: (v: Scalar) => void; label: string }) {
  const type = story.variables[name]?.type ?? (typeof value as "number" | "boolean" | "string");
  if (type === "boolean") {
    return (
      <Pick aria-label={label} value={String(value === true)} onChange={(e) => onChange(e.target.value === "true")}>
        <option value="true">true</option>
        <option value="false">false</option>
      </Pick>
    );
  }
  if (type === "number") {
    return <Input aria-label={label} type="number" value={typeof value === "number" ? value : 0} onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))} />;
  }
  return <Input aria-label={label} value={String(value)} maxLength={LIMITS.name} onChange={(e) => onChange(e.target.value)} />;
}

const coerce = (story: Story, name: Id, v: Scalar): Scalar => {
  const t = story.variables[name]?.type;
  if (!t || typeof v === t) return v;
  return defaultVar(t).initial;
};

function VarName({ value, onCommit, label }: { value: string; onCommit: (v: string) => void; label: string }) {
  return <CommitInput aria-label={label} list="studio-vars" validate="id" value={value} maxLength={LIMITS.name} placeholder="variable" onCommit={(v) => void onCommit(v)} />;
}

function EffectRow({ story, e, onChange, onRemove, n }: { story: Story; e: Effect; onChange: (e: Effect) => void; onRemove: () => void; n: string }) {
  return (
    <div className="grid grid-cols-[84px_1fr_auto] items-start gap-2 @sm:grid-cols-[84px_1fr_1fr_auto] [&>*:nth-child(3)]:col-span-2 @sm:[&>*:nth-child(3)]:col-span-1">
      <Pick aria-label={`${n} operation`} value={e.op} onChange={(ev) => onChange({ ...e, op: ev.target.value as Effect["op"] })}>
        <option value="set">set</option>
        <option value="add">add</option>
      </Pick>
      <VarName label={`${n} variable`} value={e.var} onCommit={(v) => onChange({ ...e, var: v, value: coerce(story, v, e.value) })} />
      <ValueInput story={story} name={e.var} value={e.value} label={`${n} value`} onChange={(v) => onChange({ ...e, value: v })} />
      <Button variant="ghost" size="icon" aria-label={`Remove ${n}`} onClick={onRemove}>
        <X />
      </Button>
    </div>
  );
}

function isSimple(c: Condition): c is Extract<Condition, { var: Id }> {
  return "var" in c;
}

function ConditionRow({ story, c, onChange, onRemove, n }: { story: Story; c: Condition; onChange: (c: Condition) => void; onRemove: () => void; n: string }) {
  if (!isSimple(c)) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border border-dashed p-2 text-xs text-muted-foreground">
        <span>Complex condition (all/any/not). Kept as is; the form edits simple ones.</span>
        <Button variant="ghost" size="sm" onClick={onRemove}>
          Remove
        </Button>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[1fr_72px_auto] items-start gap-2 @sm:grid-cols-[auto_1fr_72px_1fr_auto] [&>span:first-child]:col-span-3 @sm:[&>span:first-child]:col-span-1">
      <span className="pt-2 text-xs text-muted-foreground">Only if</span>
      <VarName label={`${n} condition variable`} value={c.var} onCommit={(v) => onChange({ ...c, var: v, value: coerce(story, v, c.value) })} />
      <Pick aria-label={`${n} condition operator`} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as Op })}>
        {OPS.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </Pick>
      <ValueInput story={story} name={c.var} value={c.value} label={`${n} condition value`} onChange={(v) => onChange({ ...c, value: v })} />
      <Button variant="ghost" size="icon" aria-label={`Remove ${n} condition`} onClick={onRemove}>
        <X />
      </Button>
    </div>
  );
}

export function SceneEditor({ story, id, update, onSelect, onPlayFrom, actions, onGenerateBackdrop, onSnippet }: Props) {
  const [naming, setNaming] = useState<{ apply: (id: Id) => void } | null>(null);
  const [newName, setNewName] = useState("new_scene");
  const hintId = useId();
  const node = story.nodes[id];
  if (!node) return <Empty>Pick a scene on the left, or add one.</Empty>;
  const ids = Object.keys(story.nodes);
  const isStart = story.meta.start === id;
  const speakers = Object.entries(story.speakers ?? {});
  const patch = (f: (n: Node) => Node, key?: string) => update((s) => declareMissing(updateNode(s, id, f)), key ? `${id}:${key}` : undefined);
  const exit = exitTypeOf(node);

  const otherTarget = (): Id => ids.find((x) => x !== id) ?? id;
  const setChoice = (i: number, f: (c: Choice) => Choice, key?: string) =>
    patch((n) => ({ ...n, choices: n.choices?.map((c, j) => (j === i ? f(c) : c)) }), key);

  // "+ New scene…" asks for a name first; `apply` receives the id that was created.
  const askForScene = (apply: (id: Id) => void): void => {
    setNewName("new_scene");
    setNaming({ apply });
  };
  const createScene = (): void => {
    const wanted = slugId(newName, "scene");
    const r = addNode(story, wanted);
    if (!r.ok) return void toast.error(r.message);
    update(() => r.value.story, undefined, "add scene");
    naming?.apply(r.value.id);
    setNaming(null);
  };

  const rename = (to: string): string | void => {
    const r = renameNode(story, id, to);
    if (!r.ok) return r.message;
    update(() => r.value);
    onSelect(to);
  };

  const fx = node.scene?.fx ?? [];
  const setScene = (patchScene: Partial<NonNullable<Node["scene"]>>) =>
    patch((n) => {
      const scene = { ...(n.scene ?? {}), ...patchScene };
      for (const k of Object.keys(scene) as Array<keyof typeof scene>) {
        const v = scene[k];
        if (v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) delete scene[k];
      }
      const { scene: _old, ...rest } = n;
      return Object.keys(scene).length ? { ...rest, scene } : rest;
    });
  const toggleFx = (name: string) => setScene({ fx: fx.includes(name) ? fx.filter((x) => x !== name) : [...fx, name] });

  // After a delete the clicked button is gone: put focus on the nearest field left, once React has drawn it.
  // Only inside this scene's own editor: after a switch of scene the same label belongs to another scene.
  const focusField = (label: string) => setTimeout(() => document.querySelector<HTMLElement>(`[data-scene="${id}"] [aria-label="${label}"]`)?.focus(), 60);
  const deleteLine = (i: number) => {
    const gone = node.lines[i];
    if (!gone) return;
    patch((n) => ({ ...n, lines: n.lines.filter((_, j) => j !== i) }));
    toast(`Deleted line ${i + 1}.`, {
      id: trackUndoToast(),
      action: {
        label: "Undo",
        onClick: () => {
          // Ctrl+Z may already have brought the line back (same object): then there is nothing to add.
          patch((n) => (n.lines.includes(gone) ? n : { ...n, lines: [...n.lines.slice(0, i), gone, ...n.lines.slice(i)] }));
          focusField(`Line ${i + 1} text`);
        },
      },
    });
    focusField(`Line ${Math.min(i, node.lines.length - 2) + 1} text`);
  };
  const deleteChoice = (i: number) => {
    const gone = node.choices?.[i];
    if (!gone) return;
    patch((n) => ({ ...n, choices: n.choices?.filter((_, j) => j !== i) }));
    // Nothing else may lead to the scene this choice went to; say so, so the new error in Check has an explanation.
    const orphaned = gone.go !== story.meta.start && story.nodes[gone.go] !== undefined && incomingLinks(story, gone.go).length === 1;
    toast(`Deleted choice ${i + 1}.${orphaned ? ` Nothing else leads to “${gone.go}” now.` : ""}`, {
      id: trackUndoToast(),
      action: {
        label: "Undo",
        onClick: () => {
          // Not when Ctrl+Z already restored it, nor when the scene no longer asks the player to choose.
          patch((n) => (n.choices?.includes(gone) || n.next || n.ending ? n : { ...n, choices: [...(n.choices ?? []).slice(0, i), gone, ...(n.choices ?? []).slice(i)] }));
          focusField(`Choice ${i + 1} text`);
        },
      },
    });
    focusField(`Choice ${Math.min(i, (node.choices?.length ?? 1) - 2) + 1} text`);
  };

  const musicKeys = Object.keys(story.assets?.music ?? {});
  const sfxKeys = Object.keys(story.assets?.sfx ?? {});

  return (
    // A container: on a phone pane (under 24rem) every row stacks instead of squeezing.
    <div className="@container grid gap-4" data-scene={id}>
      <div className="grid gap-1.5">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <Field
          label="Scene id"
          className="w-full @sm:w-64"
          aside={
            isStart && (
              <Badge variant="secondary" className="gap-1">
                <Star className="size-3" aria-hidden /> Start scene
              </Badge>
            )
          }
        >
          {(fid) => <CommitInput id={fid} validate="id" value={id} maxLength={LIMITS.name} onCommit={rename} />}
        </Field>
        <div className="grid w-full grid-cols-[1fr_1fr_auto] gap-2 @sm:flex @sm:w-auto">
          <Button variant="outline" className="min-w-0" onClick={() => onPlayFrom(id)}>
            <Play /> <span className="@sm:hidden">Play from here</span><span className="hidden @sm:inline">Play from this scene</span>
          </Button>
          {onSnippet && <SnippetMenu at={id} onSnippet={onSnippet} label="Insert" size="default" />}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="More scene actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <SceneDropdownItems items={actions.filter((x) => x.key !== "play")} />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Renaming rewrites every link to this scene.</p>
      </div>

      <Section
        title="Lines"
        action={
          <Button size="sm" variant="outline" onClick={() => patch((n) => ({ ...n, lines: [...n.lines, { text: "" }] }))}>
            <Plus /> Add line
          </Button>
        }
      >
        {node.lines.length === 0 && <Empty>No lines yet. Add one to start the scene.</Empty>}
        {node.lines.map((line, i) => (
          <div key={i} className="grid grid-cols-1 items-start gap-2 @sm:grid-cols-[1fr_auto] xl:grid-cols-[180px_1fr_auto]">
            <Pick
              className="@sm:col-span-2 xl:col-span-1"
              aria-label={`Line ${i + 1} speaker`}
              title={line.speaker ? (story.speakers?.[line.speaker]?.name ?? line.speaker) : "Narrator"}
              value={line.speaker ?? ""}
              onChange={(e) =>
                patch((n) => ({
                  ...n,
                  lines: n.lines.map((l, j) => {
                    if (j !== i) return l;
                    const { speaker: _s, ...rest } = l;
                    return e.target.value ? { ...rest, speaker: e.target.value } : rest;
                  }),
                }))
              }
            >
              <option value="">Narrator</option>
              {speakers.map(([sid, sp]) => (
                <option key={sid} value={sid}>
                  {sp.name}
                </option>
              ))}
              {line.speaker && !story.speakers?.[line.speaker] && <option value={line.speaker}>{line.speaker} (missing)</option>}
            </Pick>
            <div className="grid gap-1">
              <Textarea
                aria-label={`Line ${i + 1} text`}
                rows={2}
                maxLength={LIMITS.lineText}
                value={line.text}
                onChange={(e) => patch((n) => ({ ...n, lines: n.lines.map((l, j) => (j === i ? { ...l, text: e.target.value } : l)) }), `line${i}`)}
              />
              <div className="flex items-center justify-end gap-2">
                {(hasGuidance(line.text) || hasGuidance(line.speaker ? story.speakers?.[line.speaker]?.name : undefined)) && <span className="mr-auto text-xs text-warning">Replace the [guidance] with your words.</span>}
                <Counter value={line.text} max={LIMITS.lineText} />
              </div>
            </div>
            <div className="flex flex-col gap-1 justify-self-end @sm:justify-self-auto">
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label={`Move line ${i + 1} up`} disabled={i === 0} onClick={() => patch((n) => ({ ...n, lines: swap(n.lines, i, i - 1) }))}>
                  <ArrowUp />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Move line ${i + 1} down`} disabled={i === node.lines.length - 1} onClick={() => patch((n) => ({ ...n, lines: swap(n.lines, i, i + 1) }))}>
                  <ArrowDown />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Delete line ${i + 1}`} disabled={node.lines.length === 1} aria-describedby={node.lines.length === 1 ? `${hintId}-line` : undefined} onClick={() => deleteLine(i)}>
                  <Trash2 />
                </Button>
              </div>
            </div>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">Tip: write {"{variable}"} in a line to show a variable's value.</p>
        {node.lines.length === 1 && (
          <p id={`${hintId}-line`} className="text-xs text-muted-foreground">
            A scene needs at least one line, so Delete line is off. Add another line first.
          </p>
        )}
      </Section>

      <Section title="Look and sound">
        <div className="grid grid-cols-1 items-start gap-3 @sm:grid-cols-3">
          <Field label="Backdrop">
            {(fid) => (
                <Pick id={fid} value={node.scene?.image ?? ""} onChange={(e) => setScene({ image: e.target.value })}>
                  <option value="">None</option>
                  {imageKeys(story).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                  {node.scene?.image && !imageKeys(story).includes(node.scene.image) && <option value={node.scene.image}>{node.scene.image} (missing)</option>}
                </Pick>
            )}
          </Field>
          <Field label="Music">
            {(fid) => (
              <Pick id={fid} value={node.scene?.music ?? ""} onChange={(e) => setScene({ music: e.target.value })}>
                <option value="">None</option>
                {musicKeys.map((k) => (
                  <option key={k}>{k}</option>
                ))}
                {node.scene?.music && !musicKeys.includes(node.scene.music) && <option value={node.scene.music}>{node.scene.music} (missing)</option>}
              </Pick>
            )}
          </Field>
          <Field label="Sound effect">
            {(fid) => (
              <Pick id={fid} value={node.scene?.sfx ?? ""} onChange={(e) => setScene({ sfx: e.target.value })}>
                <option value="">None</option>
                {sfxKeys.map((k) => (
                  <option key={k}>{k}</option>
                ))}
                {node.scene?.sfx && !sfxKeys.includes(node.scene.sfx) && <option value={node.scene.sfx}>{node.scene.sfx} (missing)</option>}
              </Pick>
            )}
          </Field>
        </div>
        {onGenerateBackdrop && (
          <Button variant="outline" size="sm" className="w-fit" onClick={onGenerateBackdrop} aria-label="Generate a backdrop with AI">
            <Sparkles /> Generate a backdrop with AI
          </Button>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Effects</span>
          <ToggleGroup type="multiple" variant="outline" size="sm" className="flex-wrap" aria-label="Effects" value={fx.filter((f) => BUILTIN_FX.includes(f))} onValueChange={(v) => setScene({ fx: [...v, ...fx.filter((f) => !BUILTIN_FX.includes(f))] })}>
            {BUILTIN_FX.map((f) => (
              <ToggleGroupItem key={f} value={f}>
                {f}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {fx
            .filter((f) => !BUILTIN_FX.includes(f))
            .map((f) => (
              <Button key={f} size="sm" variant="secondary" aria-label={`Remove effect ${f}`} title="Used by an imported app's stylesheet. The Studio preview does not draw it." onClick={() => toggleFx(f)}>
                {f} <X />
              </Button>
            ))}
        </div>
      </Section>

      <Section title="What happens next">
        <ToggleGroup type="single" variant="outline" className="w-full flex-col @sm:w-fit @sm:flex-row [&>*]:w-full @sm:[&>*]:w-auto" value={exit} aria-label="Exit type" onValueChange={(t) => t && t !== exit && patch((n) => setExit(n, t as ExitType, otherTarget()))}>
          <ToggleGroupItem value="choices">Player chooses</ToggleGroupItem>
          <ToggleGroupItem value="next">Go to next scene</ToggleGroupItem>
          <ToggleGroupItem value="ending">The story ends</ToggleGroupItem>
        </ToggleGroup>

        {exit === "next" && (
          <Field label="Next scene">
            {(fid) => <TargetSelect id={fid} story={story} value={node.next ?? ""} onChange={(v) => patch((n) => ({ ...n, next: v }))} onNew={askForScene} />}
          </Field>
        )}

        {exit === "ending" && node.ending && (
          <div className="grid grid-cols-1 gap-3 @sm:grid-cols-[1fr_180px]">
            <Field label="Ending title">
              {(fid) => (
                <Input id={fid} value={node.ending?.title ?? ""} maxLength={LIMITS.name} onChange={(e) => patch((n) => ({ ...n, ending: { ...(n.ending ?? { title: "" }), title: e.target.value } }), "ending")} />
              )}
            </Field>
            <Field label="Kind">
              {(fid) => (
                <Pick id={fid} value={node.ending?.kind ?? "neutral"} onChange={(e) => patch((n) => ({ ...n, ending: { ...(n.ending ?? { title: "" }), kind: e.target.value as "good" } }))}>
                  {["good", "bad", "neutral", "secret"].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </Pick>
              )}
            </Field>
          </div>
        )}

        {exit === "choices" && (
          <div className="grid gap-3">
            {(node.choices ?? []).map((c, i) => {
              const n = `Choice ${i + 1}`;
              return (
                <div key={i} className="grid gap-2 rounded-md border bg-background/40 p-3">
                  <div className="grid grid-cols-[1fr_auto] items-start gap-2 @sm:grid-cols-[1fr_200px_auto] [&>*:nth-child(2)]:col-span-2 [&>*:nth-child(2)]:row-start-2 @sm:[&>*:nth-child(2)]:col-span-1 @sm:[&>*:nth-child(2)]:row-start-auto">
                    <div className="grid gap-1">
                      <Input aria-label={`${n} text`} maxLength={LIMITS.choiceText} value={c.text} onChange={(e) => setChoice(i, (x) => ({ ...x, text: e.target.value }), `choice${i}`)} />
                      <div className="text-right">
                        <Counter value={c.text} max={LIMITS.choiceText} />
                      </div>
                    </div>
                    <TargetSelect label={`${n} target`} story={story} value={c.go} onChange={(v) => setChoice(i, (x) => ({ ...x, go: v }))} onNew={askForScene} />
                    <Button variant="ghost" size="icon" aria-label={`Delete ${n}`} disabled={(node.choices?.length ?? 0) <= 1} aria-describedby={(node.choices?.length ?? 0) <= 1 ? `${hintId}-choice` : undefined} onClick={() => deleteChoice(i)}>
                      <Trash2 />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      id={`cond-${i}`}
                      checked={c.if !== undefined}
                      aria-label={`${n} has a condition`}
                      onCheckedChange={(on) =>
                        setChoice(i, (x) => {
                          if (on) return { ...x, if: { var: "", op: "==", value: 0 } };
                          const { if: _i, ...rest } = x;
                          return rest;
                        })
                      }
                    />
                    <Label htmlFor={`cond-${i}`} className="text-xs text-muted-foreground">
                      Only show when a variable matches
                    </Label>
                  </div>
                  {c.if && (
                    <ConditionRow
                      story={story}
                      n={n}
                      c={c.if}
                      onChange={(cc) => setChoice(i, (x) => ({ ...x, if: cc }))}
                      onRemove={() =>
                        setChoice(i, (x) => {
                          const { if: _i, ...rest } = x;
                          return rest;
                        })
                      }
                    />
                  )}
                  {(c.effects ?? []).map((e, k) => (
                    <EffectRow
                      key={k}
                      story={story}
                      n={`${n} effect ${k + 1}`}
                      e={e}
                      onChange={(ne) => setChoice(i, (x) => ({ ...x, effects: x.effects?.map((y, j) => (j === k ? ne : y)) }), `eff${i}_${k}`)}
                      onRemove={() =>
                        setChoice(i, (x) => {
                          const rest = (x.effects ?? []).filter((_, j) => j !== k);
                          const { effects: _e, ...nox } = x;
                          return rest.length ? { ...nox, effects: rest } : nox;
                        })
                      }
                    />
                  ))}
                  <div>
                    <Button variant="ghost" size="sm" onClick={() => setChoice(i, (x) => ({ ...x, effects: [...(x.effects ?? []), { op: "set", var: "", value: 0 }] }))}>
                      <Plus /> Add effect
                    </Button>
                  </div>
                </div>
              );
            })}
            <div>
              <Button variant="outline" size="sm" onClick={() => patch((nn) => ({ ...nn, choices: [...(nn.choices ?? []), { text: "", go: otherTarget() }] }))}>
                <Plus /> Add choice
              </Button>
            </div>
            {(node.choices?.length ?? 0) <= 1 && (
              <p id={`${hintId}-choice`} className="text-xs text-muted-foreground">
                A scene where the player chooses needs at least one choice, so Delete choice is off. To remove the last one, pick another exit above.
              </p>
            )}
          </div>
        )}
      </Section>

      <Dialog open={naming !== null} onOpenChange={(o) => !o && setNaming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Name the new scene</DialogTitle>
            <DialogDescription>Short and lowercase, like "cellar" or "good_ending". You can rename it later and links follow.</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            aria-label="New scene name"
            value={newName}
            maxLength={LIMITS.name}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && createScene()}
          />
          <DialogFooter>
            <Button onClick={createScene}>Create scene</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function swap<T>(a: T[], i: number, j: number): T[] {
  const out = [...a];
  const t = out[i] as T;
  out[i] = out[j] as T;
  out[j] = t;
  return out;
}

const NEW = "__new__";

function TargetSelect({ story, value, onChange, onNew, label, id }: { story: Story; value: Id; onChange: (v: Id) => void; onNew: (apply: (id: Id) => void) => void; label?: string; id?: string }) {
  const ids = Object.keys(story.nodes);
  return (
    <Pick
      id={id}
      aria-label={label}
      value={value}
      onChange={(e) => {
        if (e.target.value === NEW) {
          onNew(onChange);
        } else onChange(e.target.value);
      }}
    >
      {!ids.includes(value) && <option value={value}>{value === "" ? "Choose a scene…" : `${value} (missing)`}</option>}
      {ids.map((k) => (
        <option key={k}>{k}</option>
      ))}
      <option value={NEW}>+ New scene…</option>
    </Pick>
  );
}
