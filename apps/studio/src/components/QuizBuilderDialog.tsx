import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { AlertCircle, ChevronRight, FileUp, GraduationCap, Plus, Trash2 } from "lucide-react";
import type { Story } from "@grimoire/engine";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { Textarea } from "./ui/textarea";
import { absolutizeAssets } from "../lib/assetUrls";
import { LIMITS } from "../lib/limits";
import { CSV_MAX_CHARS, QUIZ_LIMITS, compileQuiz, parseQuizCsv, quizProblems } from "../lib/quiz";
import type { QuizQuestion } from "../lib/quiz";
import { ownAppUrl } from "../lib/urls";

// The quiz builder's own backdrop (public/quiz/), so a quiz does not look like the dungeon.
const BACKDROPS = { bg_study_hall: "quiz/bg_study_hall.svg" };

// Starts empty: the examples live in placeholders, so a teacher has nothing to clear.
const blankQuestion = (): QuizQuestion => ({ prompt: "", answers: ["", "", "", ""], correct: -1, explain: "" });
const ANSWER_HINTS = ["e.g. Rome", "e.g. Paris", "e.g. Madrid", "e.g. Berlin"];

/** A form for teachers: questions in, a playable quiz story out (as a new project). */
export function QuizBuilderDialog({ open, onOpenChange, onCreate, returnFocus }: { open: boolean; onOpenChange: (o: boolean) => void; onCreate: (s: Story) => void; returnFocus?: RefObject<HTMLElement | null> }) {
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState<QuizQuestion[]>(() => [blankQuestion()]);
  const [lives, setLives] = useState(3);
  const [passMark, setPassMark] = useState(1);
  const [art, setArt] = useState(true);
  const [csv, setCsv] = useState("");
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTried(false);
      setCsvErrors([]);
    }
  }, [open]);

  const spec = { title, questions, lives, passMark };
  const problems = quizProblems(spec);
  const setQ = (i: number, f: (q: QuizQuestion) => QuizQuestion) => setQuestions((qs) => qs.map((q, j) => (j === i ? f(q) : q)));

  const loadCsv = (text: string) => {
    const r = parseQuizCsv(text);
    if (!r.ok) return setCsvErrors(r.errors);
    setCsvErrors([]);
    setQuestions(r.questions);
    setPassMark(Math.ceil(r.questions.length * 0.6));
  };

  const create = () => {
    setTried(true);
    if (problems.length) return;
    const story = compileQuiz({ ...spec, ...(art ? { backdrops: BACKDROPS } : {}) });
    onCreate(art ? absolutizeAssets(story, ownAppUrl()) : story);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[92vh] overflow-y-auto sm:max-w-3xl"
        // Opened from a card, not a Radix trigger: give focus back to the card on close.
        onCloseAutoFocus={(e) => {
          if (!returnFocus?.current) return;
          e.preventDefault();
          returnFocus.current.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GraduationCap className="size-4 text-primary" /> Quiz builder
          </DialogTitle>
          <DialogDescription>Write questions with four answers. Each question becomes a room; a wrong answer costs a life and shows your explanation. It opens as a new project you can still edit.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_110px_110px]">
          <div className="col-span-2 grid gap-1.5 sm:col-span-1">
            <Label htmlFor="qb-title" className="text-xs text-muted-foreground">
              Title
            </Label>
            <Input id="qb-title" placeholder="e.g. Capitals of Europe" maxLength={LIMITS.name} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="qb-lives" className="text-xs text-muted-foreground">
              Lives
            </Label>
            <Input id="qb-lives" type="number" min={1} max={QUIZ_LIMITS.lives} value={lives} onChange={(e) => setLives(Math.round(Number(e.target.value)))} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="qb-pass" className="text-xs text-muted-foreground">
              Pass mark
            </Label>
            <Input id="qb-pass" type="number" min={0} max={questions.length} value={passMark} onChange={(e) => setPassMark(Math.round(Number(e.target.value)))} />
          </div>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">The pass mark counts questions answered right the first time.</p>

        <details className="min-w-0 rounded-md border p-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-medium [&::-webkit-details-marker]:hidden"><ChevronRight className="size-4 transition-transform [details[open]_&]:rotate-90" aria-hidden />Paste or upload a CSV instead</summary>
          <div className="mt-3 grid gap-2">
            <p className="text-xs text-muted-foreground">
              One row per question: <code className="break-all">prompt,a,b,c,d,answer,explain</code>. The answer is A, B, C or D. A header row is fine. Quote cells that hold commas or line breaks (Excel and Google Sheets do this for you). This replaces the questions below.
            </p>
            <Label htmlFor="qb-csv" className="sr-only">
              CSV rows
            </Label>
            <Textarea id="qb-csv" rows={4} className="font-mono text-xs" placeholder={'What is 2 + 2?,3,4,5,6,B,"Two and two make four"'} value={csv} onChange={(e) => setCsv(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={!csv.trim()} onClick={() => loadCsv(csv)}>
                Use these rows
              </Button>
              <input
                ref={file}
                type="file"
                tabIndex={-1}
                accept=".csv,text/csv,text/plain"
                className="sr-only"
                aria-label="Upload a CSV file"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  if (f.size > CSV_MAX_CHARS) return setCsvErrors([`This file is over ${CSV_MAX_CHARS / 1000} KB. A quiz has at most ${QUIZ_LIMITS.questions} questions.`]);
                  const text = await f.text();
                  setCsv(text);
                  loadCsv(text);
                }}
              />
              <Button size="sm" variant="outline" onClick={() => file.current?.click()}>
                <FileUp /> Upload CSV
              </Button>
            </div>
            {csvErrors.length > 0 && (
              <Alert variant="destructive" role="alert">
                <AlertCircle />
                <AlertTitle>The CSV was not used</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-5 text-xs">
                    {csvErrors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
          </div>
        </details>

        <ol className="grid gap-3">
          {questions.map((q, i) => (
            <li key={i} className="grid gap-2 rounded-md border bg-background/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Question {i + 1}</span>
                <Button variant="ghost" size="icon" aria-label={`Remove question ${i + 1}`} disabled={questions.length <= 1} onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Button>
              </div>
              <Label htmlFor={`qb-q${i}`} className="sr-only">
                Question {i + 1}
              </Label>
              <Textarea id={`qb-q${i}`} rows={2} maxLength={QUIZ_LIMITS.prompt} placeholder={i === 0 ? "Write the question, e.g. What is the capital of France?" : "Write the question"} value={q.prompt} onChange={(e) => setQ(i, (x) => ({ ...x, prompt: e.target.value }))} />
              <fieldset className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <legend className="mb-1 text-xs text-muted-foreground">Answers: tick the circle next to the right one</legend>
                {q.answers.map((a, j) => (
                  <div key={j} className="flex items-center gap-2">
                    <input type="radio" className="qb-radio" name={`qb-right-${i}`} id={`qb-r${i}-${j}`} checked={q.correct === j} onChange={() => setQ(i, (x) => ({ ...x, correct: j }))} aria-label={`Answer ${"ABCD"[j]} is right`} />
                    <Label htmlFor={`qb-a${i}-${j}`} className="w-4 text-xs text-muted-foreground">
                      {"ABCD"[j]}
                    </Label>
                    <Input id={`qb-a${i}-${j}`} aria-label={`Question ${i + 1}, answer ${"ABCD"[j]}`} placeholder={i === 0 ? ANSWER_HINTS[j] : undefined} maxLength={LIMITS.choiceText} value={a} onChange={(e) => setQ(i, (x) => ({ ...x, answers: x.answers.map((y, k) => (k === j ? e.target.value : y)) as QuizQuestion["answers"] }))} />
                  </div>
                ))}
              </fieldset>
              <Label htmlFor={`qb-e${i}`} className="text-xs text-muted-foreground">
                Explanation shown after a wrong answer <span className="text-destructive" aria-hidden>*</span>
              </Label>
              <Input id={`qb-e${i}`} required aria-required="true" placeholder={i === 0 ? "e.g. Paris has been the capital since 987." : "One line that explains the right answer"} maxLength={QUIZ_LIMITS.explain} value={q.explain} onChange={(e) => setQ(i, (x) => ({ ...x, explain: e.target.value }))} />
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" disabled={questions.length >= QUIZ_LIMITS.questions} onClick={() => setQuestions((qs) => [...qs, blankQuestion()])}>
            <Plus /> Add question
          </Button>
          <span className="text-xs text-muted-foreground">
            {questions.length} of {QUIZ_LIMITS.questions} questions
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Switch id="qb-art" checked={art} onCheckedChange={setArt} />
            <Label htmlFor="qb-art" className="text-xs">
              Use the study hall backdrop
            </Label>
          </div>
        </div>

        {tried && problems.length > 0 && (
          <Alert variant="destructive" role="alert">
            <AlertCircle />
            <AlertTitle>Fix these first</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-5 text-xs">
                {problems.slice(0, 4).map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
                {problems.length > 4 && <li className="list-none">…and {problems.length - 4} more.</li>}
              </ul>
            </AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <span className="mr-auto self-center text-xs text-muted-foreground">{problems.length === 0 ? `Ready: ${Object.keys(compileQuiz(spec).nodes).length} scenes.` : tried ? `${problems.length} thing${problems.length === 1 ? "" : "s"} to fix.` : "Fill in each question and its answers."}</span>
          <Button onClick={create}>
            <GraduationCap /> Create quiz
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
