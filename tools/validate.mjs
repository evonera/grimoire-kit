#!/usr/bin/env node
/**
 * tools/validate.mjs
 * Usage: node tools/validate.mjs [story.json ...]
 * With no arguments, validates every apps/*\/story.json.
 * Exits 0 when no file has errors, 1 when any file has errors, 2 on usage or
 * load failures. Warnings are printed but do not affect the exit code.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

let files = process.argv.slice(2).map((a) => resolve(a));
if (files.length === 0) {
  const appsDir = join(root, "apps");
  files = readdirSync(appsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(appsDir, d.name, "story.json")))
    .map((d) => join(appsDir, d.name, "story.json"));
  if (files.length === 0) {
    console.error("No apps/*/story.json found.");
    process.exit(2);
  }
}

const schemaFile = resolve(root, "packages/engine/schema/story.schema.json");

function loadJson(file, what) {
  try {
    return JSON.parse(readFileSync(file, "utf-8"));
  } catch (e) {
    console.error(`Could not load ${what} from ${file}: ${e.message}`);
    process.exit(2);
  }
}

const schema = loadJson(schemaFile, "schema");
const ajv = new Ajv2020({ strict: false, allErrors: true });

// Node 22.6+ strips types, so the TS source imports directly; the inline
// port below is only a fallback for older Node versions.
let validate;
try {
  const engineUrl = pathToFileURL(resolve(root, "packages/engine/src/validate.ts")).href;
  validate = (await import(engineUrl)).validate;
} catch {
  validate = inlineValidate;
}

let failed = false;
for (const storyFile of files) {
  const raw = loadJson(storyFile, "story");

  if (!ajv.validate(schema, raw)) {
    console.error(`\n\u2717 JSON Schema errors in ${storyFile} (${ajv.errors.length}):`);
    for (const e of ajv.errors) console.error(`  ${e.instancePath || "/"}: ${e.message}`);
    failed = true;
    continue;
  }

  const diags = validate(raw);
  const errors = diags.filter((d) => d.severity === "error");
  const warnings = diags.filter((d) => d.severity === "warning");

  if (warnings.length > 0) {
    console.warn(`\n\u26a0  Warnings in ${storyFile} (${warnings.length}):`);
    for (const w of warnings) {
      const loc = w.nodeId ? ` [${w.nodeId}]` : "";
      console.warn(`  ${w.code}${loc}: ${w.message}`);
    }
  }

  if (errors.length > 0) {
    console.error(`\n\u2717 Errors in ${storyFile} (${errors.length}):`);
    for (const e of errors) {
      const loc = e.nodeId ? ` [${e.nodeId}]` : "";
      console.error(`  ${e.code}${loc}: ${e.message}`);
    }
    failed = true;
    continue;
  }

  console.log(`\u2713 ${storyFile}: valid (0 errors, ${warnings.length === 0 ? "0 warnings" : `${warnings.length} warning(s)`})`);
}
process.exit(failed ? 1 : 0);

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
