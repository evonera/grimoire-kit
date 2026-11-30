import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, ChevronDown, Download, FileUp, Film, Layers, Map as MapIcon, Maximize2, Minimize2, Plus, Redo2, RotateCcw, Search, Undo2, Users, Variable } from "lucide-react";
import { toast } from "sonner";
import { stats as engineStats, validate } from "@grimoire/engine";
import type { Diagnostic, Id, Story } from "@grimoire/engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent } from "@/components/ui/card";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Progress } from "@/components/ui/progress";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { putProject } from "@/lib/db";
import type { Project } from "@/lib/db";
import { commit, initHistory, redo, undo } from "@/lib/history";
import type { History } from "@/lib/history";
import { exportStory, importStory, storyBytes } from "@/lib/io";
import { LIMITS } from "@/lib/limits";
import type { AssetMeta } from "@/lib/addAsset";
import { addNode, deleteNode } from "@/lib/ops";
import { Confirm } from "./Confirm";
import type { ConfirmState } from "./Confirm";
import { CastTab } from "./CastTab";
import { AssetsTab } from "./AssetsTab";
import { VariablesTab } from "./VariablesTab";
import { SceneEditor } from "./SceneEditor";
import { SceneList } from "./SceneList";
import { StoryGraph } from "./StoryGraph";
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

function IconTip({ label, shortcut, children }: { label: string; shortcut?: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>
        {label} {shortcut && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

export function Editor({ project, onHome }: { project: Project; onHome: () => void }) {
  const [h, setH] = useState<History<Story>>(() => initHistory(project.story));
  const [assetMeta, setAssetMeta] = useState<Record<string, AssetMeta>>(project.assetMeta ?? {});
  const story = h.present;
  const lastEdit = useRef({ key: "", t: 0 });
  const update: Update = useCallback((f, key) => {
    const now = Date.now();
    const co = !!key && lastEdit.current.key === key && now - lastEdit.current.t < 1000;
    lastEdit.current = { key: key ?? "", t: now };
    setH((prev) => commit(prev, f(prev.present), LIMITS.undoSteps, co));
  }, []);
  const onMeta = useCallback((key: string, meta: AssetMeta) => setAssetMeta((m) => ({ ...m, [key]: meta })), []);

  const [selected, setSelected] = useState<Id>(story.meta.start);
  const [tab, setTab] = useState("scene");
  const [mapWide, setMapWide] = useState(false);
  const [pinned, setPinned] = useState<Id | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [confirmState, setConfirm] = useState<ConfirmState | null>(null);
  const [jumpOpen, setJumpOpen] = useState(false);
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
      putProject({ id: project.id, story, updatedAt: Date.now(), assetMeta }).then(
        () => setSaved("saved"),
        () => toast.error("Could not save to this browser (storage may be full or blocked)."),
      );
    }, 500);
    return () => clearTimeout(t);
  }, [story, assetMeta, project.id]);

  // ── preview story ──
  const blocking = diagnostics.some((d) => d.severity === "error" && BLOCKING.has(d.code));
  const good = useRef(story);
  if (!blocking) good.current = story;
  const base = good.current;
  const previewStory = useMemo<Story>(() => (pinned && pinned in base.nodes ? { ...base, meta: { ...base.meta, start: pinned } } : base), [base, pinned]);

  const select = useCallback((id: Id) => setSelected(id), []);
  const selectAndShow = useCallback((id: Id) => {
    setSelected(id);
    setTab("scene");
    setMapWide(false);
  }, []);

  const addScene = () => {
    const r = addNode(story);
    if (!r.ok) return void toast.error(r.message);
    update(() => r.value.story);
    selectAndShow(r.value.id);
  };
  const deleteScene = (id: Id) => {
    const r = deleteNode(story, id);
    if (!r.ok) return void toast.error(r.message);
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
    toast.success("Exported story.json");
  };
  const doImport = async (file: File | undefined) => {
    if (!file) return;
    const r = importStory(await file.text());
    if (!r.ok) return void toast.error(r.message);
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
        if (errs) toast.warning(`Imported with ${errs} error(s). See the validator.`);
        else toast.success("Imported.");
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

  const leave = () => {
    // Flush the debounce so nothing typed in the last half second is lost.
    void putProject({ id: project.id, story, updatedAt: Date.now(), assetMeta }).finally(onHome);
  };

  if (width < MIN_WIDTH) {
    return (
      <div className="flex h-full flex-col">
        <Empty className="flex-none">
          <EmptyHeader>
            <EmptyTitle>Open the Studio on a larger screen</EmptyTitle>
            <EmptyDescription>
              The editor needs at least {MIN_WIDTH}px of width. You can still play "{story.meta.title}" below.
            </EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" onClick={leave}>
            <ArrowLeft /> Back to projects
          </Button>
        </Empty>
        <div className="min-h-0 flex-1">
          <PreviewFrame view="player" story={previewStory} playKey={playKey} title="Play your story" />
        </div>
      </div>
    );
  }

  const centre = (
    <Tabs value={tab} onValueChange={setTab} className="h-full min-h-0 gap-0">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
        <TabsList>
          <TabsTrigger value="scene">
            <BookOpen /> Scene
          </TabsTrigger>
          <TabsTrigger value="cast">
            <Users /> Cast
          </TabsTrigger>
          <TabsTrigger value="assets">
            <Film /> Assets
          </TabsTrigger>
          <TabsTrigger value="variables">
            <Variable /> Variables
          </TabsTrigger>
          <TabsTrigger value="map">
            <MapIcon /> Map
          </TabsTrigger>
        </TabsList>
        {tab === "map" && (
          <IconTip label={mapWide ? "Show the side panels" : "Give the map the whole window"}>
            <Button variant="outline" size="sm" onClick={() => setMapWide((w) => !w)} aria-pressed={mapWide}>
              {mapWide ? <Minimize2 /> : <Maximize2 />} {mapWide ? "Shrink" : "Expand"}
            </Button>
          </IconTip>
        )}
      </div>
      <TabsContent value="scene" className="min-h-0">
        <ScrollArea className="h-full">
          <div className="p-4">
            <SceneEditor story={story} id={current} update={update} onSelect={select} onPlayFrom={playFrom} confirm={setConfirm} deleteScene={deleteScene} />
          </div>
        </ScrollArea>
      </TabsContent>
      <TabsContent value="cast" className="min-h-0">
        <ScrollArea className="h-full">
          <div className="p-4">
            <CastTab story={story} update={update} confirm={setConfirm} />
          </div>
        </ScrollArea>
      </TabsContent>
      <TabsContent value="assets" className="min-h-0">
        <ScrollArea className="h-full">
          <div className="p-4">
            <AssetsTab story={story} update={update} projectBytes={bytes} confirm={setConfirm} onMeta={onMeta} />
          </div>
        </ScrollArea>
      </TabsContent>
      <TabsContent value="variables" className="min-h-0">
        <ScrollArea className="h-full">
          <div className="p-4">
            <VariablesTab story={story} update={update} />
          </div>
        </ScrollArea>
      </TabsContent>
      <TabsContent value="map" className="min-h-0 p-3">
        <StoryGraph story={story} selected={current} diagnostics={diagnostics} onSelect={select} onOpen={selectAndShow} />
      </TabsContent>
    </Tabs>
  );

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <IconTip label="Back to your stories">
          <Button variant="ghost" size="sm" onClick={leave} aria-label="Back to projects">
            <ArrowLeft /> Projects
          </Button>
        </IconTip>
        <Separator orientation="vertical" className="h-6" />
        <Input
          aria-label="Story title"
          className="h-9 w-60 font-semibold"
          maxLength={LIMITS.name}
          value={story.meta.title}
          onChange={(e) => update((s) => ({ ...s, meta: { ...s.meta, title: e.target.value } }), "title")}
        />
        <span role="status" data-testid="save-state" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className={cn("size-1.5 rounded-full", saved === "saved" ? "bg-emerald-400" : "animate-pulse bg-amber-400")} />
          {saved === "saved" ? "Saved in this browser" : "Saving…"}
        </span>
        <div data-testid="size-state" data-state={sizeState} className="flex w-44 items-center gap-2" title="Project size. Warns at 4 MB, stops at 8 MB.">
          <Progress value={Math.min(100, (bytes / LIMITS.projectMax) * 100)} className={cn("h-1.5", sizeState === "warn" && "[&>div]:bg-amber-400", sizeState === "over" && "[&>div]:bg-red-400")} />
          <span className={cn("shrink-0 text-xs tabular-nums", sizeState === "ok" ? "text-muted-foreground" : sizeState === "warn" ? "text-amber-400" : "text-red-400")}>{fmtMb(bytes)}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <ButtonGroup>
            <IconTip label="Undo" shortcut="Ctrl Z">
              <Button variant="outline" size="icon" aria-label="Undo" disabled={h.past.length === 0} onClick={() => setH(undo)}>
                <Undo2 />
              </Button>
            </IconTip>
            <IconTip label="Redo" shortcut="Shift Ctrl Z">
              <Button variant="outline" size="icon" aria-label="Redo" disabled={h.future.length === 0} onClick={() => setH(redo)}>
                <Redo2 />
              </Button>
            </IconTip>
          </ButtonGroup>
          <Button variant="outline" size="sm" onClick={() => setJumpOpen(true)} aria-label="Jump to scene (Ctrl or Cmd K)">
            <Search /> Jump <Kbd>Ctrl K</Kbd>
          </Button>
          <input ref={fileInput} type="file" accept=".json,application/json" className="sr-only" aria-label="Import story.json" onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = ""; }} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                File <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
                <FileUp /> Import story.json…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={doExport} disabled={sizeState === "over"}>
                <Download /> Export story.json
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" onClick={doExport} disabled={sizeState === "over"}>
            <Download /> Export story.json
          </Button>
        </div>
      </header>

      <main className="min-h-0 flex-1">
        {mapWide ? (
          <div className="h-full">{centre}</div>
        ) : (
          <ResizablePanelGroup orientation="horizontal">
            <ResizablePanel id="scenes" defaultSize="21%" minSize="15%" maxSize="32%">
              <SceneList story={story} selected={current} onSelect={selectAndShow} onAdd={addScene} diagnostics={diagnostics} />
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel id="editor" defaultSize="47%" minSize="30%">
              {centre}
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel id="preview" defaultSize="32%" minSize="24%" maxSize="46%">
              <aside className="flex h-full min-h-0 flex-col gap-3 p-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Live preview</h2>
                  <div className="flex items-center gap-1.5">
                    {pinned && <Badge variant="secondary">from "{pinned}"</Badge>}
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
                <Card className="shrink-0 overflow-hidden py-0" data-testid="preview-box">
                  <CardContent className="h-[300px] p-0">
                    <PreviewFrame view="player" story={previewStory} playKey={playKey} title="Story preview" />
                  </CardContent>
                </Card>
                {blocking ? <p className="text-xs text-amber-400">Preview shows your last working version. Fix the errors below to update it.</p> : <p className="text-xs text-muted-foreground">The preview restarts when you edit.</p>}
                <Separator />
                <ValidatorPanel diagnostics={diagnostics} stats={stats} onSelect={selectAndShow} />
              </aside>
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </main>

      <datalist id="studio-vars">
        {Object.keys(story.variables).map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>

      <CommandDialog open={jumpOpen} onOpenChange={setJumpOpen} title="Jump to scene" description="Type to filter scenes and actions.">
        <CommandInput placeholder="Jump to a scene or run an action…" aria-label="Scene name" />
        <CommandList>
          <CommandEmpty>No scene or action matches.</CommandEmpty>
          <CommandGroup heading="Scenes">
            {Object.keys(story.nodes).map((id) => (
              <CommandItem key={id} value={`${id} ${story.nodes[id]?.lines[0]?.text ?? ""}`} onSelect={() => { selectAndShow(id); setJumpOpen(false); }}>
                <Layers />
                <span className="font-medium">{id}</span>
                <span className="truncate text-muted-foreground">{story.nodes[id]?.lines[0]?.text}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Actions">
            <CommandItem onSelect={() => { setJumpOpen(false); addScene(); }}>
              <Plus /> Add a scene
            </CommandItem>
            <CommandItem onSelect={() => { setJumpOpen(false); setTab("map"); }}>
              <MapIcon /> Open the map
            </CommandItem>
            <CommandItem onSelect={() => { setJumpOpen(false); doExport(); }}>
              <Download /> Export story.json
              <CommandShortcut>file</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
      <Confirm state={confirmState} onClose={() => setConfirm(null)} />
    </div>
  );
}
