#!/usr/bin/env node
/**
 * Compile questions.json into a Grimoire story (story.json).
 * Usage: node scripts/compile.mjs [questions.json] [story.json]
 * Uses only the public story format: no engine changes, no custom node kinds.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const KEY_EVERY = 5;

/** "The Resolver Crypt" -> "bg_resolver_crypt" */
function roomImageKey(room) {
  const slug = String(room)
    .toLowerCase()
    .replace(/\b(the|of)\b/g, " ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `bg_${slug || "room"}`;
}

/** Opaque fx name per room; the app CSS paints a backdrop for `gk-fx-room_<slug>`. */
const sceneFor = (room, fx = []) => ({
  image: roomImageKey(room),
  fx: [...fx, roomImageKey(room).replace(/^bg_/, "room_")],
});

/** Warden reactions to a wrong answer. Picked by question id, never random. */
const WRONG = [
  "The stones groan. Wrong.",
  "Your flame gutters. That was not it.",
  "Nothing opens. Think again.",
  "The Warden laughs, low and dry. No.",
];
const variant = (id) => [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % WRONG.length;

/**
 * The engine has no escape for "{name}" interpolation, so a question that
 * contains e.g. "{a}" would fail E004. A word joiner (U+2060, invisible)
 * after "{" breaks the token without changing how the text reads.
 */
const lit = (t) => t.replace(/\{/g, "{\u2060");

/** Reject a bad bank early, with a message that names the question. */
function checkBank(bank) {
  if (!Array.isArray(bank) || bank.length === 0) throw new Error("questions: need a non-empty array");
  const seen = new Set();
  bank.forEach((q, i) => {
    const at = `question #${i + 1}`;
    for (const k of ["id", "room", "prompt", "explain"]) {
      if (typeof q?.[k] !== "string" || q[k] === "") throw new Error(`${at}: "${k}" must be a non-empty string`);
    }
    if (seen.has(q.id)) throw new Error(`${at}: duplicate id "${q.id}"`);
    seen.add(q.id);
    if (!Array.isArray(q.choices) || q.choices.length < 2 || q.choices.some((c) => typeof c !== "string" || c === "")) {
      throw new Error(`${at}: "choices" must hold at least 2 non-empty strings`);
    }
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) {
      throw new Error(`${at}: "answer" must be a valid choice index`);
    }
  });
}

/** @param {Array<{id:string,room:string,prompt:string,choices:string[],answer:number,explain:string}>} bank */
export function compile(bank) {
  checkBank(bank);
  const n = bank.length;
  const images = {};
  const nodes = {};
  const qId = (i) => `q${i + 1}`;
  const rId = (i) => `r${i + 1}`;

  nodes.intro = {
    lines: [
      { speaker: "guide", text: `Halt, delver. ${n} rooms stand between you and the exit.` },
      { speaker: "guide", text: "Answer true and your torch burns on. Answer false and it shrinks. Keep it lit." },
    ],
    scene: sceneFor(bank[0].room),
    next: qId(0),
  };

  bank.forEach((q, i) => {
    const key = roomImageKey(q.room);
    images[key] = `assets/img/${key}.svg`;
    const correctGo = i + 1 < n ? qId(i + 1) : "finale";
    const correctEffects = [{ op: "add", var: "score", value: 1 }];
    if ((i + 1) % KEY_EVERY === 0) correctEffects.push({ op: "add", var: "keys", value: 1 });

    nodes[qId(i)] = {
      lines: [
        { text: lit(`${q.room} (room ${i + 1} of ${n})`) },
        { speaker: "guide", text: lit(q.prompt) },
      ],
      scene: sceneFor(q.room),
      // All answers unconditional (E009).
      choices: q.choices.map((text, c) =>
        c === q.answer
          ? { text: lit(text), go: correctGo, effects: correctEffects }
          : { text: lit(text), go: rId(i), effects: [{ op: "add", var: "torch", value: -1 }] },
      ),
    };

    nodes[rId(i)] = {
      lines: [
        { speaker: "guide", text: WRONG[variant(q.id)] },
        { speaker: "guide", text: lit(`The wall reads: ${q.explain}`) },
      ],
      scene: sceneFor(q.room, ["torchflicker"]),
      choices: [
        // "Try again" needs a torch left. The other choice is always there (an all-conditional list is E009),
        // so a run with 0 torches can only end.
        { text: "Try again", go: qId(i), if: { var: "torch", op: ">", value: 0 } },
        // Sitting down puts the flame out, so the torch meter agrees with the "Lost in the dark" ending.
        { text: "Stop and sit in the dark", go: "torch_out", effects: [{ op: "set", var: "torch", value: 0 }] },
      ],
    };
  });

  // Ranks follow the torch. Score cannot rank: a wrong answer repeats the room,
  // so every finished run has score == number of rooms.
  nodes.finale = {
    lines: [
      { speaker: "guide", text: "The last door grinds open. Cold air, and a grey sky beyond." },
      { text: "Score {score}. Keys {keys}." },
    ],
    scene: sceneFor(bank[n - 1].room),
    choices: [
      { text: "Claim the Warden's crown", go: "ending_torchbearer", if: { var: "torch", op: ">=", value: 5 } },
      { text: "Claim the Warden's crown", go: "ending_delver", if: { all: [{ var: "torch", op: ">=", value: 3 }, { var: "torch", op: "<", value: 5 }] } },
      { text: "Slip out into the dawn", go: "ending_cartographer" },
    ],
  };
  const done = `You cleared ${n} rooms. Score {score}. Keys {keys}.`;
  nodes.ending_torchbearer = {
    lines: [
      { speaker: "guide", text: "Your torch burns at full. The dungeon bows to you." },
      { text: done },
      { text: "Rank: Torchbearer." },
    ],
    ending: { title: "The Warden's crown", kind: "good" },
  };
  nodes.ending_delver = {
    lines: [
      { speaker: "guide", text: "A few scars, a steady flame. The crown fits." },
      { text: done },
      { text: "Rank: Delver." },
    ],
    ending: { title: "The Warden's crown", kind: "good" },
  };
  nodes.ending_cartographer = {
    lines: [
      { speaker: "guide", text: "You walk free, flame low. Come back and shine brighter." },
      { text: done },
      { text: "Rank: Cartographer." },
    ],
    ending: { title: "Out into the dawn", kind: "neutral" },
  };
  nodes.torch_out = {
    lines: [
      { text: "The flame dies. The dark closes in." },
      { speaker: "guide", text: "Score {score}. The dungeon keeps you." },
      { text: "Rank: Buried." },
    ],
    ending: { title: "Lost in the dark", kind: "bad" },
  };

  return {
    $schema: "../../packages/engine/schema/story.schema.json",
    meta: {
      title: "Exam Dungeon",
      author: "Grimoire Kit sample",
      description: "A study game: each room asks one question. Wrong answers dim your torch.",
      version: 1,
      theme: "dungeon",
      start: "intro",
    },
    variables: {
      torch: { type: "number", initial: 5, min: 0, max: 5 },
      score: { type: "number", initial: 0, min: 0 },
      keys: { type: "number", initial: 0, min: 0 },
    },
    speakers: { guide: { name: "Dungeon Warden", color: "#e8863a" } },
    assets: { images },
    nodes,
  };
}

const here = dirname(fileURLToPath(import.meta.url));
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const src = resolve(process.argv[2] ?? resolve(here, "../questions.json"));
  const out = resolve(process.argv[3] ?? resolve(here, "../story.json"));
  const story = compile(JSON.parse(readFileSync(src, "utf-8")));
  writeFileSync(out, JSON.stringify(story, null, 2) + "\n");
  console.log(`compiled ${Object.keys(story.nodes).length} nodes -> ${out}`);
}
