import { describe, it, expect, beforeEach } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
// @ts-expect-error plain .mjs module without types
import { guardVerdict, toolPaths, newText } from "./kiro-hook.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const script = resolve(here, "kiro-hook.mjs");

let logFile: string;
beforeEach(() => {
  logFile = join(mkdtempSync(join(tmpdir(), "kiro-hook-")), "hooks.log");
});

function run(hook: string, event: unknown) {
  const r = spawnSync(process.execPath, [script, hook], {
    cwd: root,
    input: JSON.stringify(event),
    encoding: "utf-8",
    env: { ...process.env, KIRO_HOOK_LOG: logFile },
  });
  const lines = existsSync(logFile)
    ? readFileSync(logFile, "utf-8").trim().split("\n").map((l) => JSON.parse(l))
    : [];
  return { code: r.status, stderr: r.stderr, stdout: r.stdout, lines };
}

const pre = (tool_input: unknown) => ({
  hook_event_name: "PreToolUse",
  session_id: "s1",
  tool_name: "fs_write",
  tool_input,
});

describe("guard hook (PreToolUse)", () => {
  it("blocks a genre word written into the engine, with exit 2 and a reason", () => {
    const r = run("guard", pre({ path: "packages/engine/src/x.ts", content: "const torchLight = 1;" }));
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/"torch"/);
    expect(r.stderr).toMatch(/skeleton-boundary/);
    expect(r.lines).toEqual([expect.objectContaining({ hook: "guard", result: "blocked", subject: "packages/engine/src/x.ts" })]);
  });

  it("blocks an edit to packages/ui/src through absolute paths and newStr", () => {
    const r = run("guard", pre({ path: join(root, "packages/ui/src/a.tsx"), oldStr: "a", newStr: "<Quiz />" }));
    expect(r.code).toBe(2);
  });

  it("ignores genre words in the text being replaced", () => {
    const r = run("guard", pre({ path: "packages/ui/src/a.tsx", oldStr: "horror", newStr: "story" }));
    expect(r.code).toBe(0);
    expect(r.lines[0]).toMatchObject({ result: "allowed" });
  });

  it("allows genre words in an app and logs nothing", () => {
    const r = run("guard", pre({ path: "apps/the-hollow/src/hud.ts", content: "hollow horror" }));
    expect(r.code).toBe(0);
    expect(r.lines).toEqual([]);
  });

  it("passes when there is no event on stdin", () => {
    expect(guardVerdict({}).result).toBe("skip");
  });
});

describe("helpers", () => {
  it("toolPaths reads every path key and normalises absolute paths", () => {
    expect(toolPaths({ file_path: join(root, "packages/engine/src/a.ts"), paths: ["b"] })).toEqual([
      "packages/engine/src/a.ts",
      "b",
    ]);
  });
  it("newText skips path and old-text keys", () => {
    expect(newText({ path: "exam", old_str: "ghost", new_str: "ok", edits: [{ text: "x" }] })).toBe("ok\nx");
  });
});

describe("command hooks log every run", () => {
  it("validate logs a pass with the saved file", () => {
    const r = run("validate", { hook_event_name: "PostFileSave", file_path: "apps/the-hollow/story.json" });
    expect(r.code).toBe(0);
    expect(r.stdout).toMatch(/validate hook.*pass/);
    expect(r.lines).toEqual([
      expect.objectContaining({ hook: "validate", trigger: "PostFileSave", result: "pass", exit: 0, subject: "apps/the-hollow/story.json" }),
    ]);
  });

  it("an unknown hook name is an error", () => {
    expect(run("nope", {}).code).toBe(1);
  });
});

describe("hook files", () => {
  it("each .kiro/hooks/*.json is v1 and points at a known kiro-hook.mjs command", () => {
    const dir = resolve(root, ".kiro/hooks");
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files.length).toBe(4);
    const triggers = new Set<string>();
    for (const f of files) {
      const j = JSON.parse(readFileSync(join(dir, f), "utf-8"));
      expect(j.version).toBe("v1");
      for (const h of j.hooks) {
        expect(h.action.command).toMatch(/^node tools\/kiro-hook\.mjs (validate|engine|task|guard)$/);
        triggers.add(h.trigger);
      }
    }
    expect([...triggers].sort()).toEqual(["PostFileSave", "PostTaskExec", "PreToolUse"]);
  });
});
