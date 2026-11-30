/**
 * Fake provider for tests and the `?ai=fake` demo switch: no network, no key,
 * no spend. Stories arrive broken on purpose so the repair loop is exercised:
 * attempt 1 has three errors, attempt 2 has one, attempt 3 is clean.
 */
import type { Node, Story } from "@grimoire/engine";
import type { TextRequest } from "./types.ts";

const clean = (): Story => ({
  meta: { title: "The Lantern Keeper", description: "A short drafted story.", start: "dock" },
  variables: { courage: { type: "number", initial: 1, min: 0, max: 5 }, has_lantern: { type: "boolean", initial: false } },
  speakers: { wren: { name: "Wren", color: "#e0b93a" }, keeper: { name: "The Keeper", color: "#8fb3d9" } },
  nodes: {
    dock: {
      lines: [
        { text: "Fog swallows the harbour. A single light blinks on the island." },
        { speaker: "wren", text: "Someone is still out there." },
      ],
      choices: [
        { text: "Row to the island", go: "island", effects: [{ op: "add", var: "courage", value: 1 }] },
        { text: "Wait for morning", go: "morning" },
      ],
    },
    island: {
      lines: [{ speaker: "keeper", text: "You came. Take the lantern, and do not let it go out." }],
      onEnter: [{ op: "set", var: "has_lantern", value: true }],
      choices: [
        { text: "Climb the tower", go: "tower" },
        { text: "Return to the boat", go: "morning" },
      ],
    },
    tower: {
      lines: [{ text: "At the top, the old lamp waits, cold. Courage: {courage}." }],
      choices: [
        { text: "Light the lamp", go: "light", if: { var: "has_lantern", op: "==", value: true } },
        { text: "Turn back", go: "morning" },
      ],
    },
    light: { lines: [{ text: "The beam sweeps the water. Far away, a ship turns for home." }], ending: { title: "The Light Returns", kind: "good" } },
    morning: { lines: [{ text: "By morning the light is gone, and so is the island." }], ending: { title: "Gone With the Fog", kind: "neutral" } },
  },
});

/** Attempt 1: bad link, undeclared variable, unreachable scene. Attempt 2: one bad link left. */
export function fakeStory(attempt: number): Story {
  const s = clean();
  if (attempt >= 3) return s;
  const nodes: Record<string, Node> = { ...s.nodes };
  nodes.tower = { ...nodes.tower!, choices: [nodes.tower!.choices![0]!, { text: "Turn back", go: "harbour" }] };
  if (attempt === 1) {
    nodes.dock = { ...nodes.dock!, lines: [...nodes.dock!.lines, { text: "Your heart beats {fear} times." }] };
    nodes.lost = { lines: [{ text: "A page nobody reaches." }], ending: { title: "Lost Page" } };
  }
  return { ...s, nodes };
}

export function fakeImprove(prompt: string): Node {
  const id = /The node "([a-z][a-z0-9_]*)" now:/.exec(prompt)?.[1];
  const json = prompt.slice(prompt.lastIndexOf("now:\n") + 5);
  let node: Node;
  try {
    node = JSON.parse(json) as Node;
  } catch {
    node = { lines: [{ text: "..." }], ending: { title: "The end" } };
  }
  return { ...node, lines: [{ text: `(Improved ${id ?? "scene"}) The air turns colder, and every sound seems to listen back.` }, ...node.lines.slice(1)] };
}

export function fakeText(req: TextRequest): unknown {
  return req.purpose === "improve" ? fakeImprove(req.prompt) : fakeStory(req.attempt);
}
