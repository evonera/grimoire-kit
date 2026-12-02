/** Generic status bars (`meta.hud`). Pure; the UI draws them. */
import type { HudBar, Variables } from "./types.ts";
import { isHexColour } from "./theme.ts";

export const MAX_HUD_BARS = 6;
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** Plain-words problems with a bar list. Empty means usable. */
export function hudProblems(hud: HudBar[], vars: Variables): string[] {
  const out: string[] = [];
  if (hud.length > MAX_HUD_BARS) out.push(`status bars: ${hud.length} is too many, the most is ${MAX_HUD_BARS}`);
  hud.forEach((b, i) => {
    const at = `status bar ${i + 1}${b.label ? ` "${b.label}"` : ""}`;
    if (b.label.trim() === "" || b.label.length > 24) out.push(`${at} needs a label of 1 to 24 characters`);
    const def = own(vars, b.var) ? vars[b.var] : undefined;
    if (!def) out.push(`${at} uses variable "${b.var}", which is not declared`);
    else if (def.type !== "number") out.push(`${at} uses variable "${b.var}", which is ${def.type}, not a number`);
    if (!Number.isFinite(b.max) || b.max <= 0) out.push(`${at} needs a max above zero`);
    if (b.color !== undefined && !isHexColour(b.color)) out.push(`${at} colour "${b.color}" must look like #c9a227 (six hex digits)`);
  });
  return out;
}
