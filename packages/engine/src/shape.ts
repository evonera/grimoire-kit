/**
 * Structural check for a story document of unknown shape.
 * Returns one E000 diagnostic per problem found. Pure, never throws.
 * validate() and stats() call this first so they can trust the shape after.
 */
import type { Diagnostic } from "./types.ts";

type Obj = Record<string, unknown>;

export const own = (o: object, k: string): boolean =>
  Object.prototype.hasOwnProperty.call(o, k);

const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isScalar = (v: unknown): boolean =>
  typeof v === "number" || typeof v === "boolean" || typeof v === "string";

export function shapeProblems(story: unknown): Diagnostic[] {
  const out: Diagnostic[] = [];
  const bad = (where: string, nodeId?: string): void => {
    out.push({
      code: "E000",
      severity: "error",
      message: `story is structurally malformed: ${where}`,
      nodeId,
    });
  };

  if (!isObj(story)) {
    bad("top level must be an object");
    return out;
  }
  const { meta, variables, nodes, speakers, assets } = story;
  if (!isObj(meta)) bad("meta must be an object");
  else if (meta.start !== undefined && typeof meta.start !== "string") {
    bad("meta.start must be a string");
  }
  if (isObj(meta) && meta.theme !== undefined && typeof meta.theme !== "string") {
    if (!isObj(meta.theme) || Object.values(meta.theme).some((x) => typeof x !== "string")) {
      bad("meta.theme must be a text label or an object of text fields");
    }
  }
  if (isObj(meta) && meta.hud !== undefined) {
    if (!Array.isArray(meta.hud)) bad("meta.hud must be a list of bars");
    else if (meta.hud.some((b) => !isObj(b) || typeof b.label !== "string" || typeof b.var !== "string"
      || typeof b.max !== "number" || (b.color !== undefined && typeof b.color !== "string"))) {
      bad("meta.hud has an invalid bar (each needs a text label, a text var and a number max)");
    }
  }
  if (!isObj(variables)) bad("variables must be an object");
  else {
    for (const [k, d] of Object.entries(variables)) {
      if (!isObj(d) || !["number", "boolean", "string"].includes(d.type as string)) {
        bad(`variables.${k} must be an object with a valid type`);
      }
    }
  }
  if (speakers !== undefined && !isObj(speakers)) bad("speakers must be an object");
  if (assets !== undefined) {
    if (!isObj(assets)) bad("assets must be an object");
    else {
      for (const kind of ["images", "music", "sfx"]) {
        if (assets[kind] !== undefined && !isObj(assets[kind])) {
          bad(`assets.${kind} must be an object`);
        }
      }
    }
  }
  if (!isObj(nodes)) {
    bad("nodes must be an object");
    return out;
  }

  const checkCond = (c: unknown, where: string, id: string): void => {
    if (!isObj(c)) return bad(`${where} must be an object`, id);
    if ("not" in c) return checkCond(c.not, where, id);
    for (const key of ["all", "any"]) {
      if (key in c) {
        if (!Array.isArray(c[key])) return bad(`${where}.${key} must be an array`, id);
        (c[key] as unknown[]).forEach((x) => checkCond(x, where, id));
        return;
      }
    }
    if (typeof c.var !== "string") bad(`${where}.var must be a string`, id);
    if (typeof c.op !== "string") bad(`${where}.op must be a string`, id);
    if (!isScalar(c.value)) bad(`${where}.value must be a number, boolean or string`, id);
  };
  const checkEffects = (e: unknown, where: string, id: string): void => {
    if (e === undefined) return;
    if (!Array.isArray(e)) return bad(`${where} must be an array`, id);
    for (const x of e) {
      if (!isObj(x) || typeof x.var !== "string" || !isScalar(x.value)
        || (x.op !== "set" && x.op !== "add")) {
        bad(`${where} has an invalid effect`, id);
      }
    }
  };

  for (const [id, node] of Object.entries(nodes)) {
    if (!isObj(node)) {
      bad(`nodes.${id} must be an object`, id);
      continue;
    }
    if (!Array.isArray(node.lines)) bad(`nodes.${id}.lines must be an array`, id);
    else {
      for (const l of node.lines) {
        if (!isObj(l) || typeof l.text !== "string"
          || (l.speaker !== undefined && typeof l.speaker !== "string")) {
          bad(`nodes.${id}.lines has an invalid line`, id);
        }
      }
    }
    if (node.scene !== undefined) {
      const s = node.scene;
      if (!isObj(s) || ["image", "music", "sfx"].some(
        (k) => s[k] !== undefined && typeof s[k] !== "string")) {
        bad(`nodes.${id}.scene is invalid`, id);
      }
    }
    checkEffects(node.onEnter, `nodes.${id}.onEnter`, id);
    if (node.next !== undefined && typeof node.next !== "string") {
      bad(`nodes.${id}.next must be a string`, id);
    }
    if (node.ending !== undefined && !isObj(node.ending)) {
      bad(`nodes.${id}.ending must be an object`, id);
    }
    if (node.choices !== undefined) {
      if (!Array.isArray(node.choices)) bad(`nodes.${id}.choices must be an array`, id);
      else {
        for (const c of node.choices) {
          if (!isObj(c) || typeof c.text !== "string" || typeof c.go !== "string") {
            bad(`nodes.${id}.choices has an invalid choice`, id);
            continue;
          }
          if (c.if !== undefined) checkCond(c.if, `nodes.${id}.choices.if`, id);
          checkEffects(c.effects, `nodes.${id}.choices.effects`, id);
        }
      }
    }
  }
  return out;
}
