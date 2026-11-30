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
      { speaker: "guide", text: `Halt. ${n} rooms stand between you and the exit.` },
      { speaker: "guide", text: "Answer right and your torch burns on. Answer wrong and it shrinks. Keep it lit." },
      { text: "Torch: {torch}/5   Score: {score}   Keys: {keys}" },
    ],
    scene: { image: roomImageKey(bank[0].room) },
    next: qId(0),
  };

  bank.forEach((q, i) => {
    const key = roomImageKey(q.room);
    images[key] = `assets/img/${key}.webp`;
    const correctGo = i + 1 < n ? qId(i + 1) : "finale";
    const correctEffects = [{ op: "add", var: "score", value: 1 }];
    if ((i + 1) % KEY_EVERY === 0) correctEffects.push({ op: "add", var: "keys", value: 1 });

    nodes[qId(i)] = {
      lines: [
        { text: lit(`${q.room} (room ${i + 1} of ${n})`) },
        { speaker: "guide", text: lit(q.prompt) },
      ],
      scene: { image: key },
      // All answers unconditional (E009).
      choices: q.choices.map((text, c) =>
        c === q.answer
          ? { text: lit(text), go: correctGo, effects: correctEffects }
          : { text: lit(text), go: rId(i), effects: [{ op: "add", var: "torch", value: -1 }] },
      ),
    };

    nodes[rId(i)] = {
      lines: [
        { speaker: "guide", text: lit(`Wrong. ${q.explain}`) },
        { text: "Your torch shrinks. Torch: {torch}/5" },
      ],
      scene: { image: key, fx: ["torchflicker"] },
      choices: [
        { text: "Try again", go: qId(i) },
        { text: "The flame is dead. Sit in the dark.", go: "torch_out", if: { var: "torch", op: "<=", value: 0 } },
      ],
    };
  });

  nodes.finale = {
    lines: [{ speaker: "guide", text: "The last door opens. Score: {score}. Keys: {keys}. Torch: {torch}/5." }],
    scene: { image: roomImageKey(bank[n - 1].room) },
    choices: [
      { text: "Claim the Warden's crown", go: "ending_good", if: { var: "torch", op: ">=", value: 3 } },
      { text: "Slip out into the dawn", go: "ending_neutral" },
    ],
  };
  // Ending titles are not interpolated by the engine, so the room count is baked in.
  nodes.ending_good = {
    lines: [{ speaker: "guide", text: "Your torch still burns bright. The dungeon is yours. Score: {score}." }],
    ending: { title: `Dungeon Master: all ${n} rooms cleared`, kind: "good" },
  };
  nodes.ending_neutral = {
    lines: [{ speaker: "guide", text: "You walk free, flame low. Score: {score}. Come back and shine brighter." }],
    ending: { title: `Escaped: all ${n} rooms cleared`, kind: "neutral" },
  };
  nodes.torch_out = {
    lines: [
      { text: "The last ember dies. The dark closes in." },
      { speaker: "guide", text: "Score: {score}. The dungeon keeps you." },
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
