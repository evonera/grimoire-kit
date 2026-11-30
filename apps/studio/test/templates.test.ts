import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { create, validate } from "@grimoire/engine";
import type { Story } from "@grimoire/engine";
import { TEMPLATES, STARTER_IDS } from "../src/templates/index.ts";
import { CSV_MAX_CHARS, QUIZ_LIMITS, compileQuiz, parseQuizCsv, quizProblems, sampleQuestions } from "../src/lib/quiz.ts";
import { LIMITS } from "../src/lib/limits.ts";
import type { QuizQuestion } from "../src/lib/quiz.ts";
import { importStory, exportStory } from "../src/lib/io.ts";
import { limitProblems } from "../src/lib/ops.ts";

/** Play by picking random choices until an ending, like a careless player. */
function randomRun(story: Story, rnd: () => number, maxSteps = 20_000): { ended: boolean; steps: number } {
  const e = create(story);
  e.start({ nodeId: story.meta.start });
  for (let steps = 0; steps < maxSteps; steps++) {
    if (e.state.ended) return { ended: true, steps };
    const evs = e.step();
    const choices = evs.find((x) => x.type === "choices");
    if (evs.some((x) => x.type === "ending")) return { ended: true, steps };
    if (choices && choices.type === "choices" && choices.choices.length) {
      const pick = choices.choices[Math.floor(rnd() * choices.choices.length)]!;
      e.choose(pick.index);
    }
  }
  return { ended: e.state.ended, steps: maxSteps };
}

const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

describe("genre starter templates", () => {
  it.each(TEMPLATES.filter((t) => (STARTER_IDS as readonly string[]).includes(t.id)).map((t) => [t.id, t] as const))("%s: 0 errors, 0 warnings, within limits, card count right", async (_id, t) => {
    const s = await t.load();
    expect(validate(s)).toEqual([]);
    expect(limitProblems(s)).toEqual([]);
    expect(Object.keys(s.nodes).length).toBe(t.scenes);
    expect(t.genre.length).toBeGreaterThan(0);
    // Round-trips through the import rules (same-origin art in the test default origin).
    const r = importStory(exportStory(s), "http://localhost");
    expect(r.ok).toBe(true);
  });

  it.each(["mystery", "romance", "adventure", "scifi", "quiz"])("%s: 8 to 14 scenes, 3+ endings, variables with conditions and effects, [guidance] to fill in", async (id) => {
    const s = await TEMPLATES.find((t) => t.id === id)!.load();
    const nodes = Object.values(s.nodes);
    expect(nodes.length).toBeGreaterThanOrEqual(8);
    expect(nodes.length).toBeLessThanOrEqual(14);
    expect(nodes.filter((n) => n.ending).length).toBeGreaterThanOrEqual(3);
    expect(Object.keys(s.variables).length).toBeGreaterThan(0);
    expect(nodes.some((n) => n.choices?.some((c) => c.if))).toBe(true);
    expect(nodes.some((n) => n.onEnter?.length || n.choices?.some((c) => c.effects?.length))).toBe(true);
    expect(JSON.stringify(s)).toMatch(/\[[A-Z][^\]]{3,}\]/);
  });

  it.each(["mystery", "romance", "adventure", "scifi", "quiz"])("%s: random players always reach an ending", async (id) => {
    const s = await TEMPLATES.find((t) => t.id === id)!.load();
    for (let seed = 1; seed <= 25; seed++) expect(randomRun(s, seeded(seed)).ended).toBe(true);
  });

  it("every template has a distinct id and a cover", () => {
    const ids = TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TEMPLATES) expect(t.cover).toMatch(/^covers\/[a-z]+\.svg$/);
  });
});

// ─── Quiz builder ─────────────────────────────────────────────────────────

const text = (max: number) => fc.string({ minLength: 1, maxLength: max }).filter((s) => s.trim().length > 0);
const question: fc.Arbitrary<QuizQuestion> = fc
  .record({
    prompt: text(80),
    answers: fc.uniqueArray(text(30), { minLength: 4, maxLength: 4, selector: (s) => s.trim().toLowerCase() }) as fc.Arbitrary<[string, string, string, string]>,
    correct: fc.integer({ min: 0, max: 3 }),
    explain: text(60),
  });

describe("quiz builder", () => {
  it("property: any valid list of 1 to 30 questions compiles with 0 validator errors, and a random player reaches an ending", () => {
    fc.assert(
      fc.property(fc.array(question, { minLength: 1, maxLength: 30 }), fc.integer({ min: 1, max: 9 }), fc.integer({ min: 0, max: 30 }), fc.integer(), (qs, lives, pass, seed) => {
        const spec = { title: "Property quiz", questions: qs, lives, passMark: Math.min(pass, qs.length) };
        expect(quizProblems(spec)).toEqual([]);
        const story = compileQuiz(spec);
        expect(validate(story).filter((d) => d.severity === "error")).toEqual([]);
        expect(limitProblems(story)).toEqual([]);
        expect(randomRun(story, seeded(seed >>> 0 || 1)).ended).toBe(true);
      }),
      { numRuns: 60 },
    );
  }, 60_000);

  it("property: long and brace-heavy text that passes quizProblems stays within every Studio limit", () => {
    // Up to the raw limits, with "{" common: escaping doubles each one.
    const rough = (max: number) => fc.oneof(text(max), fc.string({ unit: fc.constantFrom("{", "}", "a", " ", "x"), minLength: 1, maxLength: max }).filter((s) => s.trim().length > 0), fc.tuple(fc.integer({ min: 1, max }), fc.string({ maxLength: 4 })).map(([n, tag]) => (tag.trim() + "x" + "{".repeat(n)).slice(0, max)));
    const q: fc.Arbitrary<QuizQuestion> = fc.record({
      prompt: rough(QUIZ_LIMITS.prompt),
      answers: fc.uniqueArray(rough(LIMITS.choiceText), { minLength: 4, maxLength: 4, selector: (s) => s.trim().toLowerCase() }) as fc.Arbitrary<[string, string, string, string]>,
      correct: fc.integer({ min: 0, max: 3 }),
      explain: rough(QUIZ_LIMITS.explain),
    });
    let passed = 0;
    fc.assert(
      fc.property(fc.array(q, { minLength: 1, maxLength: 4 }), (qs) => {
        const spec = { title: "Braces {x}", questions: qs, lives: 3, passMark: 1 };
        if (quizProblems(spec).length) return;
        passed++;
        const story = compileQuiz(spec);
        expect(limitProblems(story)).toEqual([]);
        expect(validate(story).filter((d) => d.severity === "error")).toEqual([]);
      }),
      { numRuns: 150 },
    );
    expect(passed).toBeGreaterThan(10);
  }, 60_000);

  it("a 400-character prompt of braces is refused, not compiled over the limit", () => {
    const q = { prompt: "{".repeat(400), answers: ["a", "b", "c", "d"] as [string, string, string, string], correct: 0, explain: "why" };
    expect(quizProblems({ title: "T", questions: [q], lives: 3, passMark: 1 }).join(" ")).toMatch(/Question 1: the question is over 400 characters/);
  });
  it("compiles with 0 warnings, rooms per question, a retry with the explanation, lives and rank endings", () => {
    const story = compileQuiz({ title: "Capitals", questions: sampleQuestions(), lives: 3, passMark: 2 });
    expect(validate(story)).toEqual([]);
    expect(Object.keys(story.nodes)).toEqual(expect.arrayContaining(["intro", "q1", "q1_again", "q1_retry", "q3", "results", "rank_perfect", "rank_pass_2", "rank_finished", "out_of_lives"]));
    expect(story.nodes.q1_retry!.lines.map((l) => l.text).join(" ")).toContain("[One line that explains the right answer]");
    const wrong = story.nodes.q1!.choices!.find((c) => c.go === "q1_retry")!;
    expect(wrong.effects).toEqual([{ op: "add", var: "lives", value: -1 }]);
    const right = story.nodes.q1!.choices!.find((c) => c.go === "q2")!;
    expect(right.effects).toEqual([{ op: "add", var: "score", value: 1 }]);
    // A retry gives no point, so the pass mark means first-try answers.
    expect(story.nodes.q1_again!.choices!.find((c) => c.go === "q2")!.effects).toBeUndefined();
    expect(story.variables.lives).toEqual({ type: "number", initial: 3, min: 0, max: 3 });
  });

  it("with no lives left the only way on is the result", () => {
    const story = compileQuiz({ title: "One life", questions: sampleQuestions(), lives: 1, passMark: 1 });
    const e = create(story);
    e.start({ nodeId: story.meta.start });
    const nextChoices = () => {
      for (let i = 0; i < 50; i++) {
        const c = e.step().find((x) => x.type === "choices");
        if (c && c.type === "choices" && c.choices.length) return c.choices;
      }
      throw new Error("no choices");
    };
    // intro "Begin", then q1: pick a wrong answer, losing the only life.
    let cs = nextChoices();
    while (e.state.nodeId !== "q1") {
      e.choose(cs[0]!.index);
      cs = nextChoices();
    }
    const right = story.nodes.q1!.choices!.findIndex((c) => c.go === "q2");
    e.choose(right === 0 ? 1 : 0);
    expect(e.state.nodeId).toBe("q1_retry");
    expect(nextChoices().map((c) => c.text)).toEqual(["Stop and see your result"]);
  });

  it("braces in questions cannot break interpolation", () => {
    const story = compileQuiz({ title: "Code", questions: [{ prompt: "What does {a} print?", answers: ["{a}", "b", "c", "d"], correct: 0, explain: "Braces {x} are literal" }], lives: 1, passMark: 1 });
    expect(validate(story)).toEqual([]);
  });

  it("reports spec problems in plain words", () => {
    const q = sampleQuestions()[0]!;
    expect(quizProblems({ title: "", questions: [], lives: 0, passMark: 2 })).toEqual(expect.arrayContaining(["Give the quiz a title.", "Add at least one question.", "Lives must be a whole number from 1 to 9.", "The pass mark must be a whole number from 0 to 0."]));
    expect(quizProblems({ title: "T", questions: [{ ...q, answers: ["a", "A", "b", "c"] }], lives: 3, passMark: 1 })).toEqual(["Question 1: two answers are the same."]);
    expect(() => compileQuiz({ title: "T", questions: [], lives: 3, passMark: 0 })).toThrow(/at least one question/);
  });

  it("CSV: header optional, quotes, A-D or 1-4, row-level errors", () => {
    const ok = parseQuizCsv(`prompt,a,b,c,d,answer,explain
"What is 2, plus 2?",3,4,5,6,B,"Two and two make ""four"""
Capital of Italy?,Rome,Milan,Turin,Naples,1,Rome is the capital
`);
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.questions).toHaveLength(2);
    expect(ok.questions[0]).toEqual({ prompt: "What is 2, plus 2?", answers: ["3", "4", "5", "6"], correct: 1, explain: 'Two and two make "four"' });
    expect(ok.questions[1]!.correct).toBe(0);
    const bad = parseQuizCsv(`Q1,a,b,c,d,E,why
Q2,a,b,c
"Q3,a,b,c,d,A,why
Q4,a,,c,d,A,
`);
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.errors).toEqual([
      'Line 1: the answer must be A, B, C or D, not "E".',
      "Line 2: expected 7 columns (prompt,a,b,c,d,answer,explain), found 4.",
      // An open quote runs to the end of the text, as in any CSV reader; the row's first line is named.
      "Line 3: a quote is not closed.",
    ]);
    expect(parseQuizCsv("\n\n").ok).toBe(false);
  });

  it("CSV: a line break inside quotes (Excel, Sheets), CRLF, row-start line numbers, duplicates, caps", () => {
    const multi = parseQuizCsv('prompt,a,b,c,d,answer,explain\r\n"Line one\r\nline two",a,b,c,d,C,"why\nand why"\r\nQ2,a,b,c,a,A,dup\r\nQ3,a,b,c,d,X,bad\r\n');
    expect(multi.ok).toBe(false);
    if (multi.ok) return;
    // Row 2 starts on line 2 and spans 3 lines (two cells hold a break), so Q2 is on line 5, Q3 on line 6.
    expect(multi.errors).toEqual(["Line 5: two answers are the same.", 'Line 6: the answer must be A, B, C or D, not "X".']);
    const good = parseQuizCsv('"Line one\nline two",a,b,c,d,C,"why ""so"""');
    expect(good.ok && good.questions[0]).toEqual({ prompt: "Line one\nline two", answers: ["a", "b", "c", "d"], correct: 2, explain: 'why "so"' });
    const many = parseQuizCsv(Array.from({ length: 50 }, (_, i) => `Q${i},a,b`).join("\n"));
    expect(!many.ok && many.errors).toHaveLength(21);
    expect(!many.ok && many.errors[20]).toBe("…and 30 more.");
    const huge = parseQuizCsv("x".repeat(CSV_MAX_CHARS + 1));
    expect(!huge.ok && huge.errors[0]).toMatch(/over 200k characters/);
  });
});

describe("unfilled [guidance]", () => {
  it("lists scenes with bracketed text or a bracketed speaker name, and clears when filled", async () => {
    const { guidanceScenes, storyHasGuidance } = await import("../src/lib/guidance.ts");
    const mystery = TEMPLATES.find((t) => t.id === "mystery")!;
    const s = await mystery.load();
    expect(guidanceScenes(s).length).toBe(Object.keys(s.nodes).length);
    const filled: Story = { meta: { title: "T", version: 1, start: "a" }, variables: {}, speakers: { d: { name: "[Detective name]" } }, nodes: { a: { lines: [{ text: "Plain." }], next: "b" }, b: { lines: [{ speaker: "d", text: "Hi." }], ending: { title: "End" } } } };
    expect(guidanceScenes(filled)).toEqual(["b"]);
    const done: Story = { ...filled, speakers: { d: { name: "Ada" } } };
    expect(guidanceScenes(done)).toEqual([]);
    expect(storyHasGuidance(done)).toBe(false);
    expect(storyHasGuidance({ ...done, meta: { ...done.meta, title: "[Your title]" } })).toBe(true);
  });
});

/** Play a quiz: right first time for questions in `rightFirst`, else one wrong answer then the right one. Returns the ending title and the visible choices at `results`. */
function playQuiz(story: Story, rightFirst: Set<number>): { title: string | undefined; atResults: string[] } {
  const e = create(story);
  e.start({ nodeId: story.meta.start });
  let atResults: string[] = [];
  for (let guard = 0; guard < 2000; guard++) {
    const evs = e.step();
    const end = evs.find((x) => x.type === "ending");
    if (end && end.type === "ending") return { title: end.ending.title, atResults };
    const c = evs.find((x) => x.type === "choices");
    if (!c || c.type !== "choices" || !c.choices.length) continue;
    const id = e.state.nodeId;
    const defs = story.nodes[id]!.choices!;
    const visible = c.choices.map((v) => v.text);
    const m = /^q(\d+)(_again)?$/.exec(id);
    let pick = 0;
    if (m) {
      const qi = Number(m[1]) - 1;
      const rightIdx = visible.findIndex((t) => defs.find((d) => d.text === t)!.go !== `q${qi + 1}_retry`);
      pick = rightFirst.has(qi) || m[2] ? rightIdx : (rightIdx + 1) % visible.length;
    } else if (id === "results") {
      atResults = visible;
      pick = visible.indexOf("See your rank");
    }
    e.choose(c.choices[pick]!.index);
  }
  throw new Error("quiz did not end");
}

describe("quiz ranks", () => {
  const qs = [...sampleQuestions(), ...sampleQuestions()].slice(0, 5).map((q, i) => ({ ...q, prompt: `${q.prompt} ${i}` }));
  const story = compileQuiz({ title: "Ranks", questions: qs, lives: 5, passMark: 3 });

  it("exactly the pass mark is Passed, with the score on the ending", () => {
    expect(playQuiz(story, new Set([0, 1, 2])).title).toBe("Passed: 3 of 5");
    expect(playQuiz(story, new Set([0, 1, 2, 3])).title).toBe("Passed: 4 of 5");
  });
  it("below the pass mark and a perfect run get their own endings, and a passer cannot pick a lower rank", () => {
    expect(playQuiz(story, new Set([0, 1])).title).toMatch(/^Not passed yet/);
    expect(playQuiz(story, new Set([0, 1, 2, 3, 4])).title).toBe("Perfect: 5 of 5");
    expect(playQuiz(story, new Set([0, 1, 2])).atResults).toEqual(["See your rank", "Start over"]);
  });
  it("pass mark 0 has no fail ending", () => {
    const s = compileQuiz({ title: "Zero", questions: qs.slice(0, 2), lives: 3, passMark: 0 });
    expect(s.nodes.rank_finished).toBeUndefined();
    expect(validate(s)).toEqual([]);
  });
});
