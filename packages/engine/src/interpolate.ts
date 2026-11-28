import type { VarMap } from "./types.ts";

/**
 * Replace {varName} tokens in text with their current variable values.
 * Unknown variables are left as-is (E004 catches missing vars at validate time).
 */
export function interpolate(text: string, vars: VarMap): string {
  return text.replace(/\{([a-z][a-z0-9_]*)\}/g, (match, name) => {
    const val = vars[name];
    if (val === undefined) return match;
    return String(val);
  });
}
