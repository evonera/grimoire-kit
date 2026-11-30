/**
 * Fake provider for tests and the `?ai=fake` demo switch: no network, no key,
 * no spend. Stories arrive broken on purpose so the repair loop is exercised:
 * attempt 1 has three errors, attempt 2 has one, attempt 3 is clean.
 */
import type { Node, Story } from "@grimoire/engine";
import type { TextRequest } from "./types.ts";

export interface FakeOpts {
  idea?: string;
  setting?: string;
  scenes?: number;
  endings?: number;
}

/** The idea, the setting, the scene count and the ending count, read back out of a draft prompt. */
export function parseDraftPrompt(prompt: string): FakeOpts {
  const idea = /The user's idea: (.*)/.exec(prompt)?.[1]?.trim();
  const setting = /Setting: (.*)\.\nLength:/s.exec(prompt)?.[1]?.trim();
  const n = /about (\d+) scenes and (\d+) different endings/.exec(prompt);
  return {
    idea: idea && idea !== "surprise me" ? idea : undefined,
    setting: setting && setting !== "any" ? setting : undefined,
    scenes: n ? Number(n[1]) : undefined,
    endings: n ? Number(n[2]) : undefined,
  };
}

// Words that end the "who" part of an idea: "a clockmaker's daughter | steals one hour".
const VERBS = new Set("is are was were finds find found steals steal wakes wake must wants want needs need discovers discover meets meet loses lose gets get has have hides hide builds build chases chase escapes escape opens open sees see hears hear takes take makes make runs run tries try who that when after before while".split(" "));
const NUMBER_WORDS = new Set("one two three four five six seven eight nine ten".split(" "));
const cap = (w: string) => w[0]!.toUpperCase() + w.slice(1);
/** Letters, digits, apostrophes and hyphens only: braces would be read as variables, angle brackets as markup. */
const cleanWords = (t: string) => t.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}'-]/gu, "")).filter(Boolean);

/** Who the story is about: the words of the idea before its first verb, without a leading article ("a clockmaker's daughter steals..." -> "clockmaker's daughter"). */
export function fakeHero(idea?: string): string {
  const words = cleanWords(idea ?? "");
  while (words.length > 1 && /^(a|an|the)$/i.test(words[0]!)) words.shift();
  const end = words.findIndex((w, i) => i > 0 && VERBS.has(w.toLowerCase()));
  return (end > 0 ? words.slice(0, end) : words.slice(0, 2)).slice(0, 4).join(" ").slice(0, 36);
}

/** "The Clockmaker's Daughter": the hero as a title, so it ends at a phrase boundary and never mid-phrase. */
export function fakeTitle(idea?: string): string {
  const who = fakeHero(idea);
  if (!who) return "The Lantern Keeper";
  const title = who.split(" ").map(cap).join(" ");
  return NUMBER_WORDS.has(who.split(" ")[0]!.toLowerCase()) ? title : `The ${title}`;
}

/** Small deterministic hash: the same idea always gives the same story, different ideas pick different lines. */
const hash = (t: string) => [...t].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

const CLUES = [
  (h: string, p: string) => `${h} searches ${p} and finds a clue nobody was meant to see.`,
  (h: string, p: string) => `A stranger in ${p} warns ${h}: "Not everything here is what it seems."`,
  (h: string, p: string) => `${h} follows a trail through ${p}, and the trail follows back.`,
  (h: string, p: string) => `Something in ${p} has been moved. ${h} knows who was here last.`,
  (h: string, p: string) => `Night falls over ${p}. ${h} has one more thing to try before dawn.`,
  (h: string, p: string) => `${h} finds a locked door in ${p}, and a key that does not quite fit.`,
];
const GOS = ["Follow the lead", "Look closer", "Press on", "Ask around", "Take the risk"];
const ASIDES = ["Turn aside", "Wait and watch", "Step back"];

/**
 * A clean story with exactly `scenes` scenes and `endings` endings, built from the idea: the first scene
 * says it in the user's words, the hero is named from it, and the middle scenes pick from a small list.
 * shortcut: the ending count is capped at min(scenes - 1, (scenes + 2) / 2) so every ending stays
 * reachable with at most 3 choices per scene; the real model has no such cap.
 */
const clean = ({ idea, setting, scenes = 5, endings = 2 }: FakeOpts = {}): Story => {
  const n = Math.max(2, Math.round(scenes));
  const e = Math.max(1, Math.min(Math.round(endings), n - 1, Math.floor((n + 2) / 2)));
  const k = n - e; // story scenes before the endings
  const said = cleanWords(idea ?? "").join(" ").slice(0, 240);
  const hero = fakeHero(idea) ? cap(fakeHero(idea)) : "Wren";
  const place = cleanWords(setting ?? "").join(" ").slice(0, 60) || (said ? "the place it happens" : "the island");
  const seed = hash(said);
  const id = (i: number) => (i === 0 ? "dock" : `scene_${i + 1}`);
  const end = (j: number) => `ending_${j + 1}`;
  const nodes: Record<string, Node> = {};
  let next = 0; // the next ending that still needs a way in
  for (let i = 0; i < k; i++) {
    const last = i === k - 1;
    const exits = last ? Array.from({ length: Math.max(1, e - next) }, (_, j) => end(Math.min(next + j, e - 1))) : [end(Math.min(next, e - 1))];
    next += exits.length;
    const first = said ? `${cap(said)}. It begins in ${place}.` : "Fog swallows the harbour. A single light blinks on the island.";
    nodes[id(i)] = {
      lines: [
        { text: i === 0 ? first : CLUES[(seed + i) % CLUES.length]!(hero, place) },
        { speaker: i % 2 ? "voice" : "hero", text: i === 0 ? "Someone has to see this through." : "Keep moving. We are close." },
      ],
      choices: [
        ...(last ? [] : [{ text: GOS[(seed + i) % GOS.length]!, go: id(i + 1), ...(i === 0 ? { effects: [{ op: "add" as const, var: "courage", value: 1 }] } : {}) }]),
        ...exits.map((go, j) => ({ text: last ? `Take path ${j + 1}` : ASIDES[(seed + i) % ASIDES.length]!, go })),
      ],
    };
  }
  for (let j = 0; j < e; j++) {
    nodes[end(j)] = {
      lines: [{ text: j === 0 ? `${hero} sees it through. ${said ? `${cap(said)}: settled at last.` : "The light returns, and a ship turns for home."}` : `${hero} leaves ${place}. The story stays open: ending ${j + 1} of ${e}.` }],
      ending: { title: j === 0 ? "Seen Through" : `Ending ${j + 1}`, kind: j === 0 ? "good" : "neutral" },
    };
  }
  return {
    meta: { title: fakeTitle(idea), description: said ? said.slice(0, 120) : "A short drafted story.", start: "dock" },
    variables: { courage: { type: "number", initial: 1, min: 0, max: 5 } },
    speakers: { hero: { name: hero, color: "#e0b93a" }, voice: { name: "A Stranger", color: "#8fb3d9" } },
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
