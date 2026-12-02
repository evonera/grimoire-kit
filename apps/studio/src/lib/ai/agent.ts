/**
 * Story agent: ask the model for a story in the Grimoire format, check it
 * with the engine and the Studio's import rules, and send the exact problems
 * back for a fix. At most MAX_ROUNDS model calls. Pure apart from `ask`.
 */
import { loadStoryFromObject, validate } from "@grimoire/engine";
import type { Diagnostic, Node, Story } from "@grimoire/engine";
import { importStory } from "../io.ts";
import { LIMITS } from "../limits.ts";
import { NODE_SCHEMA, STORY_SCHEMA } from "./schema.ts";
import type { TextRequest, TextResult } from "./types.ts";

export const MAX_ROUNDS = 3;

export interface Idea {
  idea: string;
  genre: string;
  setting: string;
  length: "short" | "medium";
  scenes: number;
  endings: number;
  /** 0 for no quiz. */
  quizQuestions: number;
}

export type Ask = (req: TextRequest) => Promise<TextResult>;

/** `first` is the first problem in plain words (fixing and failed only). */
export type Progress = { round: number; problems: number; status: "asking" | "checking" | "fixing" | "done" | "failed"; first?: string };

/** One validator problem in plain words, for the progress log ("E001 in node ..." means nothing to a teacher). */
export function plainProblem(p?: string): string | undefined {
  if (!p) return undefined;
  const says: Record<string, string> = {
    E000: "the story is not shaped the way the Studio expects",
    E001: "a choice points to a scene that does not exist",
    E002: "a scene does not have exactly one way on",
    E003: "a scene can never be reached",
    E004: "a line uses a name that was never set up",
    E005: "a scene uses a picture or sound that is missing",
    E006: "a value is out of range",
    E007: "a fixed value is being changed",
    E008: "a scene leads nowhere, so the player could never finish",
    E009: "a scene has no choice that is always open",
    E010: "a number is changed on something that is not a number",
    E011: "the story has no valid starting scene",
    E013: "a status bar uses a variable that is missing or is not a number",
    E012: "the theme has a bad colour or font, or its text is hard to read",
  };
  const code = /^(E\d{3})/.exec(p)?.[1];
  return code ? (says[code] ?? "a story rule is broken") : p.slice(0, 80);
}

const RULES = `Write the story as JSON in the Grimoire format.
Rules the engine checks:
- meta.start and every "go" and "next" must be keys of nodes.
- Each node has lines and exactly ONE of: choices (1 to 4), next, or ending.
- Every node must be reachable from meta.start, and every node must be able to reach an ending.
- Every variable used in a condition ("if"), an effect or "{name}" in text must be declared in variables with a type and initial value. "add" only works on number variables.
- Every line speaker must be a key of speakers. Speaker colours are exactly #rrggbb.
- Do not make all choices of a node conditional; at least one choice must always be available.
- All ids are lowercase letters, digits and underscores, starting with a letter.
- Line text at most ${LIMITS.lineText} characters, choice text at most ${LIMITS.choiceText}, names at most ${LIMITS.name}.
- Do not include assets, images, music or sound.`;

export function draftPrompt(i: Idea): string {
  const quiz = i.quizQuestions > 0 ? `\nMake it a quiz: ${i.quizQuestions} questions, each its own node with one correct and two or three wrong answers as choices. Track the score in a number variable "score" with "add" effects, and branch the endings on the score.` : "";
  return `${RULES}

The user's idea: ${i.idea.trim() || "surprise me"}
Genre: ${i.genre || "any"}. Setting: ${i.setting || "any"}.
Length: ${i.length}, about ${i.scenes} scenes and ${i.endings} different endings.${quiz}`;
}

export function repairPrompt(i: Idea, previous: unknown, problems: string[]): string {
  return `${draftPrompt(i)}

Your previous story had these problems. FIX THESE PROBLEMS and return the whole corrected story:
${problems.map((p) => `- ${p}`).join("\n")}

Previous story:
${JSON.stringify(previous).slice(0, 60_000)}`;
}

/** Strip what generated text must not carry (assets, sprites, $schema), so only the story itself remains. */
export function sanitize(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return raw;
  const { assets: _a, $schema: _s, ...rest } = raw as Record<string, unknown>;
  // The Studio writes the AI disclosure; the model may not set an author.
  if (rest.meta && typeof rest.meta === "object") {
    const { author: _au, ...meta } = rest.meta as Record<string, unknown>;
    rest.meta = meta;
  }
  const speakers = rest.speakers as Record<string, Record<string, unknown>> | undefined;
  if (speakers && typeof speakers === "object") {
    rest.speakers = Object.fromEntries(
      Object.entries(speakers).map(([k, v]) => {
        if (typeof v !== "object" || v === null) return [k, v];
        const { sprite: _sp, ...sv } = v;
        return [k, sv];
      }),
    );
  }
  const nodes = rest.nodes as Record<string, Record<string, unknown>> | undefined;
  if (nodes && typeof nodes === "object") {
    rest.nodes = Object.fromEntries(
      Object.entries(nodes).map(([k, n]) => {
        if (typeof n !== "object" || n === null) return [k, n];
        const scene = n.scene as Record<string, unknown> | undefined;
        if (!scene) return [k, n];
        const { image: _i, music: _m, sfx: _x, ...sc } = scene;
        return [k, Object.keys(sc).length ? { ...n, scene: sc } : (({ scene: _sc, ...nn }) => nn)(n)];
      }),
    );
  }
  return rest;
}

/** Everything wrong with a candidate story, in words the model can act on. Empty means it opens cleanly. */
export function problemsOf(raw: unknown): { story: Story | null; problems: string[] } {
  const loaded = loadStoryFromObject(raw);
  if (!loaded.story) return { story: null, problems: loaded.diagnostics.map((d) => d.message) };
  const errors: Diagnostic[] = validate(loaded.story).filter((d) => d.severity === "error");
  const problems = errors.map((d) => `${d.code}${d.nodeId ? ` in node "${d.nodeId}"` : ""}: ${d.message}`);
  if (problems.length === 0) {
    // The same rules as a file import: limits, colours, asset URLs.
    const imported = importStory(JSON.stringify(loaded.story));
    if (!imported.ok) problems.push(imported.message);
  }
  return { story: loaded.story, problems };
}

export type DraftResult = { ok: true; story: Story; rounds: number } | { ok: false; message: string; rounds: number; problems: string[] };

/** Draft, check, repair. Calls `ask` at most MAX_ROUNDS times. */
export async function draftStory(idea: Idea, ask: Ask, onProgress: (p: Progress) => void = () => {}): Promise<DraftResult> {
  let previous: unknown = null;
  let problems: string[] = [];
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    onProgress({ round, problems: problems.length, status: "asking" });
    const prompt = round === 1 ? draftPrompt(idea) : repairPrompt(idea, previous, problems);
    const res = await ask({ prompt, schema: STORY_SCHEMA, attempt: round, purpose: "draft" });
    previous = sanitize(res.json);
    onProgress({ round, problems: problems.length, status: "checking" });
    const checked = problemsOf(previous);
    problems = checked.problems;
    if (checked.story && problems.length === 0) {
      onProgress({ round, problems: 0, status: "done" });
      return { ok: true, story: checked.story, rounds: round };
    }
    onProgress({ round, problems: problems.length, status: round < MAX_ROUNDS ? "fixing" : "failed", first: plainProblem(problems[0]) });
  }
  return { ok: false, message: `After ${MAX_ROUNDS} drafts the story still had ${problems.length} problem(s).`, rounds: MAX_ROUNDS, problems };
}

// ─── Improve one scene ───────────────────────────────────────────────────────

export function improvePrompt(story: Story, id: string, wish: string): string {
  const node = story.nodes[id];
  return `${RULES}

Rewrite ONE node of this story and return only that node as JSON.
The user wants: ${wish.trim() || "make the writing more vivid and add a meaningful choice if it fits"}.
Keep the same exit type unless adding a choice. Only use node ids, variables and speakers that already exist:
nodes: ${Object.keys(story.nodes).join(", ")}
variables: ${Object.keys(story.variables).join(", ") || "(none)"}
speakers: ${Object.keys(story.speakers ?? {}).join(", ") || "(none)"}

The node "${id}" now:
${JSON.stringify(node)}`;
}

export type ImproveResult = { ok: true; node: Node } | { ok: false; message: string };

/** Ask for a rewrite of one scene and check that the story still opens with it. */
export async function improveScene(story: Story, id: string, wish: string, ask: Ask): Promise<ImproveResult> {
  const before = story.nodes[id];
  if (!before) return { ok: false, message: `Scene "${id}" does not exist.` };
  const res = await ask({ prompt: improvePrompt(story, id, wish), schema: NODE_SCHEMA, attempt: 1, purpose: "improve" });
  const raw = res.json as Node;
  // Keep the scene's own art and sound; the model only writes words and links.
  const node: Node = before.scene ? { ...raw, scene: { ...before.scene, ...(raw?.scene?.fx ? { fx: raw.scene.fx } : {}) } } : (({ scene: _s, ...r }) => r)(raw ?? ({} as Node));
  const candidate: Story = { ...story, nodes: { ...story.nodes, [id]: node } };
  const loaded = loadStoryFromObject(candidate);
  if (!loaded.story) return { ok: false, message: "The answer was not a scene." };
  // Any NEW error anywhere (orphaned scenes, dead ends) refuses the rewrite.
  const sig = (d: Diagnostic) => `${d.code}|${d.nodeId ?? ""}|${d.message}`;
  const had = new Set(validate(story).filter((d) => d.severity === "error").map(sig));
  const newErrors = validate(candidate).filter((d) => d.severity === "error" && !had.has(sig(d)));
  if (newErrors.length) {
    const where = [...new Set(newErrors.map((d) => d.nodeId).filter(Boolean))].slice(0, 4).join(", ");
    return { ok: false, message: `The suggestion would break the story (${newErrors.length} new problem${newErrors.length === 1 ? "" : "s"}${where ? ` in ${where}` : ""}): ${newErrors[0]?.message}. Nothing was changed.` };
  }
  const imported = importStory(JSON.stringify(candidate));
  if (!imported.ok) return { ok: false, message: imported.message };
  return { ok: true, node };
}

/** Line-level before/after for the review dialog. */
export function sceneDiff(before: Node, after: Node): Array<{ kind: "same" | "removed" | "added"; text: string }> {
  const render = (n: Node): string[] => [
    ...n.lines.map((l) => `${l.speaker ? `${l.speaker}: ` : ""}${l.text}`),
    ...(n.choices ?? []).map((c) => `Choice: ${c.text} -> ${c.go}${c.if ? " (conditional)" : ""}`),
    ...(n.next ? [`Next: ${n.next}`] : []),
    ...(n.ending ? [`Ending: ${n.ending.title}${n.ending.kind ? ` (${n.ending.kind})` : ""}`] : []),
  ];
  const a = render(before);
  const b = render(after);
  const inB = new Set(b);
  const inA = new Set(a);
  return [...a.map((t) => ({ kind: inB.has(t) ? ("same" as const) : ("removed" as const), text: t })), ...b.filter((t) => !inA.has(t)).map((t) => ({ kind: "added" as const, text: t }))];
}
