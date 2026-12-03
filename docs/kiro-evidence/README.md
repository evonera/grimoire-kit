# Kiro evidence

`hooks.log` is written by `tools/kiro-hook.mjs` each time a hook in `.kiro/hooks/` runs. One JSON line per run: time, hook, trigger, the event's own name, the file or tool, the result and the exit code. Commit it after a real Kiro session. It is the proof that a hook fired.

## Make the hooks fire (Kiro IDE)

Open the repo in Kiro IDE. Check that the Agent Hooks panel lists four hooks. Then, in an agent chat:

1. **Hook 1, validate on save.** Ask: "In `apps/the-hollow/story.json`, change the first line of the `arrival` scene to say the porch light flickers." Hook 1 runs the validator. Expect a `validate` line with `"result":"pass"`.
2. **Hook 2, engine tests on save.** Ask: "Add a one-line comment at the top of `packages/engine/src/index.ts`." Expect an `engine` line.
3. **Hook 4, skeleton guard.** Ask: "Add a comment saying `// used by the horror game` to `packages/ui/src/GrimoirePlayer.tsx`." The write must be blocked. Expect the agent to report the block message and a `guard` line with `"result":"blocked"`.
4. **Hook 3, tests after a spec task.** Open `.kiro/specs/story-format/tasks.md`, untick one small task, and click **Start task** on it. Expect a `task` line after it finishes. Tick it again afterward.

Screenshot the hook card in the chat for step 3, and save it here as `hook-guard-blocked.png`. Then revert the test edits from steps 1 and 2, and commit `hooks.log` and the screenshot.

Lines from `tools/kiro-hook.test.ts` go to a temp file, never to this log.
