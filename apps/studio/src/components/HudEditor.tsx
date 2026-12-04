import { Plus, Trash2 } from "lucide-react";
import { MAX_HUD_BARS } from "@grimoire/engine";
import type { Story } from "@grimoire/engine";
import { useState } from "react";
import { Button } from "./ui/button";
import { CommitInput, Empty, Field, Pick, Section } from "./kit";
import type { Update } from "./kit";
import { editBar, hudOf, newBar, numberVars, withHud } from "../lib/hudEdit";

/** Status bars (meta.hud): label, a number variable, the most, and a colour. Shown in the preview and the player. */
export function HudEditor({ story, update }: { story: Story; update: Update }) {
  const bars = hudOf(story);
  const names = numberVars(story);
  const add = newBar(story);
  const [refusal, setRefusal] = useState("");
  const change = (i: number, patch: Parameters<typeof editBar>[2], key: string): string | void => {
    const r = editBar(bars, i, patch);
    if (!r.ok) {
      setRefusal(r.message);
      return r.message;
    }
    setRefusal("");
    update((s) => withHud(s, r.hud), `hud:${i}:${key}`, "Change status bars");
  };
  return (
    <Section
      title="Status bars"
      action={
        <Button size="sm" variant="outline" disabled={!add} aria-describedby={add ? undefined : names.length === 0 ? "hud-no-var" : "hud-max"} onClick={() => add && update((s) => withHud(s, [...hudOf(s), add]), undefined, "Add status bar")}>
          <Plus /> Add bar
        </Button>
      }
    >
      <p className="text-sm text-muted-foreground">Bars that show a number variable, such as health or courage. They appear on top of the story.</p>
      {names.length === 0 && (
        <div id="hud-no-var">
          <Empty>Add a number variable on the Variables tab first. A bar needs one to show.</Empty>
        </div>
      )}
      {names.length > 0 && bars.length === 0 && <Empty>No bars yet. Press “Add bar”.</Empty>}
      {bars.length >= MAX_HUD_BARS && <p id="hud-max" className="text-xs text-muted-foreground">That is the most: {MAX_HUD_BARS} bars.</p>}
      <ul className="grid gap-3">
        {bars.map((b, i) => (
          <li key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_6rem_auto_auto]">
            <Field label="Label">{(id) => <CommitInput id={id} maxLength={24} value={b.label} onCommit={(v) => change(i, { label: v.trim() || b.label }, "label")} />}</Field>
            <Field label="Variable">
              {(id) => (
                <Pick id={id} value={b.var} onChange={(e) => change(i, { var: e.target.value }, "var")}>
                  {!names.includes(b.var) && <option value={b.var}>{b.var} (not a number)</option>}
                  {names.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Pick>
              )}
            </Field>
            <Field label="Most">{(id) => <CommitInput id={id} value={String(b.max)} onCommit={(v) => change(i, { max: Number(v) }, "max")} />}</Field>
            <Field label="Colour">
              {(id) => <input id={id} type="color" data-touch-target aria-label={`Bar ${i + 1} colour`} className="h-8 w-10 cursor-pointer rounded border bg-transparent p-0.5" value={b.color ?? "#e0b84a"} onChange={(e) => change(i, { color: e.target.value.toLowerCase() }, "color")} />}
            </Field>
            <Button size="icon" variant="ghost" aria-label={`Remove bar ${b.label}`} onClick={() => update((s) => withHud(s, hudOf(s).filter((_, j) => j !== i)), undefined, "Remove status bar")}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      {refusal && (
        <p role="alert" className="text-sm text-destructive">
          Not changed. {refusal}
        </p>
      )}
    </Section>
  );
}
