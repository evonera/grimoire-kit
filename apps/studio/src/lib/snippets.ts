/**
 * Snippets: ready-made story structures inserted after the selected scene.
 * Each is a pure Story -> Story function (so one edit = one undo step), picks
 * unique ids, declares the variables and speakers it needs, and keeps the
 * story valid. Text in [brackets] is guidance for the user to replace.
 *
 * Wiring: the selected scene's old exit (next, choices or ending) moves to
 * the snippet's last scene, and the selected scene now leads into the
 * snippet. Nothing that was reachable becomes unreachable.
 */
import type { Id, Node, Story, VariableDef } from "@grimoire/engine";
import { uniqueId } from "./ids.ts";
import { LIMITS } from "./limits.ts";

export type SnippetId = "dialogue" | "fork" | "gated" | "quiz" | "stat_ending" | "hub";

export interface SnippetInfo {
  id: SnippetId;
  label: string;
  /** One line shown in the menu. */
  hint: string;
}

export const SNIPPETS: SnippetInfo[] = [
  { id: "dialogue", label: "Dialogue exchange", hint: "Adds three lines between two speakers to this scene." },
  { id: "fork", label: "Choice fork", hint: "Two choices to two new scenes that meet again." },
  { id: "gated", label: "Gated choice", hint: "A choice that shows only after the player finds something, plus a way that is always open." },
  { id: "quiz", label: "Quiz question", hint: "A question, four answers, a retry scene and a score." },
  { id: "stat_ending", label: "Score check ending", hint: "Two endings: a good one if the player scored enough, else the other." },
  { id: "hub", label: "Explore and return", hint: "A place with two rooms to look around and come back from, then move on." },
];

export type SnippetResult = { ok: true; story: Story; focus: Id; added: Id[]; note: string } | { ok: false; message: string };

type Exit = Pick<Node, "next" | "choices" | "ending">;

const exitOf = (n: Node): Exit => (n.choices ? { choices: n.choices } : n.ending ? { ending: n.ending } : n.next !== undefined ? { next: n.next } : { ending: { title: "[The end]" } });
const withoutExit = (n: Node): Omit<Node, "next" | "choices" | "ending"> => {
  const { next: _n, choices: _c, ending: _e, ...rest } = n;
  return rest;
};

/** Pick ids that are free in the story and among each other. */
function ids(story: Story, names: string[]): string[] {
  const taken = new Set(Object.keys(story.nodes));
  return names.map((n) => {
    const id = uniqueId(n, taken);
    taken.add(id);
    return id;
  });
}

/** A variable name that is free, or the existing one if it already has the right type. */
function variable(story: Story, name: string, def: VariableDef): { story: Story; name: string } {
  const have = story.variables[name];
  if (have && have.type === def.type) return { story, name };
  const free = uniqueId(name, Object.keys(story.variables));
  return { story: { ...story, variables: { ...story.variables, [free]: def } }, name: free };
}

/** Two speakers to talk; existing ones are used first, missing ones are added with placeholder names. */
function twoSpeakers(story: Story): { story: Story; a: Id; b: Id } {
  const have = Object.keys(story.speakers ?? {});
  let s = story;
  const need = Math.max(0, 2 - have.length);
  const added: Id[] = [];
  for (let i = 0; i < need; i++) {
    const id = uniqueId(i === 0 && have.length === 0 ? "speaker_a" : "speaker_b", [...have, ...added, ...Object.keys(s.speakers ?? {})]);
    added.push(id);
    s = { ...s, speakers: { ...(s.speakers ?? {}), [id]: { name: i === 0 && have.length === 0 ? "[Speaker A]" : "[Speaker B]", color: i === 0 && have.length === 0 ? "#e0b93a" : "#8fb3d9" } } };
  }
  const all = [...have, ...added];
  return { story: s, a: all[0] as Id, b: all[1] as Id };
}

const put = (story: Story, nodes: Record<Id, Node>): Story => ({ ...story, nodes: { ...story.nodes, ...nodes } });

/** Insert snippet `id` after scene `at`. Its new scenes are listed right after `at`. */
export function insertSnippet(story: Story, at: Id, id: SnippetId): SnippetResult {
  const r = insertRaw(story, at, id);
  if (!r.ok || !r.added.length) return r;
  const fresh = new Set(r.added);
  const nodes: Story["nodes"] = {};
  for (const [k, n] of Object.entries(r.story.nodes)) {
    if (fresh.has(k)) continue;
    nodes[k] = n;
    if (k === at) for (const a of r.added) nodes[a] = r.story.nodes[a] as Node;
  }
  return { ...r, story: { ...r.story, nodes } };
}

function insertRaw(story: Story, at: Id, id: SnippetId): SnippetResult {
  const host = story.nodes[at];
  if (!host) return { ok: false, message: `Scene "${at}" does not exist.` };
  const room = LIMITS.scenes - Object.keys(story.nodes).length;
  const needs: Record<SnippetId, number> = { dialogue: 0, fork: 4, gated: 4, quiz: 3, stat_ending: 3, hub: 4 };
  if (room < needs[id]) return { ok: false, message: `This snippet adds ${needs[id]} scenes; the story can hold only ${room} more (limit ${LIMITS.scenes}).` };
  const exit = exitOf(host);
  const lead = (s: Story, entry: Id): Story => put(s, { [at]: { ...withoutExit(host), next: entry } });

  switch (id) {
    case "dialogue": {
      const sp = twoSpeakers(story);
      const lines = [
        { speaker: sp.a, text: "[First speaker says something that starts the talk.]" },
        { speaker: sp.b, text: "[Second speaker answers. Reveal a feeling or a fact.]" },
        { speaker: sp.a, text: "[First speaker reacts, and the scene moves on.]" },
      ];
      if (host.lines.length + lines.length > 40) return { ok: false, message: "This scene already has many lines. Add a new scene first." };
      return { ok: true, story: put(sp.story, { [at]: { ...host, lines: [...host.lines, ...lines] } }), focus: at, added: [], note: `Added 3 lines to "${at}". Replace the [bracketed] text.` };
    }
    case "fork": {
      const [fork, a, b, merge] = ids(story, ["fork", "fork_left", "fork_right", "fork_merge"]) as [Id, Id, Id, Id];
      const s = put(lead(story, fork), {
        [fork]: { lines: [{ text: "[Describe the moment of decision.]" }], choices: [{ text: "[First option]", go: a }, { text: "[Second option]", go: b }] },
        [a]: { lines: [{ text: "[What happens after the first option.]" }], next: merge },
        [b]: { lines: [{ text: "[What happens after the second option.]" }], next: merge },
        [merge]: { lines: [{ text: "[Both paths meet here. What now?]" }], ...exit },
      });
      return { ok: true, story: s, focus: fork, added: [fork, a, b, merge], note: `Added a fork after "${at}". The story continues from "${merge}".` };
    }
    case "gated": {
      const v = variable(story, "has_item", { type: "boolean", initial: false });
      const [gate, open, other, after] = ids(v.story, ["gate", "gate_open", "gate_other", "gate_after"]) as [Id, Id, Id, Id];
      const s = put(lead(v.story, gate), {
        [gate]: {
          lines: [{ text: "[Describe the obstacle.]" }, { text: `Tip: the first choice shows only when ${v.name} is true. Set it with an effect on an earlier choice.` }],
          choices: [
            { text: "[Use the item]", go: open, if: { var: v.name, op: "==", value: true } },
            // Always available, so the scene can never soft-lock (E009).
            { text: "[Find another way]", go: other },
          ],
        },
        [open]: { lines: [{ text: "[What the item makes possible.]" }], next: after },
        [other]: { lines: [{ text: "[The harder way around.]" }], next: after },
        [after]: { lines: [{ text: "[Either way, the story goes on.]" }], ...exit },
      });
      return { ok: true, story: s, focus: gate, added: [gate, open, other, after], note: `Added a gated choice that checks "${v.name}". Set it to true somewhere earlier.` };
    }
    case "quiz": {
      const v = variable(story, "score", { type: "number", initial: 0, min: 0 });
      const [q, retry, right] = ids(v.story, ["quiz_question", "quiz_retry", "quiz_right"]) as [Id, Id, Id];
      const s = put(lead(v.story, q), {
        [q]: {
          lines: [{ text: "[Write the question.]" }],
          choices: [
            { text: "[Right answer]", go: right, effects: [{ op: "add", var: v.name, value: 1 }] },
            { text: "[Wrong answer 1]", go: retry },
            { text: "[Wrong answer 2]", go: retry },
            { text: "[Wrong answer 3]", go: retry },
          ],
        },
        [retry]: { lines: [{ text: "[Not quite. Explain the right answer in one line.]" }], choices: [{ text: "Try again", go: q }] },
        [right]: { lines: [{ text: `[Well done!] Score: {${v.name}}.` }], ...exit },
      });
      return { ok: true, story: s, focus: q, added: [q, retry, right], note: `Added a quiz question. A right answer adds 1 to "${v.name}".` };
    }
    case "stat_ending": {
      const v = variable(story, "courage", { type: "number", initial: 0, min: 0, max: 10 });
      const [check, high, low] = ids(v.story, ["stat_check", "ending_high", "ending_low"]) as [Id, Id, Id];
      const endings: Record<Id, Node> = {
        [check]: {
          lines: [{ text: `[The final test.] Tip: the first choice shows when ${v.name} is 3 or more. Raise it with "add" effects on earlier choices.` }],
          choices: [
            { text: "[Face it bravely]", go: high, if: { var: v.name, op: ">=", value: 3 } },
            { text: "[Do what you can]", go: low },
          ],
        },
        [high]: { lines: [{ text: "[The ending for a high score.]" }], ending: { title: "[High ending]", kind: "good" } },
        [low]: { lines: [{ text: "[The ending for a low score.]" }], ending: { title: "[Low ending]", kind: "neutral" } },
      };
      // An ending scene hands over its exit. Otherwise the check is offered as an extra choice, so nothing is cut off.
      let s: Story;
      if (host.ending) s = put(lead(v.story, check), endings);
      else {
        const choices = host.choices ?? [{ text: "[Continue]", go: host.next as Id }];
        if (choices.length >= 6) return { ok: false, message: "This scene already has many choices. Add the check to another scene." };
        s = put(v.story, { ...endings, [at]: { ...withoutExit(host), choices: [...choices, { text: "[Go to the final test]", go: check }] } });
      }
      return { ok: true, story: s, focus: check, added: [check, high, low], note: `Added two endings split by "${v.name}".` };
    }
    case "hub": {
      const [hub, a, b, out] = ids(story, ["hub", "hub_room_a", "hub_room_b", "hub_exit"]) as [Id, Id, Id, Id];
      const s = put(lead(story, hub), {
        [hub]: {
          lines: [{ text: "[Describe the central place. Where can the player go?]" }],
          choices: [
            { text: "[Visit the first room]", go: a },
            { text: "[Visit the second room]", go: b },
            { text: "[Move on]", go: out },
          ],
        },
        [a]: { lines: [{ text: "[What is in the first room?]" }], next: hub },
        [b]: { lines: [{ text: "[What is in the second room?]" }], next: hub },
        [out]: { lines: [{ text: "[The player leaves the hub.]" }], ...exit },
      });
      return { ok: true, story: s, focus: hub, added: [hub, a, b, out], note: `Added a hub after "${at}". Rooms lead back; "[Move on]" continues the story.` };
    }
  }
}
