import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const server = resolve(here, "mcp-validator.mjs");

let proc: ChildProcessWithoutNullStreams;
const waiting = new Map<unknown, (m: any) => void>();
const unmatched: any[] = [];
let nextId = 1;

function rpc(method: string, params?: unknown): Promise<any> {
  const id = nextId++;
  return new Promise((res) => {
    waiting.set(id, res);
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}

const call = async (name: string, args: unknown) => {
  const r = await rpc("tools/call", { name, arguments: args });
  return { ...r, body: JSON.parse(r.result.content[0].text) };
};

const good = {
  meta: { title: "t", start: "a" },
  variables: {},
  nodes: { a: { lines: [{ text: "Hi." }], ending: { title: "End", kind: "good" } } },
};

beforeAll(async () => {
  proc = spawn(process.execPath, [server], { stdio: ["pipe", "pipe", "pipe"] });
  createInterface({ input: proc.stdout }).on("line", (l) => {
    const m = JSON.parse(l);
    const w = waiting.get(m.id);
    if (w) {
      waiting.delete(m.id);
      w(m);
    } else unmatched.push(m);
  });
  const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } });
  expect(init.result.serverInfo.name).toBe("grimoire-validator");
  proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
});

afterAll(() => {
  proc.kill();
});

describe("mcp-validator", () => {
  it("lists both tools", async () => {
    const r = await rpc("tools/list");
    expect(r.result.tools.map((t: any) => t.name).sort()).toEqual(["story_stats", "validate_story"]);
  });

  it("validates The Hollow by path", async () => {
    const r = await call("validate_story", { path: "apps/the-hollow/story.json" });
    expect(r.result.isError).toBeUndefined();
    expect(r.body.valid).toBe(true);
    expect(r.body.errors).toBe(0);
  });

  it("validates a good inline story", async () => {
    const r = await call("validate_story", { story: good });
    expect(r.body).toMatchObject({ valid: true, errors: 0 });
  });

  it("reports diagnostics with code, severity, node, message for a bad story", async () => {
    const bad = { ...good, nodes: { a: { lines: [{ text: "Hi." }], next: "missing" } } };
    const r = await call("validate_story", { story: bad });
    expect(r.body.valid).toBe(false);
    const d = r.body.diagnostics.find((x: any) => x.code === "E001");
    expect(d).toMatchObject({ severity: "error", node: "a" });
    expect(typeof d.message).toBe("string");
  });

  it("returns stats by path and inline", async () => {
    const a = await call("story_stats", { path: "apps/the-hollow/story.json" });
    expect(a.body.nodeCount).toBeGreaterThan(20);
    const b = await call("story_stats", { story: good });
    expect(b.body).toMatchObject({ nodeCount: 1, endingCount: 1 });
  });

  it("survives malformed input and keeps answering", async () => {
    // Not JSON on the wire: parse error, id null.
    const parseErr = new Promise<any>((res) => waiting.set(null, res));
    proc.stdin.write("{not json\n");
    expect((await parseErr).error.code).toBe(-32700);

    // Tool-level failures come back as isError results, not crashes.
    expect((await call("validate_story", {})).result.isError).toBe(true);
    expect((await call("validate_story", { path: "../../etc/passwd" })).result.isError).toBe(true);
    expect((await call("validate_story", { path: "apps/nope/story.json" })).result.isError).toBe(true);
    expect((await call("nope", {})).result.isError).toBe(true);

    // Garbage story objects give diagnostics or an error, never a crash.
    for (const story of [{}, { nodes: 5 }, { nodes: { a: null } }]) {
      const r = await call("validate_story", { story });
      expect(r.result.isError).toBeUndefined();
      expect(r.body.valid).toBe(false);
    }

    // Unknown method -> JSON-RPC error; server still alive.
    expect((await rpc("no/such")).error.code).toBe(-32601);
    expect((await rpc("tools/list")).result.tools).toHaveLength(2);
    expect(proc.exitCode).toBeNull();
  });
});
