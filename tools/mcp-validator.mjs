#!/usr/bin/env node
/**
 * tools/mcp-validator.mjs
 * A stdio MCP server (JSON-RPC 2.0, one JSON message per line) with no npm
 * dependencies. Tools: validate_story, story_stats. It loads the engine from
 * source the same way tools/validate.mjs does (Node 22.6+ strips types).
 * Protocol: https://modelcontextprotocol.io/specification (stdio transport).
 */
import { readFileSync, statSync } from "node:fs";
import { createInterface } from "node:readline";
import { resolve, dirname, relative, isAbsolute, extname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MAX_BYTES = 5 * 1024 * 1024;
const SUPPORTED = ["2025-06-18", "2025-03-26", "2024-11-05"];

let enginePromise;
function engine() {
  enginePromise ??= import(pathToFileURL(resolve(root, "packages/engine/src/index.ts")).href);
  return enginePromise;
}

const inputSchema = {
  type: "object",
  properties: {
    path: { type: "string", description: "Path to a story.json file inside the repository." },
    story: { type: "object", description: "A story document passed inline." },
  },
  additionalProperties: false,
};

const TOOLS = [
  {
    name: "validate_story",
    description:
      "Validate a Grimoire story (rules E001-E012, W001-W003). Pass `path` or an inline `story`. Returns diagnostics with code, severity, node and message.",
    inputSchema,
  },
  {
    name: "story_stats",
    description: "Word count, node count, ending count, average branch factor and reading time for a story. Pass `path` or an inline `story`.",
    inputSchema,
  },
];

/** Returns { story } or { error }. Never throws. */
function loadInput(args) {
  const a = args && typeof args === "object" && !Array.isArray(args) ? args : {};
  if (a.story !== undefined) return { story: a.story };
  if (typeof a.path !== "string" || a.path === "") return { error: "Pass either `path` (string) or `story` (object)." };
  const file = resolve(root, a.path);
  const rel = relative(root, file);
  if (rel.startsWith("..") || isAbsolute(rel)) return { error: `Path is outside the repository: ${a.path}` };
  if (extname(file).toLowerCase() !== ".json") return { error: "Only .json files can be read." };
  try {
    if (statSync(file).size > MAX_BYTES) return { error: "File is larger than 5 MB." };
    return { story: JSON.parse(readFileSync(file, "utf-8")) };
  } catch (e) {
    return { error: `Could not read ${a.path}: ${e instanceof Error ? e.message : String(e)}` };
  }
}

const text = (obj, isError = false) => ({
  content: [{ type: "text", text: JSON.stringify(obj, null, 2) }],
  ...(isError ? { isError: true } : {}),
});

async function callTool(name, args) {
  if (name !== "validate_story" && name !== "story_stats") return text({ error: `Unknown tool: ${name}` }, true);
  const input = loadInput(args);
  if ("error" in input) return text({ error: input.error }, true);
  try {
    const eng = await engine();
    if (name === "story_stats") return text(eng.stats(input.story));
    const diagnostics = eng.validate(input.story).map((d) => ({
      code: d.code,
      severity: d.severity,
      node: d.nodeId ?? null,
      message: d.message,
    }));
    const errors = diagnostics.filter((d) => d.severity === "error").length;
    return text({ valid: errors === 0, errors, warnings: diagnostics.length - errors, diagnostics });
  } catch (e) {
    return text({ error: `Validator failed: ${e instanceof Error ? e.message : String(e)}` }, true);
  }
}

/** Returns a response object, or null for notifications. */
async function handle(msg) {
  if (msg === null || typeof msg !== "object" || Array.isArray(msg) || typeof msg.method !== "string") {
    return { jsonrpc: "2.0", id: msg && typeof msg === "object" && "id" in msg ? msg.id : null, error: { code: -32600, message: "Invalid Request" } };
  }
  const isNotification = !("id" in msg);
  const reply = (result) => (isNotification ? null : { jsonrpc: "2.0", id: msg.id, result });
  const fail = (code, message) => (isNotification ? null : { jsonrpc: "2.0", id: msg.id, error: { code, message } });

  switch (msg.method) {
    case "initialize": {
      const asked = msg.params && msg.params.protocolVersion;
      return reply({
        protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
        capabilities: { tools: {} },
        serverInfo: { name: "grimoire-validator", version: "0.1.0" },
      });
    }
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: TOOLS });
    case "tools/call": {
      const p = msg.params;
      if (!p || typeof p.name !== "string") return fail(-32602, "tools/call needs params.name");
      return reply(await callTool(p.name, p.arguments));
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
let chain = Promise.resolve();
rl.on("line", (line) => {
  if (line.trim() === "") return;
  // Serialize so responses keep request order.
  chain = chain.then(async () => {
    let out;
    try {
      out = await handle(JSON.parse(line));
    } catch (e) {
      out = e instanceof SyntaxError
        ? { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }
        : { jsonrpc: "2.0", id: null, error: { code: -32603, message: "Internal error" } };
    }
    if (out) process.stdout.write(JSON.stringify(out) + "\n");
  });
});
rl.on("close", () => chain.then(() => process.exit(0)));
