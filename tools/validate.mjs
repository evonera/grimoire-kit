#!/usr/bin/env node
/**
 * tools/validate.mjs
 * Usage: node tools/validate.mjs <path/to/story.json>
 * Exits 0 on success (zero errors), non-zero when errors exist.
 * Warnings are printed but do not affect the exit code.
 */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("Usage: node tools/validate.mjs <story.json>");
  process.exit(2);
}

const storyFile = resolve(args[0]);
const schemaFile = resolve(__dirname, "../packages/engine/schema/story.schema.json");

// ── Load schema ───────────────────────────────────────────────────────────────
let schema;
try {
  schema = JSON.parse(readFileSync(schemaFile, "utf-8"));
} catch (e) {
  console.error(`Could not load schema from ${schemaFile}: ${e.message}`);
  process.exit(2);
}

// ── Load story ────────────────────────────────────────────────────────────────
let raw;
try {
  raw = JSON.parse(readFileSync(storyFile, "utf-8"));
} catch (e) {
  console.error(`Could not load story from ${storyFile}: ${e.message}`);
  process.exit(2);
}

// ── JSON Schema check ─────────────────────────────────────────────────────────
const ajv = new Ajv2020({ strict: false, allErrors: true });
const schemaOk = ajv.validate(schema, raw);
if (!schemaOk) {
  console.error(`\n✗ JSON Schema errors (${ajv.errors.length}):`);
  for (const e of ajv.errors) {
    console.error(`  ${e.instancePath || "/"}: ${e.message}`);
  }
  process.exit(1);
}

// ── Semantic validation ───────────────────────────────────────────────────────
// Dynamic import of the TS source via tsx/vitest register is not available in
// a plain `node` process. We use a lightweight inline approach: load the
// compiled JS from the source tree if available, otherwise transpile on-the-fly
// using the Node --import flag. For CI and the hackathon demo we use a
// standalone compiled helper written at build time (see README), but we also
// provide a fallback that re-implements only the semantic rules inline.
//
// The simplest portable approach: re-export validate directly from the TS
// source compiled on-the-fly by tsx (dev) or from an inline copy (prod).
// For this tool we write a small self-contained validator wrapper that imports
// the TS source using `--import tsx/esm` when available, falling back to a
// JS transpilation in this file.

let validate;
try {
  // Try tsx for TS source import (available when tsx is in devDependencies)
  const engineUrl = pathToFileURL(resolve(__dirname, "../packages/engine/src/validate.ts")).href;
  const mod = await import(engineUrl);
  validate = mod.validate;
} catch {
  // tsx not available — inline JS port of the validator
  validate = inlineValidate;
}

const story = raw;
const diags = validate(story);
const errors = diags.filter((d) => d.severity === "error");
const warnings = diags.filter((d) => d.severity === "warning");

if (warnings.length > 0) {
  console.warn(`\n⚠  Warnings (${warnings.length}):`);
  for (const w of warnings) {
    const loc = w.nodeId ? ` [${w.nodeId}]` : "";
    console.warn(`  ${w.code}${loc}: ${w.message}`);
  }
}

if (errors.length > 0) {
  console.error(`\n✗ Errors (${errors.length}):`);
  for (const e of errors) {
    const loc = e.nodeId ? ` [${e.nodeId}]` : "";
    console.error(`  ${e.code}${loc}: ${e.message}`);
  }
  process.exit(1);
}

if (warnings.length === 0) {
  console.log(`✓ ${storyFile}: valid (0 errors, 0 warnings)`);
} else {
  console.log(`✓ ${storyFile}: valid (0 errors, ${warnings.length} warning(s))`);
}
process.exit(0);

// ─── Inline validator (pure JS, used when tsx is not available) ───────────────

function inlineValidate(story) {
  const diags = [];
  const nodes = story.nodes ?? {};
  const vars = story.variables ?? {};
  const speakers = story.speakers ?? {};
  const assets = story.assets ?? {};

  function err(code, message, nodeId) {
    diags.push({ code, severity: "error", message, nodeId });
  }
  function warn(code, message) {
    diags.push({ code, severity: "warning", message });
  }

  const startId = story.meta?.start;
  if (!startId || !(startId in nodes)) {
    err("E011", `meta.start "${startId}" is missing or not a node`);
  }

  const refs = { vars: new Set(), speakers: new Set(), images: new Set(), music: new Set(), sfx: new Set() };
  const TEXT_VAR_RE = /\{([a-z][a-z0-9_]*)\}/g;

  function collectCond(cond) {
    if (!cond) return;
    if (cond.not) collectCond(cond.not);
    else if (cond.all) cond.all.forEach(collectCond);
    else if (cond.any) cond.any.forEach(collectCond);
    else if (cond.var) refs.vars.add(cond.var);
  }

  for (const [nodeId, node] of Object.entries(nodes)) {
    for (const line of (node.lines ?? [])) {
      if (line.speaker) refs.speakers.add(line.speaker);
      for (const m of line.text.matchAll(TEXT_VAR_RE)) if (m[1]) refs.vars.add(m[1]);
    }
    if (node.scene) {
      if (node.scene.image) refs.images.add(node.scene.image);
      if (node.scene.music) refs.music.add(node.scene.music);
      if (node.scene.sfx) refs.sfx.add(node.scene.sfx);
    }
    for (const e of (node.onEnter ?? [])) refs.vars.add(e.var);
    for (const c of (node.choices ?? [])) {
      collectCond(c.if);
      for (const e of (c.effects ?? [])) refs.vars.add(e.var);
    }
  }

  for (const [nodeId, node] of Object.entries(nodes)) {
    const exits = [node.choices, node.next, node.ending].filter(x => x !== undefined);
    if (exits.length !== 1) err("E002", `Node has ${exits.length} exits; exactly one of choices/next/ending is required`, nodeId);

    if (node.next !== undefined && !(node.next in nodes)) err("E001", `next target "${node.next}" does not exist`, nodeId);
    if (node.choices) {
      for (const c of node.choices) if (!(c.go in nodes)) err("E001", `choice target "${c.go}" does not exist`, nodeId);
      if (node.choices.every(c => c.if !== undefined)) err("E009", `All choices have an "if" — soft-lock`, nodeId);
    }

    function checkFx(effects, label) {
      for (const e of (effects ?? [])) {
        const def = vars[e.var];
        if (!def) { err("E004", `${label}: undeclared variable "${e.var}"`, nodeId); continue; }
        if (def.constant) err("E007", `${label}: "${e.var}" is constant`, nodeId);
        if (e.op === "add") {
          if (def.type !== "number" || typeof e.value !== "number") err("E010", `${label}: add requires a number`, nodeId);
        }
        if (e.op === "set") {
          if (typeof e.value !== def.type) err("E006", `${label}: type mismatch on "${e.var}"`, nodeId);
          else if (def.type === "number") {
            if (def.min !== undefined && e.value < def.min) err("E006", `${label}: "${e.var}" = ${e.value} below min ${def.min}`, nodeId);
            if (def.max !== undefined && e.value > def.max) err("E006", `${label}: "${e.var}" = ${e.value} above max ${def.max}`, nodeId);
          }
        }
      }
    }

    checkFx(node.onEnter, "onEnter");
    for (const c of (node.choices ?? [])) checkFx(c.effects, `choice "${c.text}"`);

    for (const line of (node.lines ?? [])) {
      if (line.speaker && !(line.speaker in speakers)) err("E004", `undeclared speaker "${line.speaker}"`, nodeId);
      for (const m of line.text.matchAll(TEXT_VAR_RE)) {
        if (m[1] && !(m[1] in vars)) err("E004", `undeclared variable "{${m[1]}}"`, nodeId);
      }
    }

    if (node.scene) {
      if (node.scene.image && !assets.images?.[node.scene.image]) err("E005", `scene.image "${node.scene.image}" not in assets.images`, nodeId);
      if (node.scene.music && !assets.music?.[node.scene.music]) err("E005", `scene.music "${node.scene.music}" not in assets.music`, nodeId);
      if (node.scene.sfx && !assets.sfx?.[node.scene.sfx]) err("E005", `scene.sfx "${node.scene.sfx}" not in assets.sfx`, nodeId);
    }
  }

  if (startId && startId in nodes) {
    function bfs(start) {
      const visited = new Set([start]);
      const q = [start];
      while (q.length) {
        const id = q.shift();
        const n = nodes[id];
        if (!n) continue;
        const succs = [];
        if (n.next) succs.push(n.next);
        if (n.choices) for (const c of n.choices) succs.push(c.go);
        for (const s of succs) if (!visited.has(s) && s in nodes) { visited.add(s); q.push(s); }
      }
      return visited;
    }
    const reachable = bfs(startId);
    for (const id of Object.keys(nodes)) if (!reachable.has(id)) err("E003", `Node "${id}" unreachable from meta.start`, id);

    // Reverse BFS from endings
    const rev = {};
    for (const id of Object.keys(nodes)) rev[id] = [];
    for (const [id, node] of Object.entries(nodes)) {
      const succs = [];
      if (node.next) succs.push(node.next);
      if (node.choices) for (const c of node.choices) succs.push(c.go);
      for (const s of succs) if (s in nodes) (rev[s] = rev[s] ?? []).push(id);
    }
    const canReach = new Set();
    const q2 = [];
    for (const [id, node] of Object.entries(nodes)) if (node.ending) { canReach.add(id); q2.push(id); }
    while (q2.length) {
      const id = q2.shift();
      for (const p of (rev[id] ?? [])) if (!canReach.has(p)) { canReach.add(p); q2.push(p); }
    }
    for (const id of Object.keys(nodes)) if (!canReach.has(id)) err("E008", `Node "${id}" cannot reach any ending`, id);
  }

  for (const id of Object.keys(vars)) if (!refs.vars.has(id)) warn("W001", `Variable "${id}" declared but never used`);
  for (const id of Object.keys(speakers)) if (!refs.speakers.has(id)) warn("W002", `Speaker "${id}" declared but never used`);
  for (const id of Object.keys(assets.images ?? {})) if (!refs.images.has(id)) warn("W003", `Asset images["${id}"] never referenced`);
  for (const id of Object.keys(assets.music ?? {})) if (!refs.music.has(id)) warn("W003", `Asset music["${id}"] never referenced`);
  for (const id of Object.keys(assets.sfx ?? {})) if (!refs.sfx.has(id)) warn("W003", `Asset sfx["${id}"] never referenced`);

  return diags;
}
