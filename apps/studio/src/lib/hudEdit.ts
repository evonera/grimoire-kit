import { MAX_HUD_BARS } from "@grimoire/engine";
import type { HudBar, Story } from "@grimoire/engine";

/** Names of the story's number variables: the only ones a bar can show. */
export const numberVars = (s: Story): string[] => Object.entries(s.variables).filter(([, d]) => d.type === "number").map(([k]) => k);

export const hudOf = (s: Story): HudBar[] => s.meta.hud ?? [];

/** Put the bar list into the story. An empty list removes the field, so the story stays as it was. */
export function withHud(s: Story, hud: HudBar[]): Story {
  const { hud: _old, ...meta } = s.meta;
  return { ...s, meta: hud.length > 0 ? { ...meta, hud } : meta };
}

/** A new bar for the first number variable not yet shown (or the first one). Undefined when there are no number variables or the list is full. */
export function newBar(s: Story): HudBar | undefined {
  const vars = numberVars(s);
  const hud = hudOf(s);
  const name = vars.find((v) => !hud.some((b) => b.var === v)) ?? vars[0];
  if (!name || hud.length >= MAX_HUD_BARS) return undefined;
  const def = s.variables[name];
  const max = def && def.type === "number" && def.max !== undefined && def.max > 0 ? def.max : 10;
  return { label: name.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()).slice(0, 24), var: name, max };
}

/** Change one bar. A bad max is refused with a plain message. */
export function editBar(hud: HudBar[], i: number, patch: Partial<HudBar> & { color?: string | undefined }): { ok: true; hud: HudBar[] } | { ok: false; message: string } {
  const cur = hud[i];
  if (!cur) return { ok: false, message: "That bar is gone." };
  const next: HudBar = { ...cur, ...patch };
  if (patch.color === "" ) delete next.color;
  if (!Number.isFinite(next.max) || next.max <= 0) return { ok: false, message: "The most must be a number above zero." };
  if (next.label.length > 24) return { ok: false, message: "The label can have at most 24 characters." };
  return { ok: true, hud: hud.map((b, j) => (j === i ? next : b)) };
}

/** Delete a variable, and the status bars that show it (a bar on a missing variable is an error). */
export function withoutVariable(s: Story, name: string): Story {
  const { [name]: _gone, ...variables } = s.variables;
  return withHud({ ...s, variables }, hudOf(s).filter((b) => b.var !== name));
}
