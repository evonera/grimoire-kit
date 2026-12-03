import { toast } from "sonner";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, BookOpen, ChevronDown, Copy, FileUp, FolderOpen, GraduationCap, Library, MoreHorizontal, Pencil, Plus, Settings2, Sparkles, Trash2 } from "lucide-react";
import type { Story } from "@grimoire/engine";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { ButtonGroup } from "./ui/button-group";
import { Card, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "./ui/empty";
import { Input } from "./ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "./ui/item";
import { Separator } from "./ui/separator";
import { Skeleton } from "./ui/skeleton";
import { deleteProject, getProject, listProjects, newProjectId, putProject } from "../lib/db";
import type { Project } from "../lib/db";
import { checkStored, importStory } from "../lib/io";
import { LIMITS } from "../lib/limits";
import { uniqueTitle } from "../lib/utils";
import { STARTER_IDS, TEMPLATES } from "../templates";
import { QuizBuilderDialog } from "./QuizBuilderDialog";
import type { Template } from "../templates";
import { Confirm } from "./Confirm";
import { BackupPanel } from "./BackupPanel";
import { DraftDialog } from "./ai/DraftDialog";
import { useAi } from "./ai/AiContext";
import type { ConfirmState } from "./Confirm";

/** A stored project plus, when it fails the import checks, why it cannot be opened. */
type Row = Project & { broken?: string };

export function Home({ onOpen }: { onOpen: (p: Project) => void }) {
  const [projects, setProjects] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [renaming, setRenaming] = useState<Project | null>(null);
  const [name, setName] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const errorBox = useRef<HTMLDivElement>(null);
  // The import button can be far down the page: bring the message into view, move focus to it and toast it.
  useEffect(() => {
    if (!error) return;
    errorBox.current?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    errorBox.current?.focus({ preventScroll: true });
    toast.error(error);
  }, [error]);

  const refresh = useCallback(() => {
    listProjects().then((list) => setProjects(list.map((p) => { const c = checkStored(p.story); return c.ok ? p : { ...p, broken: c.message }; })), () => {
      setProjects([]);
      setError("This browser blocks local storage for the Studio, so projects cannot be saved.");
    });
  }, []);
  useEffect(refresh, [refresh]);

  const [draftOpen, setDraftOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const quizCard = useRef<HTMLDivElement>(null);
  const newStoryBtn = useRef<HTMLButtonElement>(null);
  // Focus goes back to whatever opened the quiz builder: the card, or the "New story" menu button.
  const quizOpener = useRef<HTMLElement | null>(null);
  const openQuiz = (from: HTMLElement | null) => {
    quizOpener.current = from;
    setQuizOpen(true);
  };
  const { openSettings, client: ai } = useAi();
  const narrow = useNarrow();
  const [find, setFind] = useState("");
  const shown = (projects ?? []).filter((p) => (p.story?.meta?.title ?? "").toLowerCase().includes(find.trim().toLowerCase()));

  const starters = TEMPLATES.filter((t) => (STARTER_IDS as readonly string[]).includes(t.id));
  const examples = TEMPLATES.filter((t) => !(STARTER_IDS as readonly string[]).includes(t.id));

  const create = async (story: Story, aiDrafted?: string) => {
    // Two stories with one name are hard to tell apart in "Your stories": number the new one.
    const title = uniqueTitle(story.meta.title, (projects ?? []).map((x) => x.story?.meta?.title ?? ""), LIMITS.name);
    if (title !== story.meta.title) story = { ...story, meta: { ...story.meta, title } };
    const p: Project = { id: newProjectId(), story, updatedAt: Date.now(), ...(aiDrafted ? { aiDrafted } : {}) };
    await putProject(p);
    onOpen(p);
  };

  const fromTemplate = async (t: Template) => {
    try {
      await create(await t.load());
    } catch {
      setError("Could not create the project.");
    }
  };

  const fromFile = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    const r = importStory(await f.text());
    if (!r.ok) return setError(r.message);
    await create(r.story);
  };

  const duplicate = async (p: Project) => {
    const copy = structuredClone(p.story);
    // Same naming as a second copy of a template: "Title 2", "Title 3".
    copy.meta.title = uniqueTitle(p.story.meta.title, (projects ?? []).map((x) => x.story?.meta?.title ?? ""), LIMITS.name);
    await putProject({ id: newProjectId(), story: copy, updatedAt: Date.now(), assetMeta: p.assetMeta, ...(p.aiDrafted ? { aiDrafted: p.aiDrafted } : {}) });
    refresh();
    toast.success(`Duplicated as “${copy.meta.title}”.`);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-10">
        <header className="flex flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="grid min-w-0 flex-1 gap-2">
            <h1 className="font-heading text-4xl font-normal">Make a story game. No code.</h1>
            <p className="max-w-2xl text-muted-foreground">
              Pick a starting point, write scenes and choices, and watch it play beside you. Everything stays in this browser until you export a single <code>story.json</code>.
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button ref={newStoryBtn}>
                <Plus /> New story <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-56">
              {narrow ? (
                // A phone has no room for a submenu beside its menu: list the stories in labelled groups.
                <>
                  <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">From a starter</DropdownMenuLabel>
                  {starters.map((t) => (
                    <DropdownMenuItem key={t.id} onSelect={() => void fromTemplate(t)}>
                      <BookOpen /> {t.title}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">From an example</DropdownMenuLabel>
                  {examples.map((t) => (
                    <DropdownMenuItem key={t.id} onSelect={() => void fromTemplate(t)}>
                      <Library /> {t.title}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                </>
              ) : (
                <>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <BookOpen /> From a starter
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {starters.map((t) => (
                    <DropdownMenuItem key={t.id} onSelect={() => void fromTemplate(t)}>
                      {t.title}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Library /> From an example
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {examples.map((t) => (
                    <DropdownMenuItem key={t.id} onSelect={() => void fromTemplate(t)}>
                      {t.title}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
                </>
              )}
              <DropdownMenuItem onSelect={() => openQuiz(newStoryBtn.current)}>
                <GraduationCap /> Quiz builder…
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setDraftOpen(true)}>
                <Sparkles /> Draft with AI…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => file.current?.click()}>
                <FileUp /> Import story.json…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {error && (
          <div ref={errorBox} tabIndex={-1} className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="home-error">
            <Alert variant="destructive" role="alert">
              <AlertCircle />
              <AlertTitle>That did not work</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </div>
        )}

        <Card size="sm" className="flex-col items-start gap-3 px-4 ring-primary/30 sm:flex-row sm:items-center sm:gap-4">
          <Sparkles className="hidden size-6 shrink-0 text-primary sm:block" aria-hidden />
          <div className="grid min-w-0 flex-1 gap-0.5">
            <h2 className="text-sm font-semibold">Draft with AI</h2>
            <p className="text-sm text-muted-foreground">Describe an idea and get a playable first draft, checked by the validator. Uses your own Gemini key{ai.status.fake ? " (fake AI is on: no key, no cost)" : ""}.</p>
          </div>
          <ButtonGroup className="shrink-0">
            <Button variant="outline" onClick={() => setDraftOpen(true)}>
              <Sparkles /> Draft with AI
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="outline" aria-label="AI options">
                  <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-56">
                <DropdownMenuItem onSelect={openSettings}>
                  <Settings2 /> AI settings…
                </DropdownMenuItem>
                {ai.status.fake ? (
                  <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Fake AI is on: no key, no cost</DropdownMenuLabel>
                ) : (
                  <DropdownMenuItem onSelect={() => { location.search = "?ai=fake"; }}>
                    <Sparkles /> Try with fake AI (no key, no cost)
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </ButtonGroup>
        </Card>

        <section aria-labelledby="start-h" className="grid gap-3">
          <h2 id="start-h" className="text-sm font-semibold">
            Start a new story
          </h2>
          <p className="-mt-1 text-sm text-muted-foreground">Starters are short stories full of <span className="font-mono text-xs text-primary">[bracketed]</span> guidance: replace it with your own words and the game is yours.</p>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {starters.map((t) => (
              <TemplateCard key={t.id} t={t} kind={(STARTER_IDS as readonly string[]).includes(t.id) ? "Starter" : "Example"} onPick={() => void fromTemplate(t)} />
            ))}
          </div>
          <Card ref={quizCard} size="sm" className="cursor-pointer flex-row items-center gap-4 px-4 transition hover:ring-primary/60 focus-visible:ring-2 focus-visible:ring-ring" data-testid="quiz-builder" role="button" tabIndex={0} aria-label="Open the quiz builder" onClick={() => openQuiz(quizCard.current)} onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openQuiz(quizCard.current);
              }
            }}>
            <GraduationCap className="size-6 shrink-0 text-primary" aria-hidden />
            <div className="grid min-w-0 flex-1 gap-0.5">
              <CardTitle className="font-heading text-xl! font-normal">Quiz builder</CardTitle>
              <CardDescription>For teachers: type or paste questions, set lives and a pass mark, get a playable quiz.</CardDescription>
            </div>
          </Card>
          <h3 className="mt-3 text-sm font-semibold">Full examples to learn from</h3>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {examples.map((t) => (
              <TemplateCard key={t.id} t={t} kind={(STARTER_IDS as readonly string[]).includes(t.id) ? "Starter" : "Example"} onPick={() => void fromTemplate(t)} />
            ))}
            <Card size="sm" className="cursor-pointer border border-dashed bg-transparent shadow-none ring-0 transition hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring" role="button" tabIndex={0} aria-label="Import story.json" onClick={() => file.current?.click()} onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  file.current?.click();
                }
              }}>
              <CardHeader>
                <FileUp className="size-5 text-primary" />
                <CardTitle>Import story.json</CardTitle>
                <CardDescription>Open a story exported from the Studio or written by hand.</CardDescription>
              </CardHeader>
            </Card>
            <input ref={file} type="file" tabIndex={-1} accept=".json,application/json" className="sr-only" aria-label="Import story.json file" onChange={(e) => { void fromFile(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        </section>

        <Separator />

        <section aria-labelledby="projects-h" className="grid gap-3">
          <h2 id="projects-h" tabIndex={-1} className="text-sm font-semibold outline-none">
            Your stories
          </h2>
          <BackupPanel onRestored={refresh} otherError={error} onTry={() => setError("")} />
          {projects === null && (
            <div className="grid gap-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          )}
          {projects?.length === 0 && (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FolderOpen />
                </EmptyMedia>
                <EmptyTitle>Nothing here yet</EmptyTitle>
                <EmptyDescription>Pick a template above to begin. Your stories appear here and save as you type.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {(projects?.length ?? 0) > 6 && (
            <Input type="search" aria-label="Find a story" placeholder="Find a story by title" className="sm:max-w-xs" value={find} onChange={(e) => setFind(e.target.value)} />
          )}
          {!!projects?.length && shown.length === 0 && <p className="text-sm text-muted-foreground">No story matches “{find}”.</p>}
          {!!projects?.length && (
          <ItemGroup className="gap-2">
            {shown.map((p) => (
              <Item key={p.id} variant="outline" size="sm">
                <ItemContent>
                  <ItemTitle>{p.story?.meta?.title ?? "Unreadable story"}</ItemTitle>
                  {p.aiDrafted && (
                    <Badge variant="secondary" className="w-fit gap-1" title={p.aiDrafted}>
                      <Sparkles className="size-3" aria-hidden /> AI-drafted
                    </Badge>
                  )}
                  <ItemDescription>
                    {p.broken ? `Cannot be opened: ${p.broken}` : `${Object.keys(p.story.nodes).length} scenes · edited ${editedAt(p.updatedAt)}`}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button variant="outline" disabled={!!p.broken} onClick={() => onOpen(p)} aria-label={`Open ${p.story?.meta?.title ?? "story"}${p.broken ? "" : `, edited ${editedAt(p.updatedAt)}`}`}>
                    Open
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`More actions for ${p.story?.meta?.title ?? "story"}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {!p.broken && (
                        <>
                          <DropdownMenuItem onSelect={() => { setRenaming(p); setName(p.story.meta.title); }}>
                            <Pencil /> Rename
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void duplicate(p)}>
                            <Copy /> Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                        </>
                      )}
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() =>
                          setConfirm({
                            title: `Delete "${p.story?.meta?.title ?? "this story"}"?`,
                            action: "Delete story", destructive: true,
                            body: "It is removed from this browser. Export it first if you want to keep it. This cannot be undone.",
                            run: () =>
                              void deleteProject(p.id).then(() => {
                                refresh();
                                toast.success(`Deleted “${p.story?.meta?.title ?? "story"}”.`);
                                // The row and its menu are gone: put focus on the list heading, not the page body.
                                setTimeout(() => document.getElementById("projects-h")?.focus(), 50);
                              }),
                          })
                        }
                      >
                        <Trash2 /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
          )}
        </section>

        <footer className="pb-4 text-xs text-muted-foreground">
          Built only on the public exports of <code>@grimoire/engine</code> and <code>@grimoire/ui</code>.
        </footer>
      </div>

      <Dialog open={renaming !== null} onOpenChange={(o) => !o && setRenaming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename story</DialogTitle>
          </DialogHeader>
          <Input autoFocus aria-label="Story name" value={name} maxLength={LIMITS.name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && document.getElementById("rename-ok")?.click()} />
          <DialogFooter>
            <Button
              id="rename-ok"
              disabled={name.trim() === ""}
              onClick={async () => {
                if (!renaming) return;
                // Rename the stored copy, not the list on screen: another tab may have saved edits since this list was read.
                const cur = await getProject(renaming.id);
                setRenaming(null);
                if (!cur) {
                  refresh();
                  return void toast.error("This story was deleted in another tab, so it was not renamed.");
                }
                // A newer updatedAt also tells an editor open in another tab that this story changed.
                await putProject({ ...cur, story: { ...cur.story, meta: { ...cur.story.meta, title: name.trim() } }, updatedAt: Math.max(Date.now(), cur.updatedAt + 1) });
                refresh();
                toast.success(`Renamed to “${name.trim()}”.`);
              }}
            >
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Confirm state={confirm} onClose={() => setConfirm(null)} />
      <QuizBuilderDialog open={quizOpen} onOpenChange={setQuizOpen} returnFocus={quizOpener} onCreate={(story) => void create(story)} />
      <DraftDialog open={draftOpen} onOpenChange={setDraftOpen} onCreate={(story, by) => void create(story, by)} />
    </div>
  );
}

/** A template card: cover, genre, scene count and a one-line pitch. Enter and Space open it. */
function TemplateCard({ t, kind, onPick }: { t: Template; kind: string; onPick: () => void }) {
  return (
    <Card
      size="sm"
      className="group cursor-pointer gap-0 py-0 transition hover:ring-primary/60 focus-visible:ring-2 focus-visible:ring-ring"
      data-testid={`template-${t.id}`}
      role="button"
      tabIndex={0}
      // No aria-label: the name comes from the visible text, so voice control can say what it sees.
      onClick={onPick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick();
        }
      }}
    >
      <img src={`${import.meta.env.BASE_URL}${t.cover}`} alt="" className="h-24 w-full object-cover" />
      <CardHeader className="gap-1 py-3">
        <div className="flex h-5 items-center gap-2 text-xs text-muted-foreground">
          {/* Every card has one tag. The genre, unless it repeats the title ("Mystery" over "Mystery"); then the kind. */}
          <Badge variant="secondary" className="px-1.5">
            {t.genre.toLowerCase() !== t.title.toLowerCase() ? t.genre : kind}
          </Badge>
          <span>{t.scenes} scenes</span>
        </div>
        <CardTitle className="font-heading text-xl! font-normal">{t.title}</CardTitle>
        <CardDescription>{t.description}</CardDescription>
      </CardHeader>
    </Card>
  );
}

/** "2 Dec 2026, 04:55": a month name, so 02/12 cannot be read as 12 February. */
const editedAt = (t: number): string => new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** True under 480 px wide (phones), kept in step with resizes. */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 479px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 479px)");
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}
