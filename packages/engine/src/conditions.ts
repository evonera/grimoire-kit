import type { Condition, CompareOp, VarMap } from "./types.ts";

/**
 * Evaluate a condition against the current variable map.
 * An unknown variable compares false (E004 catches this at validation time).
 * Ordering operators (> >= < <=) apply to numbers; for other type mixes they
 * are false. Equality works for any scalar.
 */
export function evaluate(condition: Condition, vars: VarMap): boolean {
  if ("not" in condition) {
    return !evaluate(condition.not, vars);
  }
  if ("all" in condition) {
    return condition.all.every((c) => evaluate(c, vars));
  }
  if ("any" in condition) {
    return condition.any.some((c) => evaluate(c, vars));
  }
  const current = vars[condition.var];
  if (current === undefined) return false;
  const target = condition.value;
  switch (condition.op) {
    case "==":
      return current === target;
    case "!=":
      return current !== target;
    case ">":
    case ">=":
    case "<":
    case "<=": {
      if (typeof current !== "number" || typeof target !== "number") return false;
      return compare(current, target, condition.op);
    }
  }
}

function compare(a: number, b: number, op: CompareOp): boolean {
  switch (op) {
    case ">":
      return a > b;
    case ">=":
      return a >= b;
    case "<":
      return a < b;
    case "<=":
      return a <= b;
    default:
      return false;
  }
}
