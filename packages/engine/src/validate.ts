/**
 * Semantic validation of a story document.
 * Returns an array of Diagnostic objects; never throws for story-data errors.
 *
 * Rules implemented: E000-E013, W001-W003.
 */
import { own, shapeProblems } from "./shape.ts";
import { themeProblems } from "./theme.ts";
import { hudProblems } from "./hud.ts";
import type {
  Story,
  Node,
  Condition,
  Effect,
  Diagnostic,
  DiagnosticCode,
  Id,
  Variables,
  Assets,
} from "./types.ts";

type Diag = Diagnostic;

function err(code: DiagnosticCode, message: string, nodeId?: Id): Diag {
  return { code, severity: "error", message, nodeId };
}
function warn(code: DiagnosticCode, message: string, nodeId?: Id): Diag {
  return { code, severity: "warning", message, nodeId };
}

// ─── Reference collectors ─────────────────────────────────────────────────────

interface References {
  vars: Set<Id>;
  speakers: Set<Id>;
  images: Set<Id>;
  music: Set<Id>;
  sfx: Set<Id>;
}

function collectConditionVars(cond: Condition, refs: References): void {
  if ("not" in cond) {
    collectConditionVars(cond.not, refs);
  } else if ("all" in cond) {
    cond.all.forEach((c) => collectConditionVars(c, refs));
  } else if ("any" in cond) {
    cond.any.forEach((c) => collectConditionVars(c, refs));
  } else {
    refs.vars.add(cond.var);
  }
}

function collectEffectVars(effect: Effect, refs: References): void {
  refs.vars.add(effect.var);
}

const TEXT_VAR_RE = /\{([a-z][a-z0-9_]*)\}/g;

function collectTextVars(text: string, refs: References): void {
  for (const match of text.matchAll(TEXT_VAR_RE)) {
    if (match[1]) refs.vars.add(match[1]);
  }
}

function collectNodeRefs(nodeId: Id, node: Node, refs: References): void {
  for (const line of node.lines) {
    if (line.speaker) refs.speakers.add(line.speaker);
    collectTextVars(line.text, refs);
  }
  if (node.scene) {
    if (node.scene.image) refs.images.add(node.scene.image);
    if (node.scene.music) refs.music.add(node.scene.music);
    if (node.scene.sfx) refs.sfx.add(node.scene.sfx);
  }
  if (node.onEnter) {
    for (const e of node.onEnter) collectEffectVars(e, refs);
  }
  if (node.choices) {
    for (const c of node.choices) {
      if (c.if) collectConditionVars(c.if, refs);
      if (c.effects) for (const e of c.effects) collectEffectVars(e, refs);
    }
  }
}

// ─── Graph helpers ────────────────────────────────────────────────────────────

function successors(node: Node): Id[] {
  const out: Id[] = [];
  if (node.next !== undefined) out.push(node.next);
  if (node.choices) for (const c of node.choices) out.push(c.go);
  return out;
}

function bfsFrom(start: Id, nodes: Record<Id, Node>): Set<Id> {
  const visited = new Set<Id>();
  const queue: Id[] = [start];
  visited.add(start);
  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = nodes[id];
    if (!node) continue;
    for (const s of successors(node)) {
      if (!visited.has(s) && own(nodes, s)) {
        visited.add(s);
        queue.push(s);
      }
    }
  }
  return visited;
}

/** Returns the set of node IDs that can reach any ending. */
function canReachEnding(nodes: Record<Id, Node>): Set<Id> {
  // Build reverse graph
  const reverseEdges: Record<Id, Id[]> = {};
  for (const id of Object.keys(nodes)) reverseEdges[id] = [];
  for (const [id, node] of Object.entries(nodes)) {
    for (const s of successors(node)) {
      if (own(nodes, s)) {
        (reverseEdges[s] ??= []).push(id);
      }
    }
  }
  // Start BFS from all endings
  const reachable = new Set<Id>();
  const queue: Id[] = [];
  for (const [id, node] of Object.entries(nodes)) {
    if (node.ending) {
      reachable.add(id);
      queue.push(id);
    }
  }
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const pred of reverseEdges[id] ?? []) {
      if (!reachable.has(pred)) {
        reachable.add(pred);
        queue.push(pred);
      }
    }
  }
  return reachable;
}

// ─── Main validator ────────────────────────────────────────────────────────────

/** Accepts any JSON value. Malformed shapes yield E000 diagnostics, never exceptions. */
export function validate(input: unknown): Diagnostic[] {
  const shape = shapeProblems(input);
  if (shape.length > 0) return shape;
  const story = input as Story;
  const diags: Diag[] = [];
  const nodes = story.nodes;
  const vars = story.variables;
  const speakers = story.speakers ?? {};
  const assets: Assets = story.assets ?? {};

  // ── E011: meta.start must exist and be a node ──────────────────────────────
  const startId = story.meta?.start;
  if (!startId || !own(nodes, startId)) {
    diags.push(err("E011", `meta.start "${startId}" is missing or not a node`));
  }

  // ── E012: theme object has a bad colour, font or preset, or unreadable contrast ──
  const theme = story.meta?.theme;
  if (typeof theme === "object" && theme !== null) {
    for (const m of themeProblems(theme)) diags.push(err("E012", m));
  }

  // ── E013: a status bar names a missing or non-number variable, or has a bad max or colour ──
  if (story.meta?.hud) for (const m of hudProblems(story.meta.hud, vars)) diags.push(err("E013", m));

  // ── Collect all references for W001-W003 ───────────────────────────────────
  const refs: References = {
    vars: new Set(),
    speakers: new Set(),
    images: new Set(),
    music: new Set(),
    sfx: new Set(),
  };
  for (const [id, node] of Object.entries(nodes)) {
    collectNodeRefs(id, node, refs);
  }

  // ── Per-node checks ────────────────────────────────────────────────────────
  for (const [nodeId, node] of Object.entries(nodes)) {
    // E002: exactly one exit
    const exits = [node.choices, node.next, node.ending].filter(
      (x) => x !== undefined,
    );
    if (exits.length !== 1) {
      diags.push(err("E002", `Node has ${exits.length} exits; exactly one of choices/next/ending is required`, nodeId));
    }

    // E001: go/next targets exist
    if (node.next !== undefined && !own(nodes, node.next)) {
      diags.push(err("E001", `next target "${node.next}" does not exist`, nodeId));
    }
    if (node.choices) {
      for (const choice of node.choices) {
        if (!own(nodes, choice.go)) {
          diags.push(err("E001", `choice target "${choice.go}" does not exist`, nodeId));
        }
      }
    }

    // E009: soft-lock — choices node where every choice has an `if`
    if (node.choices && node.choices.length > 0) {
      const allConditional = node.choices.every((c) => c.if !== undefined);
      if (allConditional) {
        diags.push(err("E009", `All choices have an "if" condition — a player may be soft-locked`, nodeId));
      }
    }

    // Check effects on this node
    const allEffects: Array<{ effect: Effect; label: string }> = [];
    if (node.onEnter) {
      for (const e of node.onEnter) allEffects.push({ effect: e, label: "onEnter" });
    }
    if (node.choices) {
      for (const c of node.choices) {
        for (const e of c.effects ?? []) allEffects.push({ effect: e, label: `choice "${c.text}"` });
      }
    }

    for (const { effect, label } of allEffects) {
      const def = own(vars, effect.var) ? vars[effect.var] : undefined;
      if (!def) {
        diags.push(err("E004", `${label}: undeclared variable "${effect.var}"`, nodeId));
        continue;
      }
      // E007: set/add on constant
      if (def.constant) {
        diags.push(err("E007", `${label}: "${effect.var}" is constant`, nodeId));
      }
      if (effect.op === "add") {
        // E010: add on non-number
        if (def.type !== "number") {
          diags.push(err("E010", `${label}: add requires a number variable, got ${def.type} "${effect.var}"`, nodeId));
        } else if (typeof effect.value !== "number") {
          diags.push(err("E010", `${label}: add requires a number value`, nodeId));
        }
      }
      if (effect.op === "set") {
        // E006: type mismatch or out of range
        if (typeof effect.value !== def.type) {
          diags.push(err("E006", `${label}: set "${effect.var}" expected ${def.type}, got ${typeof effect.value}`, nodeId));
        } else if (def.type === "number") {
          const n = effect.value as number;
          const min = (def as { min?: number }).min;
          const max = (def as { max?: number }).max;
          if (min !== undefined && n < min) {
            diags.push(err("E006", `${label}: set "${effect.var}" = ${n} is below min ${min}`, nodeId));
          }
          if (max !== undefined && n > max) {
            diags.push(err("E006", `${label}: set "${effect.var}" = ${n} is above max ${max}`, nodeId));
          }
        }
      }
    }

    // Check condition variable references
    function checkCondVars(cond: Condition, context: string): void {
      if ("not" in cond) {
        checkCondVars(cond.not, context);
      } else if ("all" in cond) {
        cond.all.forEach((c) => checkCondVars(c, context));
      } else if ("any" in cond) {
        cond.any.forEach((c) => checkCondVars(c, context));
      } else {
        if (!own(vars, cond.var)) {
          diags.push(err("E004", `${context}: undeclared variable "${cond.var}"`, nodeId));
        }
      }
    }

    if (node.choices) {
      for (const c of node.choices) {
        if (c.if) checkCondVars(c.if, `choice "${c.text}" if`);
      }
    }

    // E004: speaker references in lines
    for (const line of node.lines) {
      if (line.speaker && !own(speakers, line.speaker)) {
        diags.push(err("E004", `line: undeclared speaker "${line.speaker}"`, nodeId));
      }
      // E004: text interpolation vars
      for (const match of line.text.matchAll(TEXT_VAR_RE)) {
        const v = match[1];
        if (v && !own(vars, v)) {
          diags.push(err("E004", `line text: undeclared variable "{${v}}"`, nodeId));
        }
      }
    }

    // E005: asset keys in scene
    if (node.scene) {
      const { image, music, sfx: nodeSfx } = node.scene;
      if (image && !assets.images?.[image]) {
        diags.push(err("E005", `scene.image "${image}" not in assets.images`, nodeId));
      }
      if (music && !assets.music?.[music]) {
        diags.push(err("E005", `scene.music "${music}" not in assets.music`, nodeId));
      }
      if (nodeSfx && !assets.sfx?.[nodeSfx]) {
        diags.push(err("E005", `scene.sfx "${nodeSfx}" not in assets.sfx`, nodeId));
      }
    }
  }

  // ── Graph checks (need startId to exist) ──────────────────────────────────
  if (startId && own(nodes, startId)) {
    // E001: meta.start edge (covered above implicitly; recheck here for clarity)
    // E003: unreachable nodes
    const reachable = bfsFrom(startId, nodes);
    for (const nodeId of Object.keys(nodes)) {
      if (!reachable.has(nodeId)) {
        diags.push(err("E003", `Node "${nodeId}" is unreachable from meta.start "${startId}"`, nodeId));
      }
    }

    // E008: nodes that cannot reach any ending
    const canReach = canReachEnding(nodes);
    for (const nodeId of Object.keys(nodes)) {
      if (!canReach.has(nodeId)) {
        diags.push(err("E008", `Node "${nodeId}" cannot reach any ending (inescapable loop)`, nodeId));
      }
    }
  }

  // ── Warnings ──────────────────────────────────────────────────────────────

  // W001: declared variable never used
  for (const varId of Object.keys(vars)) {
    if (!refs.vars.has(varId)) {
      diags.push(warn("W001", `Variable "${varId}" is declared but never used`));
    }
  }

  // W002: declared speaker never used
  for (const speakerId of Object.keys(speakers)) {
    if (!refs.speakers.has(speakerId)) {
      diags.push(warn("W002", `Speaker "${speakerId}" is declared but never used`));
    }
  }

  // W003: declared asset never referenced
  for (const imgId of Object.keys(assets.images ?? {})) {
    if (!refs.images.has(imgId)) {
      diags.push(warn("W003", `Asset images["${imgId}"] is never referenced`));
    }
  }
  for (const musicId of Object.keys(assets.music ?? {})) {
    if (!refs.music.has(musicId)) {
      diags.push(warn("W003", `Asset music["${musicId}"] is never referenced`));
    }
  }
  for (const sfxId of Object.keys(assets.sfx ?? {})) {
    if (!refs.sfx.has(sfxId)) {
      diags.push(warn("W003", `Asset sfx["${sfxId}"] is never referenced`));
    }
  }

  return diags;
}
