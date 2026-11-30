import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Copy, FileUp, Pencil, Trash2 } from "lucide-react";
import type { Story } from "@grimoire/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { deleteProject, listProjects, newProjectId, putProject } from "@/lib/db";
import type { Project } from "@/lib/db";
import { importStory } from "@/lib/io";
import { LIMITS } from "@/lib/limits";
import { TEMPLATES, loadTemplate } from "@/lib/templates";
import type { TemplateInfo } from "@/lib/templates";
import { Confirm } from "./Confirm";
import type { ConfirmState } from "./Confirm";

export function Home({ onOpen }: { onOpen: (p: Project) => void }) {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [renaming, setRenaming] = useState<Project | null>(null);
  const [name, setName] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => {
    listProjects().then(setProjects, () => {
      setProjects([]);
      setError("This browser blocks local storage for the Studio, so projects cannot be saved.");
    });
  }, []);
  useEffect(refresh, [refresh]);

  const create = async (story: Story) => {
    const p: Project = { id: newProjectId(), story, updatedAt: Date.now() };
    await putProject(p);
    onOpen(p);
  };

  const fromTemplate = async (t: TemplateInfo) => {
    try {
      const story = await loadTemplate(t.id);
      await create(t.id === "blank" ? story : { ...story, meta: { ...story.meta } });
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
    copy.meta.title = `${p.story.meta.title} copy`.slice(0, LIMITS.name);
    await putProject({ id: newProjectId(), story: copy, updatedAt: Date.now() });
    refresh();
  };

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col gap-8 overflow-y-auto px-6 py-10">
      <header className="grid gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Grimoire Studio</p>
        <h1 className="text-3xl font-semibold tracking-tight">Make a story game. No code.</h1>
        <p className="max-w-2xl text-muted-foreground">Pick a starting point, write scenes and choices, and watch it play beside you. Everything stays in this browser until you export a single <code>story.json</code>.</p>
      </header>

      {error && (
        <p role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </p>
      )}

      <section aria-labelledby="start-h" className="grid gap-3">
        <h2 id="start-h" className="text-sm font-semibold">
          Start a new story
        </h2>
        <div className="grid grid-cols-4 items-start gap-3">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" onClick={() => void fromTemplate(t)} className="grid gap-2 rounded-lg border bg-card/60 p-4 text-left transition hover:border-primary/70 hover:bg-accent/40" data-testid={`template-${t.id}`}>
              <BookOpen className="size-5 text-primary" />
              <span className="font-medium">{t.name}</span>
              <span className="text-sm text-muted-foreground">{t.blurb}</span>
            </button>
          ))}
          <button type="button" onClick={() => file.current?.click()} className="grid gap-2 rounded-lg border border-dashed p-4 text-left transition hover:border-primary/70 hover:bg-accent/40">
            <FileUp className="size-5 text-primary" />
            <span className="font-medium">Import story.json</span>
            <span className="text-sm text-muted-foreground">Open a story exported from the Studio or written by hand.</span>
          </button>
          <input ref={file} type="file" accept=".json,application/json" className="sr-only" aria-label="Import story.json" onChange={(e) => { void fromFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      </section>

      <section aria-labelledby="projects-h" className="grid gap-3">
        <h2 id="projects-h" className="text-sm font-semibold">
          Your stories
        </h2>
        {projects === null && <p className="text-sm text-muted-foreground">Loading…</p>}
        {projects?.length === 0 && <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing here yet. Pick a template above to begin.</p>}
        <ul className="grid gap-2">
          {projects?.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-lg border bg-card/60 px-4 py-3">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(p)} aria-label={`Open ${p.story.meta.title}`}>
                <span className="block truncate font-medium">{p.story.meta.title}</span>
                <span className="text-xs text-muted-foreground">
                  {Object.keys(p.story.nodes).length} scenes · edited {new Date(p.updatedAt).toLocaleString()}
                </span>
              </button>
              <Button variant="ghost" size="icon" aria-label={`Rename ${p.story.meta.title}`} onClick={() => { setRenaming(p); setName(p.story.meta.title); }}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Duplicate ${p.story.meta.title}`} onClick={() => void duplicate(p)}>
                <Copy />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete ${p.story.meta.title}`}
                onClick={() =>
                  setConfirm({
                    title: `Delete "${p.story.meta.title}"?`,
                    action: "Delete story",
                    body: "It is removed from this browser. Export it first if you want to keep it. This cannot be undone.",
                    run: () => void deleteProject(p.id).then(refresh),
                  })
                }
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <footer className="pb-4 text-xs text-muted-foreground">Built only on the public exports of <code>@grimoire/engine</code> and <code>@grimoire/ui</code>.</footer>

      <Dialog open={renaming !== null} onOpenChange={(o) => !o && setRenaming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename story</DialogTitle>
          </DialogHeader>
          <Input
            autoFocus
            aria-label="Story name"
            value={name}
            maxLength={LIMITS.name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && document.getElementById("rename-ok")?.click()}
          />
          <DialogFooter>
            <Button
              id="rename-ok"
              disabled={name.trim() === ""}
              onClick={async () => {
                if (!renaming) return;
                await putProject({ ...renaming, story: { ...renaming.story, meta: { ...renaming.story.meta, title: name.trim() } }, updatedAt: Date.now() });
                setRenaming(null);
                refresh();
              }}
            >
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Confirm state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
