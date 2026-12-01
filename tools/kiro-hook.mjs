#!/usr/bin/env node
// One entry point for the four Kiro hooks in .kiro/hooks/.
//
//   node tools/kiro-hook.mjs validate   PostFileSave on apps/**/story.json
//   node tools/kiro-hook.mjs engine     PostFileSave on packages/engine/src/**
//   node tools/kiro-hook.mjs task       PostTaskExec (after a spec task)
//   node tools/kiro-hook.mjs guard      PreToolUse on write tools
//
// Kiro sends the event as JSON on stdin. Every run appends one JSON line to
// docs/kiro-evidence/hooks.log, so a committed log shows each hook firing.
// Exit codes follow https://kiro.dev/docs/hooks/actions/: 0 = ok (stdout goes
// to the agent), 2 = block (PreToolUse only), anything else = error.
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { GENRE, SKELETON_SRC } from "./genre.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const logFile = process.env.KIRO_HOOK_LOG ?? resolve(root, "docs/kiro-evidence/hooks.log");

const HOOKS = {
  validate: { trigger: "PostFileSave", command: "node tools/validate.mjs" },
  engine: { trigger: "PostFileSave", command: "npx vitest run packages/engine" },
  task: { trigger: "PostTaskExec", command: "pnpm test" },
  guard: { trigger: "PreToolUse" },
};

/** Reads the event JSON Kiro pipes in. A manual run in a terminal has none. */
function readEvent() {
  if (process.stdin.isTTY) return {};
  try {
    const raw = readFileSync(0, "utf-8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const PATH_KEYS = ["path", "file_path", "filePath", "target_file", "targetFile", "file"];
const OLD_KEYS = new Set(["oldStr", "old_str", "oldString", "old_string"]);

/** Every file path a tool call names, relative to the repo, with / separators. */
export function toolPaths(input = {}) {
  const out = [];
  const add = (p) => {
    if (typeof p !== "string" || !p) return;
    const rel = isAbsolute(p) ? relative(root, p) : p;
    out.push(rel.split("\\").join("/"));
  };
  for (const k of PATH_KEYS) add(input[k]);
  for (const k of ["paths", "files"]) if (Array.isArray(input[k])) input[k].forEach(add);
  return out;
}

/** All the new text a tool call would write: every string value except paths and old text. */
export function newText(input = {}) {
  const parts = [];
  const walk = (v, key) => {
    if (key && (PATH_KEYS.includes(key) || OLD_KEYS.has(key))) return;
    if (typeof v === "string") parts.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(input);
  return parts.join("\n");
}

/** The guard's verdict for one PreToolUse event. */
export function guardVerdict(event) {
  const input = event.tool_input ?? {};
  const skeleton = toolPaths(input).filter((p) => SKELETON_SRC.test(p));
  if (skeleton.length === 0) return { result: "skip" };
  const word = newText(input).match(GENRE)?.[0];
  if (!word) return { result: "allowed", subject: skeleton.join(", ") };
  return {
    result: "blocked",
    subject: skeleton.join(", "),
    reason:
      `Blocked by the skeleton-boundary hook: the write to ${skeleton.join(", ")} contains "${word}". ` +
      "packages/engine/src and packages/ui/src must stay genre-free (.kiro/steering/skeleton-boundary.md). " +
      "Put app-specific text in apps/<app>/ and pass it in through story data, theme variables or the renderHud slot.",
  };
}

function eventSubject(event) {
  const ti = event.tool_input ?? {};
  return (
    event.file_path ?? event.filePath ?? event.path ?? toolPaths(ti)[0] ??
    event.task_id ?? event.taskId ?? event.task_name ?? event.task ?? undefined
  );
}

function log(entry) {
  mkdirSync(dirname(logFile), { recursive: true });
  appendFileSync(logFile, JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n");
}

function tail(text, lines = 25) {
  return text.trimEnd().split("\n").slice(-lines).join("\n");
}

function main() {
  const name = process.argv[2];
  const hook = HOOKS[name];
  if (!hook) {
    process.stderr.write(`usage: kiro-hook.mjs <${Object.keys(HOOKS).join("|")}>\n`);
    process.exit(1);
  }
  const event = readEvent();
  const base = {
    hook: name,
    trigger: hook.trigger,
    event: event.hook_event_name,
    session: event.session_id,
    tool: event.tool_name,
    keys: Object.keys(event).sort(),
  };

  if (name === "guard") {
    const v = guardVerdict(event);
    if (v.result === "skip") process.exit(0); // not a skeleton file: stay quiet
    log({ ...base, subject: v.subject, result: v.result });
    if (v.result === "blocked") {
      process.stderr.write(v.reason + "\n");
      process.exit(2);
    }
    process.exit(0);
  }

  const started = Date.now();
  const run = spawnSync(hook.command, { cwd: root, shell: true, encoding: "utf-8", env: process.env });
  const code = run.status ?? 1;
  log({ ...base, subject: eventSubject(event), command: hook.command, result: code === 0 ? "pass" : "fail", exit: code, ms: Date.now() - started });
  const output = tail(`${run.stdout ?? ""}${run.stderr ?? ""}`);
  if (code === 0) {
    process.stdout.write(`[${name} hook] ${hook.command}: pass\n${output}\n`);
    process.exit(0);
  }
  process.stderr.write(`[${name} hook] ${hook.command}: FAILED (exit ${code})\n${output}\n`);
  process.exit(code === 2 ? 1 : code); // 2 means "block"; a failed check is an error, not a block
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
