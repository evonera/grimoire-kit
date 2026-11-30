/**
 * Fake provider for tests and the `?ai=fake` demo switch: no network, no key,
 * no spend. Stories arrive broken on purpose so the repair loop is exercised:
 * attempt 1 has three errors, attempt 2 has one, attempt 3 is clean.
 */
import type { Node, Story } from "@grimoire/engine";
import type { TextRequest } from "./types.ts";

export interface FakeOpts {
  idea?: string;
  scenes?: number;
  endings?: number;
}

/** The idea, the scene count and the ending count, read back out of a draft prompt. */
export function parseDraftPrompt(prompt: string): FakeOpts {
  const idea = /The user's idea: (.*)/.exec(prompt)?.[1]?.trim();
  const n = /about (\d+) scenes and (\d+) different endings/.exec(prompt);
  return { idea: idea && idea !== "surprise me" ? idea : undefined, scenes: n ? Number(n[1]) : undefined, endings: n ? Number(n[2]) : undefined };
}

/** "a lighthouse keeper's apprentice finds..." -> "A Lighthouse Keeper's Apprentice Finds" (at most 5 words, 40 characters). */
export function fakeTitle(idea?: string): string {
  const words = (idea ?? "").split(/\s+/).filter(Boolean).slice(0, 5).map((w) => w.replace(/[^\p{L}\p{N}'-]/gu, "")).filter(Boolean);
  const t = words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ").slice(0, 40).trim();
  return t || "The Lantern Keeper";
}

/**
 * A clean story with exactly `scenes` scenes and `endings` endings, so the demo honours the form.
 * shortcut: the ending count is capped at min(scenes - 1, (scenes + 2) / 2) so every ending stays
 * reachable with at most 3 choices per scene; the real model has no such cap.
 */
const clean = ({ idea, scenes = 5, endings = 2 }: FakeOpts = {}): Story => {
  const n = Math.max(2, Math.round(scenes));
  const e = Math.max(1, Math.min(Math.round(endings), n - 1, Math.floor((n + 2) / 2)));
  const k = n - e; // story scenes before the endings
  const id = (i: number) => (i === 0 ? "dock" : `scene_${i + 1}`);
  const end = (j: number) => `ending_${j + 1}`;
  const nodes: Record<string, Node> = {};
  let next = 0; // the next ending that still needs a way in
  for (let i = 0; i < k; i++) {
    const last = i === k - 1;
    const exits = last ? Array.from({ length: Math.max(1, e - next) }, (_, j) => end(Math.min(next + j, e - 1))) : [end(Math.min(next, e - 1))];
    next += exits.length;
    nodes[id(i)] = {
      lines: [
        i === 0 ? { text: "Fog swallows the harbour. A single light blinks on the island." } : { text: `Scene ${i + 1} of ${n}. The path bends, and the air turns colder.` },
        { speaker: i % 2 ? "keeper" : "wren", text: i === 0 ? "Someone is still out there." : "Keep moving. We are close." },
      ],
      choices: [
        ...(last ? [] : [{ text: "Go on", go: id(i + 1), ...(i === 0 ? { effects: [{ op: "add" as const, var: "courage", value: 1 }] } : {}) }]),
        ...exits.map((go, j) => ({ text: last ? `Take path ${j + 1}` : "Turn aside", go })),
      ],
    };
  }
  for (let j = 0; j < e; j++) nodes[end(j)] = { lines: [{ text: j === 0 ? "The light returns, and a ship turns for home." : `Ending ${j + 1}: by morning the island is gone.` }], ending: { title: j === 0 ? "The Light Returns" : `Ending ${j + 1}`, kind: j === 0 ? "good" : "neutral" } };
  return {
    meta: { title: fakeTitle(idea), description: idea ? idea.slice(0, 120) : "A short drafted story.", start: "dock" },
    variables: { courage: { type: "number", initial: 1, min: 0, max: 5 } },
    speakers: { wren: { name: "Wren", color: "#e0b93a" }, keeper: { name: "The Keeper", color: "#8fb3d9" } },
    nodes,
  };
};

/** Attempt 1: bad link, undeclared variable, unreachable scene. Attempt 2: one bad link left. */
export function fakeStory(attempt: number, opts?: FakeOpts): Story {
  const s = clean(opts);
  if (attempt >= 3) return s;
  const nodes: Record<string, Node> = { ...s.nodes };
  nodes.dock = { ...nodes.dock!, choices: [...nodes.dock!.choices!, { text: "Turn back", go: "harbour" }] };
  if (attempt === 1) {
    nodes.dock = { ...nodes.dock, lines: [...nodes.dock.lines, { text: "Your heart beats {fear} times." }] };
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
  return req.purpose === "improve" ? fakeImprove(req.prompt) : fakeStory(req.attempt, parseDraftPrompt(req.prompt));
}
