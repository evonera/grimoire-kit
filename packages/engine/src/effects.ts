import type { Effect, Variables, VarMap, Snapshot } from "./types.ts";

/**
 * Apply one effect, returning a NEW var map (never mutating).
 * Rules:
 *  - set: value must match the declared variable type; numbers clamp to [min, max].
 *  - add: variable and value must both be numbers; result clamps to [min, max].
 *  - constants are never changed at runtime (E007 catches them at validation time).
 *  - unknown variables and type mismatches are no-ops at runtime
 *    (E004/E006/E010 catch them at validation time).
 */
export function applyEffect(
  effect: Effect,
  vars: VarMap,
  variableDefs: Variables,
): VarMap {
  const def = variableDefs[effect.var];
  if (!def) return vars;
  if (def.constant) return vars;

  if (effect.op === "set") {
    if (typeof effect.value !== def.type) return vars;
    if (def.type === "number") {
      const num = clamp(effect.value as number, def.min, def.max);
      return { ...vars, [effect.var]: num };
    }
    return { ...vars, [effect.var]: effect.value };
  }

  // add
  if (def.type !== "number" || typeof effect.value !== "number") return vars;
  const current = vars[effect.var];
  const base = typeof current === "number" ? current : (def as { initial: number }).initial;
  const num = clamp(base + effect.value, def.min, def.max);
  return { ...vars, [effect.var]: num };
}

export function applyEffects(
  effects: Effect[] | undefined,
  vars: VarMap,
  variableDefs: Variables,
): VarMap {
  if (!effects || effects.length === 0) return vars;
  let next = vars;
  for (const e of effects) {
    next = applyEffect(e, next, variableDefs);
  }
  return next;
}

function clamp(n: number, min: number | undefined, max: number | undefined): number {
  let v = n;
  if (min !== undefined && v < min) v = min;
  if (max !== undefined && v > max) v = max;
  return v;
}

/**
 * Build the initial var map from variable definitions, clamping numbers to
 * their declared range.
 */
export function initialVars(variableDefs: Variables): VarMap {
  const vars: VarMap = {};
  for (const [id, def] of Object.entries(variableDefs)) {
    if (def.type === "number") {
      vars[id] = clamp(def.initial, def.min, def.max);
    } else {
      vars[id] = def.initial;
    }
  }
  return vars;
}

/** Deep copy a var map (or full snapshot vars) so history entries are isolated. */
export function cloneVars(vars: VarMap): VarMap {
  return { ...vars };
}

export function cloneSnapshot(s: Snapshot): Snapshot {
  return {
    nodeId: s.nodeId,
    lineIndex: s.lineIndex,
    vars: { ...s.vars },
    history: s.history.map(cloneSnapshot),
    ended: s.ended,
  };
}
