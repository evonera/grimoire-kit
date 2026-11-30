import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Download, FileUp, Redo2, RotateCcw, Search, Undo2 } from "lucide-react";
import { stats as engineStats, validate } from "@grimoire/engine";
import type { Diagnostic, Id, Story } from "@grimoire/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { putProject } from "@/lib/db";
import type { Project } from "@/lib/db";
import { commit, initHistory, redo, undo } from "@/lib/history";
import type { History } from "@/lib/history";
import { exportStory, importStory, storyBytes } from "@/lib/io";
import { LIMITS } from "@/lib/limits";
import { addNode, deleteNode } from "@/lib/ops";
import { Confirm } from "./Confirm";
import type { ConfirmState } from "./Confirm";
import { CastTab } from "./CastTab";
import { AssetsTab } from "./AssetsTab";
import { VariablesTab } from "./VariablesTab";
import { SceneEditor } from "./SceneEditor";
import { SceneList } from "./SceneList";
import { ValidatorPanel } from "./ValidatorPanel";
import { PreviewFrame } from "./PreviewFrame";
import type { Update } from "./kit";

/** Errors that would stop the player from running at all; the preview keeps the last good story past these. */
const BLOCKING = new Set(["E000", "E001", "E002", "E011"]);
const MIN_WIDTH = 1100;

const fmtMb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`;

function useWidth(): number {
  const [w, setW] = useState(window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

export function Editor({ project, onHome }: { project: Project; onHome: () => void }) {
  const [h, setH] = useState<History<Story>>(() => initHistory(project.story));
  const story = h.present;
  const lastEdit = useRef({ key: "", t: 0 });
  const update: Update = useCallback((f, key) => {
    const now = Date.now();
    const co = !!key && lastEdit.current.key === key && now - lastEdit.current.t < 1000;
    lastEdit.current = { key: key ?? "", t: now };
    setH((prev) => commit(prev, f(prev.present), LIMITS.undoSteps, co));
  }, []);

  const [selected, setSelected] = useState<Id>(story.meta.start);
  const [tab, setTab] = useState("scene");
  const [pinned, setPinned] = useState<Id | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [confirmState, setConfirm] = useState<ConfirmState | null>(null);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [saved, setSaved] = useState<"saved" | "saving">("saved");
  const width = useWidth();

  const current = story.nodes[selected] ? selected : (Object.keys(story.nodes)[0] ?? story.meta.start);

  // ── validation ──
  const all = useMemo(() => validate(story), [story]);
  const stats = useMemo(() => engineStats(story), [story]);
  const diagnostics = useMemo<Diagnostic[]>(() => {
    // Sprites live in assets.images (so export is one file) and are used by speakers, not scenes.
    const spriteKeys = Object.entries(story.assets?.images ?? {})
      .filter(([k, url]) => k.startsWith("sprite_") && Object.values(story.speakers ?? {}).some((s) => s.sprite === url))
      .map(([k]) => `images["${k}"]`);
    return all.filter((d) => !(d.code === "W003" && spriteKeys.some((k) => d.message.includes(k))));
  }, [all, story]);

  // ── size ──
  const bytes = useMemo(() => storyBytes(story), [story]);
  const sizeState = bytes >= LIMITS.projectMax ? "over" : bytes >= LIMITS.projectWarn ? "warn" : "ok";

  // ── autosave, 500 ms debounce ──
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSaved("saving");
    const t = setTimeout(() => {
      putProject({ id: project.id, story, updatedAt: Date.now() }).then(
        () => setSaved("saved"),
        () => setNotice({ ok: false, text: "Could not save to this browser (storage may be full or blocked)." }),
      );
    }, 500);
    return () => clearTimeout(t);
  }, [story, project.id]);

  // ── preview story ──
  const blocking = diagnostics.some((d) => d.severity === "error" && BLOCKING.has(d.code));
  const good = useRef(story);
  if (!blocking) good.current = story;
  const base = good.current;
  const previewStory = useMemo<Story>(() => (pinned && pinned in base.nodes ? { ...base, meta: { ...base.meta, start: pinned } } : base), [base, pinned]);

  const select = useCallback((id: Id) => {
    setSelected(id);
    setTab((t) => (t === "map" || t === "scene" ? "scene" : t));
  }, []);
  const selectAndShow = useCallback((id: Id) => {
    setSelected(id);
    setTab("scene");
  }, []);

  const addScene = () => {
    const r = addNode(story);
    if (!r.ok) return setNotice({ ok: false, text: r.message });
    update(() => r.value.story);
    selectAndShow(r.value.id);
  };
  const deleteScene = (id: Id) => {
    const r = deleteNode(story, id);
    if (!r.ok) return setNotice({ ok: false, text: r.message });
    update(() => r.value);
    if (pinned === id) setPinned(null);
    setSelected(Object.keys(r.value.nodes)[0] as Id);
  };
  const playFrom = (id: Id) => {
    setPinned(id);
    setPlayKey((k) => k + 1);
  };

  // ── import / export ──
  const fileInput = useRef<HTMLInputElement>(null);
  const doExport = () => {
    const url = URL.createObjectURL(new Blob([exportStory(story)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "story.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice({ ok: true, text: "Exported story.json." });
  };
  const doImport = async (file: File | undefined) => {
    if (!file) return;
    const r = importStory(await file.text());
    if (!r.ok) return setNotice({ ok: false, text: r.message });
    setConfirm({
      title: "Replace this story?",
      action: "Replace",
      body: `"${r.story.meta.title}" will replace what is open now. You can undo it with Ctrl+Z.`,
      run: () => {
        update(() => r.story);
        setSelected(r.story.meta.start);
        setPinned(null);
        setPlayKey((k) => k + 1);
        const errs = r.diagnostics.filter((d) => d.severity === "error").length;
        setNotice({ ok: errs === 0, text: errs ? `Imported with ${errs} error(s). See the validator.` : "Imported." });
      },
    });
  };

  // ── keyboard ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const tag = (e.target as HTMLElement | null)?.tagName ?? "";
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement | null)?.isContentEditable === true;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setJumpOpen(true);
      } else if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setH((p) => (e.shiftKey ? redo(p) : undo(p)));
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        setH((p) => redo(p));
      } else if (e.key === "Delete" && !typing && !confirmState && !jumpOpen) {
        e.preventDefault();
        document.getElementById("delete-scene-button")?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmState, jumpOpen]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const leave = () => {
    // Flush the debounce so nothing typed in the last half second is lost.
    void putProject({ id: project.id, story, updatedAt: Date.now() }).finally(onHome);
  };

  if (width < MIN_WIDTH) {
    return (
      <div className="flex h-full flex-col">
        <div className="grid gap-3 p-6">
          <h1 className="text-lg font-semibold">Open the Studio on a larger screen</h1>
          <p className="max-w-prose text-sm text-muted-foreground">The editor needs at least {MIN_WIDTH}px of width. You can still play "{story.meta.title}" right here.</p>
          <div>
            <Button variant="outline" onClick={leave}>
              <ArrowLeft /> Back to projects
            </Button>
          </div>
        </div>
        <div className="min-h-0 flex-1">
          <PreviewFrame view="player" story={previewStory} playKey={playKey} title="Play your story" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <Button variant="ghost" size="sm" onClick={leave} aria-label="Back to projects">
          <ArrowLeft /> Projects
        </Button>
        <Input
          aria-label="Story title"
          className="h-9 w-64 font-semibold"
          maxLength={LIMITS.name}
          value={story.meta.title}
          onChange={(e) => update((s) => ({ ...s, meta: { ...s.meta, title: e.target.value } }), "title")}
        />
        <span role="status" data-testid="save-state" className="text-xs text-muted-foreground">
          {saved === "saved" ? "Saved in this browser" : "Saving…"}
        </span>
        <span data-testid="size-state" data-state={sizeState} className={cn("text-xs", sizeState === "ok" ? "text-muted-foreground" : sizeState === "warn" ? "text-amber-400" : "text-red-400")}>
          {fmtMb(bytes)} of 8 MB{sizeState === "warn" ? " · getting large" : sizeState === "over" ? " · over the limit" : ""}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Undo" title="Undo (Ctrl/Cmd+Z)" disabled={h.past.length === 0} onClick={() => setH(undo)}>
            <Undo2 />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Redo" title="Redo (Shift+Ctrl/Cmd+Z)" disabled={h.future.length === 0} onClick={() => setH(redo)}>
            <Redo2 />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setJumpOpen(true)} title="Jump to scene (Ctrl/Cmd+K)">
            <Search /> Jump <kbd className="ml-1 rounded border px-1 text-[10px] text-muted-foreground">Ctrl K</kbd>
          </Button>
          <input ref={fileInput} type="file" accept=".json,application/json" className="sr-only" aria-label="Import story.json" onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = ""; }} />
          <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
            <FileUp /> Import
          </Button>
          <Button size="sm" onClick={doExport} disabled={sizeState === "over"}>
            <Download /> Export story.json
          </Button>
        </div>
      </header>

      {notice && (
        <div role={notice.ok ? "status" : "alert"} className={cn("border-b px-4 py-2 text-sm", notice.ok ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300")}>
          {notice.text}
        </div>
      )}

      <main className="grid min-h-0 flex-1 grid-cols-[250px_minmax(0,1fr)_420px]">
        <aside className="flex min-h-0 flex-col border-r p-3">
          <SceneList story={story} selected={current} onSelect={selectAndShow} onAdd={addScene} diagnostics={diagnostics} />
        </aside>

        <section className="min-h-0 overflow-y-auto p-4" aria-label="Editor">
          <Tabs value={tab} onValueChange={setTab} className="gap-4">
            <TabsList>
              <TabsTrigger value="scene">Scene</TabsTrigger>
              <TabsTrigger value="cast">Cast</TabsTrigger>
              <TabsTrigger value="assets">Assets</TabsTrigger>
              <TabsTrigger value="variables">Variables</TabsTrigger>
              <TabsTrigger value="map">Map</TabsTrigger>
            </TabsList>
            <TabsContent value="scene">
              <SceneEditor story={story} id={current} update={update} onSelect={select} onPlayFrom={playFrom} confirm={setConfirm} deleteScene={deleteScene} />
            </TabsContent>
            <TabsContent value="cast">
              <CastTab story={story} update={update} confirm={setConfirm} />
            </TabsContent>
            <TabsContent value="assets">
              <AssetsTab story={story} update={update} projectBytes={bytes} confirm={setConfirm} />
            </TabsContent>
            <TabsContent value="variables">
              <VariablesTab story={story} update={update} />
            </TabsContent>
            <TabsContent value="map">
              <p className="mb-2 text-sm text-muted-foreground">Click a scene to open it.</p>
              <div className="h-[520px] overflow-hidden rounded-lg border">
                <PreviewFrame view="map" story={story} playKey={0} selected={current} onSelect={selectAndShow} title="Story map" />
              </div>
            </TabsContent>
          </Tabs>
        </section>

        <aside className="flex min-h-0 flex-col gap-3 border-l p-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Live preview</h2>
            <div className="flex items-center gap-1">
              {pinned && <span className="text-xs text-muted-foreground">from "{pinned}"</span>}
              {pinned && (
                <Button size="sm" variant="ghost" onClick={() => { setPinned(null); setPlayKey((k) => k + 1); }}>
                  From start
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setPlayKey((k) => k + 1)} aria-label="Restart preview">
                <RotateCcw /> Restart
              </Button>
            </div>
          </div>
          <div className="relative h-[300px] shrink-0 overflow-hidden rounded-lg border" data-testid="preview-box">
            <PreviewFrame view="player" story={previewStory} playKey={playKey} title="Story preview" />
          </div>
          {blocking && <p className="text-xs text-amber-400">Preview shows your last working version. Fix the errors below to update it.</p>}
          <p className="text-xs text-muted-foreground">The preview restarts when you edit.</p>
          <ValidatorPanel diagnostics={diagnostics} stats={stats} onSelect={selectAndShow} />
        </aside>
      </main>

      <datalist id="studio-vars">
        {Object.keys(story.variables).map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>

      <JumpDialog open={jumpOpen} onClose={() => setJumpOpen(false)} story={story} onPick={selectAndShow} />
      <Confirm state={confirmState} onClose={() => setConfirm(null)} />
    </div>
  );
}

function JumpDialog({ open, onClose, story, onPick }: { open: boolean; onClose: () => void; story: Story; onPick: (id: Id) => void }) {
  const [q, setQ] = useState("");
  useEffect(() => {
    if (open) setQ("");
  }, [open]);
  const ids = Object.keys(story.nodes).filter((id) => id.includes(q.toLowerCase()) || (story.nodes[id]?.lines[0]?.text ?? "").toLowerCase().includes(q.toLowerCase()));
  const pick = (id: Id) => {
    onPick(id);
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Jump to scene</DialogTitle>
          <DialogDescription>Type to filter, press Enter to open the first match.</DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          aria-label="Scene name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && ids[0]) pick(ids[0]);
          }}
        />
        <ul className="max-h-64 overflow-y-auto">
          {ids.slice(0, 50).map((id) => (
            <li key={id}>
              <button type="button" className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent" onClick={() => pick(id)}>
                <span className="font-medium">{id}</span> <span className="text-muted-foreground">{story.nodes[id]?.lines[0]?.text.slice(0, 50)}</span>
              </button>
            </li>
          ))}
          {ids.length === 0 && <li className="p-2 text-sm text-muted-foreground">No scene matches.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
