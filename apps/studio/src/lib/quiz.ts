/**
 * Quiz builder: a list of questions in, a Grimoire story out. A pure port of
 * the idea in apps/exam-dungeon/scripts/compile.mjs (not an import): one room
 * per question, a retry room with the explanation, a life lost on a wrong
 * answer, a score and rank endings. Uses only the public story format.
 *
 * Score counts questions answered right on the FIRST try: a retry goes to a
 * copy of the question whose right answer gives no point. That lets a pass
 * mark mean something (in compile.mjs every finished run had full score).
 */
import type { Choice, Node, Story } from "@grimoire/engine";
import { LIMITS } from "./limits.ts";

export interface QuizQuestion {
  prompt: string;
  /** Exactly 4 answers. */
  answers: [string, string, string, string];
  /** Index of the right answer, 0 to 3. */
  correct: number;
  /** One line shown in the retry room. */
  explain: string;
}

export interface QuizSpec {
  title: string;
  questions: QuizQuestion[];
  /** Wrong answers allowed before the run ends. */
  lives: number;
  /** First-try right answers needed to pass. */
  passMark: number;
  /** Optional backdrops (key -> URL), cycled over the questions. */
  backdrops?: Record<string, string>;
}

export const QUIZ_LIMITS = { questions: 30, lives: 9, explain: 300, prompt: 400 } as const;

/**
 * The engine has no escape for "{name}" interpolation, so text with "{a}"
 * would fail E004. A word joiner (U+2060, invisible) after "{" breaks the
 * token without changing how it reads. Same trick as compile.mjs.
 */
export const lit = (t: string): string => t.replace(/\{/g, "{\u2060");

const WRONG = ["Not quite.", "That is not it.", "Close, but no.", "Have another look."];

/** Length after escaping: what the compiled story stores. Each "{" counts twice. */
const size = (t: string): number => lit(t).length;
const over = (t: string, max: number): string => `over ${max} characters${t.includes("{") ? " (each { counts twice)" : ""}`;

/** Problems with a spec, in words a teacher can act on. Empty means it compiles. */
export function quizProblems(spec: QuizSpec): string[] {
  const out: string[] = [];
  if (!spec.title.trim()) out.push("Give the quiz a title.");
  if (size(spec.title) > LIMITS.name) out.push(`The title is ${over(spec.title, LIMITS.name)}.`);
  const n = spec.questions.length;
  if (n < 1) out.push("Add at least one question.");
  if (n > QUIZ_LIMITS.questions) out.push(`A quiz can have at most ${QUIZ_LIMITS.questions} questions.`);
  if (!Number.isInteger(spec.lives) || spec.lives < 1 || spec.lives > QUIZ_LIMITS.lives) out.push(`Lives must be a whole number from 1 to ${QUIZ_LIMITS.lives}.`);
  if (!Number.isInteger(spec.passMark) || spec.passMark < 0 || spec.passMark > n) out.push(`The pass mark must be a whole number from 0 to ${n}.`);
  spec.questions.forEach((q, i) => {
    const at = `Question ${i + 1}`;
    if (!q.prompt.trim()) out.push(`${at}: write the question.`);
    if (size(q.prompt) > QUIZ_LIMITS.prompt) out.push(`${at}: the question is ${over(q.prompt, QUIZ_LIMITS.prompt)}.`);
    if (q.answers.length !== 4) out.push(`${at}: needs exactly 4 answers.`);
    q.answers.forEach((a, j) => {
      if (!a.trim()) out.push(`${at}: answer ${"ABCD"[j]} is empty.`);
      if (size(a) > LIMITS.choiceText) out.push(`${at}: answer ${"ABCD"[j]} is ${over(a, LIMITS.choiceText)}.`);
    });
    if (new Set(q.answers.map((a) => a.trim().toLowerCase())).size !== q.answers.length) out.push(`${at}: two answers are the same.`);
    if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct > 3) out.push(`${at}: pick which answer is right.`);
    if (!q.explain.trim()) out.push(`${at}: add a one-line explanation for the retry room.`);
    if (size(q.explain) > QUIZ_LIMITS.explain) out.push(`${at}: the explanation is ${over(q.explain, QUIZ_LIMITS.explain)}.`);
  });
  return out;
}

/** Compile a spec into a story. Throws with the first problem if the spec is not valid. */
export function compileQuiz(spec: QuizSpec): Story {
  const problems = quizProblems(spec);
  if (problems.length) throw new Error(problems[0]);
  const n = spec.questions.length;
  const keys = Object.keys(spec.backdrops ?? {});
  const used = new Set<string>();
  const sceneFor = (i: number): Node["scene"] | undefined => {
    if (keys.length === 0) return undefined;
    const k = keys[i % keys.length] as string;
    used.add(k);
    return { image: k };
  };
  const q = (i: number) => `q${i + 1}`;
  const again = (i: number) => `q${i + 1}_again`;
  const retry = (i: number) => `q${i + 1}_retry`;
  const nextOf = (i: number) => (i + 1 < n ? q(i + 1) : "results");
  const nodes: Record<string, Node> = {};

  nodes.intro = {
    lines: [
      { speaker: "host", text: lit(`Welcome to ${spec.title}. ${n} question${n === 1 ? "" : "s"} wait for you.`) },
      { speaker: "host", text: `You have ${spec.lives} li${spec.lives === 1 ? "fe" : "ves"}. A wrong answer costs one. Answer right the first time to score.` },
    ],
    ...(sceneFor(0) ? { scene: sceneFor(0) } : {}),
    next: q(0),
  };

  spec.questions.forEach((item, i) => {
    const scene = sceneFor(i);
    const answers = (scored: boolean): Choice[] =>
      item.answers.map((text, c) =>
        c === item.correct
          ? { text: lit(text.trim()), go: nextOf(i), ...(scored ? { effects: [{ op: "add" as const, var: "score", value: 1 }] } : {}) }
          : { text: lit(text.trim()), go: retry(i), effects: [{ op: "add" as const, var: "lives", value: -1 }] },
      );
    const head = { text: `Question ${i + 1} of ${n}` };
    nodes[q(i)] = { lines: [head, { speaker: "host", text: lit(item.prompt.trim()) }], ...(scene ? { scene } : {}), choices: answers(true) };
    nodes[again(i)] = { lines: [{ text: `Question ${i + 1} of ${n}, second look` }, { speaker: "host", text: lit(item.prompt.trim()) }], ...(scene ? { scene } : {}), choices: answers(false) };
    nodes[retry(i)] = {
      lines: [
        { speaker: "host", text: WRONG[i % WRONG.length] as string },
        { speaker: "host", text: lit(item.explain.trim()) },
        { text: "Lives left: {lives}." },
      ],
      ...(scene ? { scene } : {}),
      // "Try again" needs a life left. "See your result" is always there, so the scene can never
      // soft-lock (E009) and a run with 0 lives must end.
      choices: [
        { text: "Try again", go: again(i), if: { var: "lives", op: ">", value: 0 } },
        { text: "Stop and see your result", go: "out_of_lives" },
      ],
    };
  });

  // One ending per passing score, so the card itself says "Passed: 4 of 5". Every rank choice has an
  // exact condition, so nobody can pick a lower rank; "Start over" is the always-there choice (E009).
  const pm = spec.passMark;
  const rankChoices: Choice[] = [];
  if (pm > 0) rankChoices.push({ text: "See your rank", go: "rank_finished", if: { var: "score", op: "<", value: pm } });
  for (let k = pm; k < n; k++) {
    rankChoices.push({ text: "See your rank", go: `rank_pass_${k}`, if: { var: "score", op: "==", value: k } });
    nodes[`rank_pass_${k}`] = { lines: [{ speaker: "host", text: `You passed with ${k} of ${n}.` }], ending: { title: `Passed: ${k} of ${n}`, kind: "good" } };
  }
  rankChoices.push({ text: "See your rank", go: "rank_perfect", if: { var: "score", op: ">=", value: n } });
  rankChoices.push({
    text: "Start over",
    go: "intro",
    effects: [
      { op: "set", var: "score", value: 0 },
      { op: "set", var: "lives", value: spec.lives },
    ],
  });
  nodes.results = {
    lines: [{ speaker: "host", text: "That was the last question." }, { text: `First-try score: {score} of ${n}. Pass mark: ${pm}.` }],
    choices: rankChoices,
  };
  nodes.rank_perfect = { lines: [{ speaker: "host", text: `Every question right the first time.` }], ending: { title: `Perfect: ${n} of ${n}`, kind: "secret" } };
  if (pm > 0) nodes.rank_finished = { lines: [{ speaker: "host", text: `You finished with {score} of ${n}. The pass mark is ${pm}. Try again to beat it.` }], ending: { title: `Not passed yet (pass mark ${pm} of ${n})`.slice(0, LIMITS.name), kind: "neutral" } };
  nodes.out_of_lives = { lines: [{ speaker: "host", text: "The quiz ends here. Read the explanations and try again." }, { text: "Score: {score}. Lives left: {lives}." }], ending: { title: "Quiz over", kind: "bad" } };

  const images = Object.fromEntries(Object.entries(spec.backdrops ?? {}).filter(([k]) => used.has(k)));
  return {
    meta: { title: spec.title.trim().slice(0, LIMITS.name), description: `A quiz with ${n} question${n === 1 ? "" : "s"}, made with the Studio quiz builder.`, version: 1, start: "intro" },
    variables: {
      lives: { type: "number", initial: spec.lives, min: 0, max: spec.lives },
      score: { type: "number", initial: 0, min: 0, max: n },
    },
    speakers: { host: { name: "Quizmaster", color: "#e8863a" } },
    ...(Object.keys(images).length ? { assets: { images } } : {}),
    nodes,
  };
}

// ─── CSV ────────────────────────────────────────────────────────────────────

export type CsvResult = { ok: true; questions: QuizQuestion[] } | { ok: false; errors: string[] };

/** Largest CSV text read, pasted or uploaded. 30 questions fit in far less. */
export const CSV_MAX_CHARS = 200_000;
/** Errors shown at most; the rest are counted. */
const MAX_ERRORS = 20;

interface CsvRow {
  /** Line the row starts on, 1-based. */
  line: number;
  cells: string[];
}

/**
 * Read CSV in one pass (RFC 4180): commas split cells, CRLF or LF end rows, a quoted cell may hold
 * commas, newlines and "" for a quote. `unclosed` is the line of a row whose quote never closes.
 */
function readCsv(text: string): { rows: CsvRow[]; unclosed?: number } {
  const rows: CsvRow[] = [];
  let cells: string[] = [];
  let cur = "";
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  const endCell = () => {
    cells.push(cur.trim());
    cur = "";
  };
  const endRow = () => {
    endCell();
    if (cells.some((c) => c !== "")) rows.push({ line: rowLine, cells });
    cells = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else {
        if (ch === "\n") line++;
        if (ch !== "\r") cur += ch;
      }
    } else if (ch === '"' && cur.trim() === "") {
      cur = "";
      quoted = true;
    } else if (ch === ",") endCell();
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      endRow();
      line++;
      rowLine = line;
    } else cur += ch;
  }
  if (quoted) return { rows, unclosed: rowLine };
  endRow();
  return { rows };
}

const HEADER = ["prompt", "a", "b", "c", "d", "answer", "explain"];

/**
 * Parse `prompt,a,b,c,d,answer,explain` rows. `answer` is A, B, C or D (or 1 to 4).
 * A header row is optional. Quoted cells may hold commas, "" and line breaks. Every bad row is
 * reported with the line it starts on, up to 20 errors.
 */
export function parseQuizCsv(text: string): CsvResult {
  if (text.length > CSV_MAX_CHARS) return { ok: false, errors: [`This text is over ${CSV_MAX_CHARS / 1000}k characters. A quiz has at most ${QUIZ_LIMITS.questions} questions.`] };
  const errors: string[] = [];
  const questions: QuizQuestion[] = [];
  const { rows, unclosed } = readCsv(text.replace(/^\uFEFF/, ""));
  rows.forEach(({ line, cells }, idx) => {
    if (idx === 0 && cells.map((x) => x.toLowerCase()).join(",") === HEADER.join(",")) return;
    if (cells.length !== 7) return void errors.push(`Line ${line}: expected 7 columns (prompt,a,b,c,d,answer,explain), found ${cells.length}.`);
    const [prompt, a, b, c, d, answer, explain] = cells as [string, string, string, string, string, string, string];
    const letter = answer.toUpperCase();
    const correct = letter.length === 1 && "ABCD".includes(letter) ? "ABCD".indexOf(letter) : ["1", "2", "3", "4"].indexOf(answer);
    const q: QuizQuestion = { prompt, answers: [a, b, c, d], correct, explain };
    const rowProblems: string[] = [];
    if (correct < 0) rowProblems.push(`the answer must be A, B, C or D, not "${answer.slice(0, 10)}"`);
    if (!prompt) rowProblems.push("the question is empty");
    if (size(prompt) > QUIZ_LIMITS.prompt) rowProblems.push(`the question is ${over(prompt, QUIZ_LIMITS.prompt)}`);
    [a, b, c, d].forEach((x, j) => {
      if (!x) rowProblems.push(`answer ${"ABCD"[j]} is empty`);
      if (size(x) > LIMITS.choiceText) rowProblems.push(`answer ${"ABCD"[j]} is ${over(x, LIMITS.choiceText)}`);
    });
    if (new Set([a, b, c, d].map((x) => x.toLowerCase())).size < 4) rowProblems.push("two answers are the same");
    if (!explain) rowProblems.push("the explanation is empty");
    if (size(explain) > QUIZ_LIMITS.explain) rowProblems.push(`the explanation is ${over(explain, QUIZ_LIMITS.explain)}`);
    if (rowProblems.length) errors.push(`Line ${line}: ${rowProblems.join("; ")}.`);
    else questions.push(q);
  });
  if (unclosed !== undefined) errors.push(`Line ${unclosed}: a quote is not closed.`);
  if (!errors.length && questions.length === 0) errors.push("No questions found. Use one row per question: prompt,a,b,c,d,answer,explain");
  if (questions.length > QUIZ_LIMITS.questions) errors.push(`Found ${questions.length} questions; the limit is ${QUIZ_LIMITS.questions}.`);
  if (errors.length > MAX_ERRORS) return { ok: false, errors: [...errors.slice(0, MAX_ERRORS), `…and ${errors.length - MAX_ERRORS} more.`] };
  return errors.length ? { ok: false, errors } : { ok: true, questions };
}

/** A starting point for the builder and the Study quiz template, with guidance in brackets. */
export function sampleQuestions(): QuizQuestion[] {
  return [
    { prompt: "[Write your first question, e.g. What is the capital of France?]", answers: ["[Wrong answer, e.g. Rome]", "[Right answer, e.g. Paris]", "[Wrong answer, e.g. Madrid]", "[Wrong answer, e.g. Berlin]"], correct: 1, explain: "[One line that explains the right answer]" },
    { prompt: "[Second question]", answers: ["[Wrong answer]", "[Another wrong answer]", "[Right answer]", "[A tempting wrong answer]"], correct: 2, explain: "[Why the right answer is right]" },
    { prompt: "[Third question]", answers: ["[Answer A]", "[Answer B]", "[Answer C]", "[Answer D, the right one]"], correct: 3, explain: "[A short reminder for next time]" },
  ];
}
