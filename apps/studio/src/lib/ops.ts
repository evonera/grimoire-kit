/**
 * Pure, immutable edits on a Story. Every function returns a new Story (or a
 * Result) and never mutates its input, so undo is a stack of references.
 */
import type { Choice, Condition, Effect, Id, Node, Scalar, Story, VariableDef } from "@grimoire/engine";
import { isId, uniqueId } from "./ids.ts";
import { LIMITS } from "./limits.ts";

export type Result<T> = { ok: true; value: T } | { ok: false; message: string };

// ─── Starter story (same content as tools/create-app.mjs) ────────────────────

export function blankStory(title = "Untitled story"): Story {
  return {
    meta: { title, author: "You", description: "A starter story: an opening, one choice, two endings.", version: 1, start: "start" },
    variables: {},
    nodes: {
      start: { lines: [{ text: "You walk until the road splits in two." }], next: "fork" },
      fork: {
        lines: [{ text: "Which way?" }],
        choices: [
          { text: "Go left", go: "left" },
          { text: "Go right", go: "right" },
        ],
      },
      left: { lines: [{ text: "The left path leads home." }], ending: { title: "The way home", kind: "good" } },
      right: { lines: [{ text: "The right path leads nowhere." }], ending: { title: "Lost in the dark", kind: "bad" } },
    },
  };
}

// ─── Links ───────────────────────────────────────────────────────────────────

export interface Link {
  from: Id;
  kind: "next" | "choice";
  /** Choice index when kind is "choice". */
  index?: number;
}

export function incomingLinks(story: Story, target: Id): Link[] {
  const out: Link[] = [];
  for (const [from, node] of Object.entries(story.nodes)) {
    if (node.next === target) out.push({ from, kind: "next" });
    node.choices?.forEach((c, index) => {
      if (c.go === target) out.push({ from, kind: "choice", index });
    });
  }
  return out;
}

// ─── Nodes ───────────────────────────────────────────────────────────────────

export function renameNode(story: Story, from: Id, to: Id): Result<Story> {
  if (!(from in story.nodes)) return { ok: false, message: `Scene "${from}" does not exist.` };
  if (from === to) return { ok: true, value: story };
  if (!isId(to)) return { ok: false, message: "Use lowercase letters, digits and underscores, starting with a letter." };
  if (to.length > LIMITS.name) return { ok: false, message: `At most ${LIMITS.name} characters.` };
  if (to in story.nodes) return { ok: false, message: `A scene named "${to}" already exists.` };
  const swap = (id: Id): Id => (id === from ? to : id);
  const nodes: Record<Id, Node> = {};
  for (const [id, node] of Object.entries(story.nodes)) {
    const n: Node = { ...node };
    if (n.next !== undefined) n.next = swap(n.next);
    if (n.choices) n.choices = n.choices.map((c) => ({ ...c, go: swap(c.go) }));
    nodes[swap(id)] = n;
  }
  return { ok: true, value: { ...story, meta: { ...story.meta, start: swap(story.meta.start) }, nodes } };
}

export function addNode(story: Story, wanted: Id = "new_scene"): Result<{ story: Story; id: Id }> {
  if (Object.keys(story.nodes).length >= LIMITS.scenes) return { ok: false, message: `A story can have at most ${LIMITS.scenes} scenes.` };
  const id = uniqueId(isId(wanted) ? wanted : "new_scene", Object.keys(story.nodes));
  const node: Node = { lines: [{ text: "Write what happens here." }], ending: { title: "The end", kind: "neutral" } };
  return { ok: true, value: { story: { ...story, nodes: { ...story.nodes, [id]: node } }, id } };
}

/** Delete a scene. Links that pointed at it are left dangling so the validator flags them. */
export function deleteNode(story: Story, id: Id): Result<Story> {
  const ids = Object.keys(story.nodes);
  if (!(id in story.nodes)) return { ok: false, message: `Scene "${id}" does not exist.` };
  if (ids.length <= 1) return { ok: false, message: "A story needs at least one scene." };
  const nodes = { ...story.nodes };
  delete nodes[id];
  const start = story.meta.start === id ? (Object.keys(nodes)[0] as Id) : story.meta.start;
  return { ok: true, value: { ...story, meta: { ...story.meta, start }, nodes } };
}

export function updateNode(story: Story, id: Id, patch: (n: Node) => Node): Story {
  const node = story.nodes[id];
  if (!node) return story;
  return { ...story, nodes: { ...story.nodes, [id]: patch(node) } };
}

export type ExitType = "choices" | "next" | "ending";

export function exitTypeOf(node: Node): ExitType {
  return node.choices ? "choices" : node.ending ? "ending" : "next";
}

/** Switch a scene's exit. `target` is the default destination for new links. */
export function setExit(node: Node, type: ExitType, target: Id): Node {
  const { choices: _c, next: _n, ending: _e, ...rest } = node;
  if (type === "choices") return { ...rest, choices: [{ text: "Continue", go: target }] };
  if (type === "next") return { ...rest, next: target };
  return { ...rest, ending: { title: "The end", kind: "neutral" } };
}

export function moveNodeStart(story: Story, id: Id): Story {
  return id in story.nodes ? { ...story, meta: { ...story.meta, start: id } } : story;
}

// ─── Speakers and assets ─────────────────────────────────────────────────────

export function mapNodes(story: Story, f: (n: Node) => Node): Story {
  const nodes: Record<Id, Node> = {};
  for (const [id, n] of Object.entries(story.nodes)) nodes[id] = f(n);
  return { ...story, nodes };
}

export function renameSpeaker(story: Story, from: Id, to: Id): Result<Story> {
  const sp = story.speakers ?? {};
  if (!(from in sp)) return { ok: false, message: "No such speaker." };
  if (from === to) return { ok: true, value: story };
  if (!isId(to)) return { ok: false, message: "Use lowercase letters, digits and underscores, starting with a letter." };
  if (to in sp) return { ok: false, message: `A speaker "${to}" already exists.` };
  const speakers: Record<Id, (typeof sp)[Id]> = {};
  for (const [k, v] of Object.entries(sp)) speakers[k === from ? to : k] = v;
  const s2 = mapNodes({ ...story, speakers }, (n) => ({ ...n, lines: n.lines.map((l) => (l.speaker === from ? { ...l, speaker: to } : l)) }));
  return { ok: true, value: s2 };
}

export function deleteSpeaker(story: Story, id: Id): Story {
  const speakers = { ...(story.speakers ?? {}) };
  delete speakers[id];
  const s2 = mapNodes(story, (n) => ({
    ...n,
    lines: n.lines.map((l) => {
      if (l.speaker !== id) return l;
      const { speaker: _s, ...rest } = l;
      return rest;
    }),
  }));
  return { ...s2, speakers };
}

export type AssetGroup = "images" | "music" | "sfx";

export function deleteAsset(story: Story, group: AssetGroup, key: Id): Story {
  const assets = { ...(story.assets ?? {}) };
  const map = { ...(assets[group] ?? {}) };
  const url = map[key];
  delete map[key];
  assets[group] = map;
  const field = group === "images" ? "image" : group;
  let out = mapNodes({ ...story, assets }, (n) => {
    if (!n.scene || n.scene[field] !== key) return n;
    const { [field]: _gone, ...scene } = n.scene;
    return { ...n, scene };
  });
  if (group === "images" && url) {
    const speakers = Object.fromEntries(
      Object.entries(out.speakers ?? {}).map(([k, v]) => {
        if (v.sprite !== url) return [k, v];
        const { sprite: _s, ...rest } = v;
        return [k, rest];
      }),
    );
    out = { ...out, speakers };
  }
  return out;
}

// ─── Variables ───────────────────────────────────────────────────────────────

function walkCondition(c: Condition, f: (v: Id, value: Scalar) => void): void {
  if ("not" in c) walkCondition(c.not, f);
  else if ("all" in c) c.all.forEach((x) => walkCondition(x, f));
  else if ("any" in c) c.any.forEach((x) => walkCondition(x, f));
  else f(c.var, c.value);
}

const TEXT_VAR_RE = /\{([a-z][a-z0-9_]*)\}/g;

/** Variables referenced by conditions, effects and `{name}` in text, with a type guess. */
export function detectVars(story: Story): Map<Id, VariableDef["type"]> {
  const found = new Map<Id, VariableDef["type"]>();
  const seen = (v: Id, value?: Scalar): void => {
    if (v === "") return; // a just-added condition or effect has no variable yet
    const t = value === undefined ? "number" : (typeof value as VariableDef["type"]);
    if (!found.has(v) || value !== undefined) found.set(v, t);
  };
  for (const node of Object.values(story.nodes)) {
    for (const l of node.lines) for (const m of l.text.matchAll(TEXT_VAR_RE)) seen(m[1] as Id);
    for (const e of node.onEnter ?? []) seen(e.var, e.value);
    for (const c of node.choices ?? []) {
      if (c.if) walkCondition(c.if, seen);
      for (const e of c.effects ?? []) seen(e.var, e.value);
    }
  }
  return found;
}

/** Remove a variable named "" (older Studio versions could create one). Returns the same story when there is none. */
export function dropEmptyVar(story: Story): Story {
  if (!("" in story.variables)) return story;
  const { "": _gone, ...variables } = story.variables;
  return { ...story, variables };
}

export function undeclaredVars(story: Story): Id[] {
  return [...detectVars(story).keys()].filter((v) => !(v in story.variables));
}

export function defaultVar(type: VariableDef["type"]): VariableDef {
  return type === "number" ? { type: "number", initial: 0 } : type === "boolean" ? { type: "boolean", initial: false } : { type: "string", initial: "" };
}

/** Declare every referenced-but-missing variable, typed from how it is used. */
export function declareMissing(story: Story): Story {
  const found = detectVars(story);
  const missing = [...found.entries()].filter(([v]) => !(v in story.variables));
  if (missing.length === 0) return story;
  const variables = { ...story.variables };
  for (const [v, t] of missing) variables[v] = defaultVar(t);
  return { ...story, variables };
}

/** Keep `initial` inside min/max and of the right type, so the variable stays valid for the engine. */
export function normalizeVar(def: VariableDef): VariableDef {
  if (def.type !== "number") return def;
  let initial = Number.isFinite(def.initial) ? def.initial : 0;
  if (def.min !== undefined && def.max !== undefined && def.min > def.max) return { ...def, max: def.min, initial: Math.max(def.min, initial) };
  if (def.min !== undefined) initial = Math.max(def.min, initial);
  if (def.max !== undefined) initial = Math.min(def.max, initial);
  return { ...def, initial };
}

// ─── Text limits ─────────────────────────────────────────────────────────────

/** Human-readable list of limit violations (empty when the story is within caps). */
export function limitProblems(story: Story): string[] {
  const out: string[] = [];
  const ids = Object.keys(story.nodes);
  if (ids.length > LIMITS.scenes) out.push(`${ids.length} scenes (limit ${LIMITS.scenes})`);
  if (story.meta.title.length > LIMITS.name) out.push(`title is over ${LIMITS.name} characters`);
  for (const [id, sp] of Object.entries(story.speakers ?? {})) if (sp.name.length > LIMITS.name) out.push(`speaker "${id}" name is over ${LIMITS.name} characters`);
  for (const id of ids) {
    const n = story.nodes[id] as Node;
    if (id.length > LIMITS.name) out.push(`scene id "${id.slice(0, 20)}…" is over ${LIMITS.name} characters`);
    n.lines.forEach((l, i) => {
      if (l.text.length > LIMITS.lineText) out.push(`scene "${id}" line ${i + 1} is over ${LIMITS.lineText} characters`);
    });
    n.choices?.forEach((c: Choice, i) => {
      if (c.text.length > LIMITS.choiceText) out.push(`scene "${id}" choice ${i + 1} is over ${LIMITS.choiceText} characters`);
    });
    if (n.ending && n.ending.title.length > LIMITS.name) out.push(`scene "${id}" ending title is over ${LIMITS.name} characters`);
  }
  return out;
}

export type { Effect };
