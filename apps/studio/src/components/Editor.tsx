import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Download, FileUp, Film, ImagePlus, ListTree, Map as MapIcon, Maximize2, Minimize2, MoreHorizontal, Palette, PenLine, Play, Plus, Redo2, RotateCcw, Search, Settings2, ShieldCheck, Sparkles, Star, Trash2, Undo2, Users, Variable } from "lucide-react";
import { toast } from "sonner";
import { stats as engineStats, validate } from "@grimoire/engine";
import type { Diagnostic, Id, Story } from "@grimoire/engine";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { ButtonGroup } from "./ui/button-group";
import { Card, CardContent } from "./ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { JumpPalette } from "./JumpPalette";
import { SNIPPETS, insertSnippet } from "../lib/snippets";
import type { SnippetId } from "../lib/snippets";
import { withCredits } from "../lib/ai/disclosure";
import { GenerateDialog } from "./ai/GenerateDialog";
import { SoundDialog } from "./ai/SoundDialog";
import { ImproveDialog } from "./ai/ImproveDialog";
import { useAi } from "./ai/AiContext";
import { Menubar, MenubarCheckboxItem, MenubarContent, MenubarItem, MenubarMenu, MenubarSeparator, MenubarShortcut, MenubarSub, MenubarSubContent, MenubarSubTrigger, MenubarTrigger } from "./ui/menubar";
import { SNIPPET_ICONS } from "./SnippetMenu";
import { inMenu } from "../lib/keys";
import { SceneMenubarItems } from "./SceneActions";
import type { SceneActionsFor } from "./SceneActions";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Input } from "./ui/input";
import { Kbd } from "./ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Progress } from "./ui/progress";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./ui/resizable";
import { ScrollArea } from "./ui/scroll-area";
import { Separator } from "./ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { MOD, cn, fmtBytes } from "../lib/utils";
import { putProjectIfUnchanged, stashProject } from "../lib/db";
import type { Project } from "../lib/db";
import { commit, initHistory, redo, undo } from "../lib/history";
import { dismissUndoToasts } from "../lib/undoToasts";
import type { History } from "../lib/history";
import { exportStory, importStory, storyBytes } from "../lib/io";
import { slugId } from "../lib/ids";
import { exportHtml } from "../lib/exportHtml";
import { loadPlayerBundle } from "../lib/playerBundle";
import { guidanceScenes, storyHasGuidance } from "../lib/guidance";
import { LIMITS } from "../lib/limits";
import { addAsset, metaKey } from "../lib/addAsset";
import type { AssetMeta } from "../lib/addAsset";
import type { AssetKind } from "../lib/limits";
import { addNode, deleteNode, incomingLinks, moveNodeStart } from "../lib/ops";
import { BackupMenuItem } from "./BackupPanel";
import { Confirm } from "./Confirm";
import type { ConfirmState } from "./Confirm";
import { CastTab } from "./CastTab";
import { AssetsTab } from "./AssetsTab";
import { VariablesTab } from "./VariablesTab";
import { ThemeTab } from "./ThemeTab";
import { SceneEditor } from "./SceneEditor";
import { SceneList } from "./SceneList";
import { StoryGraph } from "./StoryGraph";
import { ValidatorPanel } from "./ValidatorPanel";
import { PreviewFrame } from "./PreviewFrame";
import type { Update } from "./kit";
import { hiddenChrome, isTextField } from "../lib/chrome";
import type { Focus } from "../lib/chrome";

/** Errors that would stop the player from running at all; the preview keeps the last good story past these. */
const BLOCKING = new Set(["E000", "E001", "E002", "E011", "E012"]);
/** iPad landscape (1024 px) can edit: teachers use tablets. */
const MIN_WIDTH = 1024;


function useHeight(): number {
  const [h, setH] = useState(window.innerHeight);
  useEffect(() => {
    const on = () => setH(window.innerHeight);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return h;
}

/** Where the focused text field lives: the top bar, the page, or nowhere. */
function useFieldFocus(): Focus {
  const [f, setF] = useState<Focus>(null);
  useEffect(() => {
    const on = () => {
      const el = document.activeElement;
      setF(isTextField(el) ? (el?.closest("header") ? "header" : el?.closest("main") ? "main" : null) : null);
    };
    document.addEventListener("focusin", on);
    document.addEventListener("focusout", on);
    return () => { document.removeEventListener("focusin", on); document.removeEventListener("focusout", on); };
  }, []);
  return f;
}

function useWidth(): number {
  const [w, setW] = useState(window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

const saveText = (s: "saved" | "saving" | "conflict", long: boolean): string => (s === "saved" ? "Saved in this browser" : s === "saving" ? "Saving…" : long ? "Not saved: this story changed in another tab" : "Not saved");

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
  const hRef = useRef(h);
  hRef.current = h;
  const lastEdit = useRef({ key: "", t: 0 });
  const update: Update = useCallback((f, key, label) => {
    const now = Date.now();
    const co = !!key && lastEdit.current.key === key && now - lastEdit.current.t < 1000;
    lastEdit.current = { key: key ?? "", t: now };
    setH((prev) => commit(prev, f(prev.present), LIMITS.undoSteps, co, label ?? (key ? "typing" : "edit")));
  }, []);
  // Uploaded files enter through here: the key is picked from the story as it is at that moment.
  const pendingMeta = useRef(new Map<number, { key: string; meta: AssetMeta }>());
  const metaSeq = useRef(0);
  const addAssetFile = useCallback(
    (kind: AssetKind, name: string, dataUrl: string, meta: AssetMeta = { source: "upload" }, assign?: (s: Story, key: string) => Story) => {
      const id = ++metaSeq.current;
      update(
        (s) => {
          const r = addAsset(s, kind, name, dataUrl);
          pendingMeta.current.set(id, { key: metaKey(r.group, r.key), meta });
          return assign ? assign(r.story, r.key) : r.story;
        },
        undefined,
        meta.source === "upload" ? "add asset" : "add AI asset",
      );
    },
    [update],
  );
  useEffect(() => {
    if (pendingMeta.current.size === 0) return;
    const add = Object.fromEntries([...pendingMeta.current.values()].map((v) => [v.key, v.meta]));
    pendingMeta.current.clear();
    setAssetMeta((m) => ({ ...m, ...add }));
  }, [h]);
  const stepHistory = useCallback((dir: "undo" | "redo") => {
    const cur = hRef.current;
    const label = dir === "undo" ? cur.presentLabel : (cur.futureLabels[0] ?? "edit");
    if (dir === "undo" ? cur.past.length === 0 : cur.future.length === 0) return;
    setH((p) => (dir === "undo" ? undo(p) : redo(p)));
    dismissUndoToasts();
    toast(`${dir === "undo" ? "Undid" : "Redid"}: ${label || "edit"}`, { duration: 2500 });
  }, []);

  const [selected, setSelected] = useState<Id>(() => story.meta.start);
  const [tab, setTab] = useState("scene");
  // Phones and small tablets: one pane at a time (scenes, write, play, check).
  const [pane, setPane] = useState<"scenes" | "write" | "play" | "check">("write");
  const [mapWide, setMapWide] = useState(false);
  const [pinned, setPinned] = useState<Id | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [confirmState, setConfirm] = useState<ConfirmState | null>(null);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [fullOpen, setFullOpen] = useState(false);
  const fullBtn = useRef<HTMLButtonElement>(null);
  const viewTrigger = useRef<HTMLButtonElement>(null);
  // Focus goes back to whatever opened the full-window preview: the "Full window" button or the View menu.
  const fullOpener = useRef<HTMLElement | null>(null);
  const openFull = (from: HTMLElement | null) => {
    fullOpener.current = from;
    setFullOpen(true);
  };
  const [gen, setGen] = useState<{ kind: "backdrop" | "sprite"; forScene?: Id; forSpeaker?: string } | null>(null);
  const [snd, setSnd] = useState<{ kind: "music" | "sfx" } | null>(null);
  const [improveOpen, setImproveOpen] = useState(false);
  const { openSettings, client: ai } = useAi();
  const [saved, setSaved] = useState<"saved" | "saving" | "conflict">("saved");
  // Set when another tab saved this story after this tab read it. Saving stops until the user chooses.
  const [conflict, setConflict] = useState<Project | "deleted" | null>(null);
  const conflictRef = useRef(false);
  conflictRef.current = conflict !== null;
  // `updatedAt` of the copy this tab last read or wrote. Saves are refused when the stored copy is newer.
  const baseAt = useRef(project.updatedAt);
  const width = useWidth();
  const compact = width < MIN_WIDTH;
  const hide = hiddenChrome(useHeight(), useFieldFocus());
  const strip = useRef<HTMLDivElement>(null);
  const [stripMore, setStripMore] = useState(false);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const on = () => setStripMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 1);
    on();
    const ro = new ResizeObserver(on);
    ro.observe(el);
    el.addEventListener("scroll", on, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener("scroll", on); };
  }, [compact, mapWide, tab]);
  // Keep the chosen tab in view when the strip scrolls.
  useEffect(() => {
    strip.current?.querySelector('[data-state="active"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [tab, compact]);

  // Scenes opened before this one. When the open scene disappears (Undo of "add scene"), go back to the last one still there, not to the first.
  const visited = useRef<Id[]>([]);
  useEffect(() => {
    if (visited.current[visited.current.length - 1] !== selected) visited.current = [...visited.current.slice(-19), selected];
  }, [selected]);
  const current = story.nodes[selected] ? selected : ([...visited.current].reverse().find((id) => story.nodes[id]) ?? Object.keys(story.nodes)[0] ?? story.meta.start);

  // ── validation ──
  const all = useMemo(() => validate(story), [story]);
  const guidance = useMemo(() => guidanceScenes(story), [story]);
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

  // ── autosave, 500 ms debounce, plus a flush when the tab is hidden or closed ──
  const first = useRef(true);
  // What was last written, so a flush can tell whether anything is unsaved without waiting for effects.
  const lastSaved = useRef({ story: project.story, assetMeta: project.assetMeta ?? {} });
  const latest = useRef({ story, assetMeta });
  latest.current = { story, assetMeta };
  // Saves run one after another, so each one's check uses the time the previous one really wrote.
  const chain = useRef<Promise<unknown> | null>(null);
  const doSave = async (force: boolean): Promise<boolean> => {
    const snap = latest.current;
    const base = baseAt.current;
    const at = Math.max(Date.now(), base + 1);
    const r = await putProjectIfUnchanged({ id: project.id, story: snap.story, updatedAt: at, assetMeta: snap.assetMeta, ...(project.aiDrafted ? { aiDrafted: project.aiDrafted } : {}) }, force ? Infinity : base);
    if (!r.ok) {
      setConflict(r.stored ?? "deleted");
      return false;
    }
    baseAt.current = at;
    lastSaved.current = { story: snap.story, assetMeta: snap.assetMeta };
    return true;
  };
  /** Resolves true when written, false when another tab saved a newer copy or deleted the story (then `conflict` is set). */
  const saveNow = useCallback((force = false): Promise<boolean> => {
    // Start at once when idle: a write begun in `pagehide` must open its transaction before the page goes.
    const p = chain.current ? chain.current.then(() => doSave(force), () => doSave(force)) : doSave(force);
    const tracked: Promise<unknown> = p.then(() => {}, () => {}).then(() => { if (chain.current === tracked) chain.current = null; });
    chain.current = tracked;
    return p;
  }, [project.id]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSaved("saving");
    const t = setTimeout(() => {
      saveNow().then(
        (ok) => setSaved(ok ? "saved" : "conflict"),
        () => toast.error("Could not save to this browser (storage may be full or blocked)."),
      );
    }, 500);
    return () => clearTimeout(t);
  }, [story, assetMeta, saveNow]);
  useEffect(() => {
    const flush = () => {
      if (conflictRef.current) return;
      if (latest.current.story === lastSaved.current.story && latest.current.assetMeta === lastSaved.current.assetMeta) return;
      stashProject({ id: project.id, story: latest.current.story, updatedAt: Date.now(), assetMeta: latest.current.assetMeta, ...(project.aiDrafted ? { aiDrafted: project.aiDrafted } : {}) }, baseAt.current);
      void saveNow().catch(() => {});
    };
    const onVisibility = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [saveNow]);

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
    setPane("write");
  }, []);

  const addScene = () => {
    const r = addNode(story);
    if (!r.ok) return void toast.error(r.message);
    update(() => r.value.story, undefined, "add scene");
    selectAndShow(r.value.id);
  };
  // Snippets: one structure, one undo step, then show its first scene.
  const addSnippet = (sid: SnippetId) => {
    const r = insertSnippet(story, current, sid);
    if (!r.ok) return void toast.error(r.message);
    update(() => r.story, undefined, `insert ${SNIPPETS.find((x) => x.id === sid)?.label.toLowerCase() ?? "snippet"}`);
    selectAndShow(r.focus);
    toast.success(r.note, { action: { label: "Play from here", onClick: () => playFrom(r.focus) } });
  };
  const deleteScene = (id: Id) => {
    const r = deleteNode(story, id);
    if (!r.ok) return void toast.error(r.message);
    update(() => r.value, undefined, `delete scene ${id}`);
    if (pinned === id) setPinned(null);
    setSelected(Object.keys(r.value.nodes)[0] as Id);
  };
  const playFrom = (id: Id) => {
    setPinned(id);
    setPlayKey((k) => k + 1);
    setPane("play");
  };
  // Scene actions live here so the menubar, the scene panel and the Delete key share one path.
  const setStart = (id: Id) => {
    update((s) => moveNodeStart(s, id), undefined, `set ${id} as start`);
    const n = story.nodes[id];
    if (n?.choices || n?.next) toast.success(`“${id}” is now the first scene.`);
    else toast.warning(`“${id}” is now the first scene, but it has no choice or next scene, so the story ends there.`);
  };
  const requestDelete = (id: Id) => {
    const links = incomingLinks(story, id);
    setConfirm({
      title: `Delete scene "${id}"?`,
      action: "Delete scene", destructive: true,
      run: () => deleteScene(id),
      body: links.length ? (
        <div className="grid gap-2">
          <p>These links point here and will turn into errors until you fix them:</p>
          <ul className="list-disc pl-5">
            {links.map((l, i) => (
              <li key={i}>
                {l.from} ({l.kind === "next" ? "next" : `choice ${(l.index ?? 0) + 1}`})
              </li>
            ))}
          </ul>
        </div>
      ) : (
        "Nothing links to this scene."
      ),
    });
  };
  const improve = () => setImproveOpen(true);
  const sceneActions: SceneActionsFor = (id) => [
    { key: "play", label: "Play from this scene", icon: <Play />, run: () => playFrom(id) },
    { key: "start", label: "Set as start scene", icon: <Star />, run: () => setStart(id), disabled: story.meta.start === id },
    { key: "improve", label: "Improve with AI…", icon: <Sparkles />, run: () => { setSelected(id); improve(); } },
    { key: "delete", label: "Delete scene…", icon: <Trash2 />, run: () => requestDelete(id), destructive: true, split: true, ...(id === current ? { shortcut: "Del" } : {}) },
  ];
  const generateBackdrop = () => setGen({ kind: "backdrop", forScene: current });

  // ── import / export ──
  const fileInput = useRef<HTMLInputElement>(null);
  const doExport = (html = false) => {
    const go = html === true ? exportHtmlNow : exportNow;
    if (!storyHasGuidance(story)) return go();
    setConfirm({
      title: "Export anyway?",
      action: "Export anyway",
      body: `Some text still has [guidance]${guidance.length ? ` (${guidance.length} scene${guidance.length > 1 ? "s" : ""})` : ""}. Players will see the brackets as they are.`,
      run: go,
    });
  };
  const exportHtmlNow = async () => {
    try {
      const r = await exportHtml(withCredits(story, assetMeta), await loadPlayerBundle());
      const url = URL.createObjectURL(new Blob([r.html], { type: "text/html" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slugId(story.meta.title, "story")}.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const mb = `${(r.bytes / 1024 / 1024).toFixed(1)} MB`;
      toast.success(`Exported a playable HTML file (${mb}). It uses the story's own theme, not a game app's status panel or fonts.`);
      if (r.tooBig) toast.warning(`This file is ${mb}. It may be slow to open or hard to share.`);
      if (r.failed.length) toast.warning(`${r.failed.length} picture or sound could not be fetched and is missing from the file (${r.failed.slice(0, 3).join(", ")}).`);
    } catch {
      toast.error("Could not build the HTML file. Run the Studio build once so the player exists, then try again.");
    }
  };
  const exportNow = () => {
    // AI disclosure travels with the file: see lib/ai/disclosure.ts.
    const url = URL.createObjectURL(new Blob([exportStory(withCredits(story, assetMeta))], { type: "application/json" }));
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
      body: `"${r.story.meta.title}" will replace what is open now. You can undo it with ${MOD}+Z.`,
      run: () => {
        update(() => r.story, undefined, "import");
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
  const deleteRef = useRef(() => {});
  deleteRef.current = () => requestDelete(current);
  // The text field typed in since it last got focus: only there does the browser have its own text undo to do.
  const editedField = useRef<EventTarget | null>(null);
  useEffect(() => {
    const onInput = (e: Event) => void (editedField.current = e.target);
    const onFocus = () => void (editedField.current = null);
    document.addEventListener("input", onInput, true);
    document.addEventListener("focusin", onFocus, true);
    return () => {
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("focusin", onFocus, true);
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const tag = (e.target as HTMLElement | null)?.tagName ?? "";
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement | null)?.isContentEditable === true;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setJumpOpen(true);
      } else if (mod && e.key.toLowerCase() === "z") {
        // In a text field the browser's own undo handles the typing; story undo is for everything else.
        // shortcut: a field not typed in since it got focus has nothing of its own to undo, so the story undo runs there.
        // After typing in field A and moving to B, Ctrl+Z in B undoes the story step, which includes A's typing.
        if (typing && editedField.current === e.target) return;
        e.preventDefault();
        stepHistory(e.shiftKey ? "redo" : "undo");
      } else if (mod && e.key.toLowerCase() === "y") {
        if (typing && editedField.current === e.target) return;
        e.preventDefault();
        stepHistory("redo");
      } else if (e.key === "Delete" && !typing && !confirmState && !jumpOpen && !inMenu(e.target)) {
        // Inside an open menu Delete is the menu's key, not "delete this scene".
        e.preventDefault();
        deleteRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmState, jumpOpen, stepHistory]);

  const leave = () => {
    // Flush the debounce so nothing typed in the last half second is lost. Stay when another tab's newer copy would be lost.
    if (latest.current.story === lastSaved.current.story && latest.current.assetMeta === lastSaved.current.assetMeta) return onHome();
    void saveNow().then((ok) => { if (ok) onHome(); else setSaved("conflict"); }, onHome);
  };
  const loadNewer = () => {
    if (!conflict) return;
    if (conflict === "deleted") return onHome();
    baseAt.current = conflict.updatedAt;
    first.current = true; // the story swap below is not an edit: do not save it back
    lastSaved.current = { story: conflict.story, assetMeta: conflict.assetMeta ?? {} };
    setH(initHistory(conflict.story));
    setAssetMeta(conflict.assetMeta ?? {});
    setPinned(null);
    setPlayKey((k) => k + 1);
    setConflict(null);
    setSaved("saved");
    toast.success("Loaded the newer copy from the other tab.");
  };
  const keepMine = () => {
    if (!conflict) return;
    if (conflict !== "deleted") baseAt.current = conflict.updatedAt;
    setConflict(null);
    setSaved("saving");
    saveNow(true).then(
      () => { setSaved("saved"); toast.success("Saved your version. The other tab's changes to this story were replaced."); },
      () => toast.error("Could not save to this browser (storage may be full or blocked)."),
    );
  };

  const centre = (
    <Tabs value={tab} onValueChange={(v) => { setTab(v); setMapWide(v === "map" && !compact); }} className="h-full min-h-0 gap-0">
      <div hidden={compact && hide.tabStrip} className={cn("flex items-center justify-between gap-2 border-b py-2", compact ? "px-2" : "px-4")}>
        {/* On a phone the six tabs share the row evenly, icon over label, so none is cut off. In the tablet layout the strip scrolls sideways when the pane is narrow, so every tab stays reachable. */}
        <div className="@container min-w-0 flex-1" data-overflow={stripMore || undefined} data-testid="tab-strip">
        <TabsList ref={strip} className={cn(compact ? "grid w-full grid-cols-6 [&>button]:h-auto [&>button]:flex-col [&>button]:gap-0.5 [&>button]:px-0.5 [&>button]:py-1 [&>button]:text-[11px]" : "max-w-full justify-start overflow-x-auto [&>button]:flex-none @max-[519px]:[&_svg]:hidden")}>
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
          <TabsTrigger value="theme">
            <Palette /> Theme
          </TabsTrigger>
          <TabsTrigger value="map">
            <MapIcon /> Map
          </TabsTrigger>
        </TabsList>
        </div>
        {tab === "map" && !compact && (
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
            <SceneEditor
              story={story}
              id={current}
              update={update}
              onSelect={select}
              onPlayFrom={playFrom}
              actions={sceneActions(current)}
              onGenerateBackdrop={generateBackdrop}
              onSnippet={addSnippet}
            />
          </div>
        </ScrollArea>
      </TabsContent>
      <TabsContent value="cast" className="min-h-0">
        <ScrollArea className="h-full">
          <div className="p-4">
            <CastTab story={story} update={update} confirm={setConfirm} onGenerateSprite={(sid) => setGen({ kind: "sprite", forSpeaker: sid })} />
          </div>
        </ScrollArea>
      </TabsContent>
      <TabsContent value="assets" className="min-h-0">
        <ScrollArea className="h-full">
          <div className="p-4">
            <AssetsTab story={story} update={update} projectBytes={bytes} confirm={setConfirm} onAdd={addAssetFile} assetMeta={assetMeta} onGenerate={(kind) => setGen({ kind })} onGenerateSound={(kind) => setSnd({ kind })} />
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
      <TabsContent value="theme" className="min-h-0">
        <ScrollArea className="h-full">
          <div className="p-4">
            <ThemeTab story={story} update={update} />
          </div>
        </ScrollArea>
      </TabsContent>
      <TabsContent value="map" className="min-h-0 p-3">
        <StoryGraph story={story} selected={current} actions={sceneActions} diagnostics={diagnostics} onSelect={select} onOpen={selectAndShow} />
      </TabsContent>
    </Tabs>
  );


  const dialogs = (
    <>
      <datalist id="studio-vars">
        {Object.keys(story.variables).map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>

      <GenerateDialog
        open={gen !== null}
        onOpenChange={(o) => !o && setGen(null)}
        kind={gen?.kind ?? "backdrop"}
        onAdd={(a) => {
          const target = gen;
          addAssetFile(a.kind, a.name, a.dataUrl, a.meta, (s, key) => {
            if (target?.forScene && s.nodes[target.forScene]) {
              const n = s.nodes[target.forScene]!;
              return { ...s, nodes: { ...s.nodes, [target.forScene]: { ...n, scene: { ...(n.scene ?? {}), image: key } } } };
            }
            if (target?.forSpeaker && s.speakers?.[target.forSpeaker]) {
              return { ...s, speakers: { ...s.speakers, [target.forSpeaker]: { ...s.speakers[target.forSpeaker]!, sprite: a.dataUrl } } };
            }
            return s;
          });
          toast.success(`Added ${a.name} (AI-made).`);
        }}
      />
      <SoundDialog
        open={snd !== null}
        onOpenChange={(o) => !o && setSnd(null)}
        kind={snd?.kind ?? "sfx"}
        onAdd={(a) => {
          // Also set it on the scene being edited, so Play shows it at once.
          addAssetFile(a.kind, a.name, a.dataUrl, a.meta, (s, key) => {
            const n = s.nodes[current];
            return n ? { ...s, nodes: { ...s.nodes, [current]: { ...n, scene: { ...(n.scene ?? {}), [a.kind]: key } } } } : s;
          });
          toast.success(`Added ${a.name} (AI-made) to this scene.`);
        }}
      />
      <ImproveDialog
        open={improveOpen}
        onOpenChange={setImproveOpen}
        story={story}
        id={current}
        onAccept={(node) => {
          update((s) => ({ ...s, nodes: { ...s.nodes, [current]: node } }), undefined, `AI rewrite of ${current}`);
          toast.success(`Updated ${current}. ${MOD}+Z undoes it.`);
        }}
      />
      <JumpPalette
        open={jumpOpen}
        onOpenChange={setJumpOpen}
        story={story}
        onPick={selectAndShow}
        onAdd={addScene}
        onMap={() => setTab("map")}
        onExport={() => doExport()}
      />
      <Dialog open={fullOpen} onOpenChange={setFullOpen}>
        {/* Focus the dialog, not the first tabbable thing (the iframe): Escape then reaches Radix at once, and from inside the frame it arrives by postMessage. */}
        <DialogContent className="flex h-[92vh] w-[96vw] max-w-none flex-col gap-2 p-3 sm:max-w-none" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} onCloseAutoFocus={(e) => {
            // The opener may be gone (the map fills the window and hides the preview pane); then try the button, else let Radix decide.
            const back = [fullOpener.current, fullBtn.current].find((el) => el?.isConnected);
            if (!back) return;
            e.preventDefault();
            back.focus();
          }}>
          <DialogHeader>
            <DialogTitle>Play “{story.meta.title}”</DialogTitle>
            <DialogDescription>The same player as the preview, at full size. Escape closes it.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-hidden rounded-lg border">
            <PreviewFrame story={previewStory} playKey={playKey} title="Story preview, full window" onEscape={() => setFullOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
      <Confirm state={confirmState} onClose={() => setConfirm(null)} />
      {/* No Escape and no outside click: the user picks a side, so nothing is lost by accident. */}
      <AlertDialog open={conflict !== null}>
        <AlertDialogContent data-testid="conflict-dialog" onEscapeKeyDown={(e) => e.preventDefault()}>
          <AlertDialogHeader>
            <AlertDialogTitle>{conflict === "deleted" ? "This story was deleted in another tab" : "This story changed in another tab"}</AlertDialogTitle>
            <AlertDialogDescription>
              {conflict === "deleted"
                ? "Your latest edits in this tab are not saved. Keep your version to save the story again, or go back to your projects and let it go."
                : "Another tab saved this story after you opened it here. Your latest edits in this tab are not saved yet. Load the newer copy and these edits are dropped, or keep yours and the other tab's changes are replaced."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={keepMine}>Keep my version</AlertDialogCancel>
            <AlertDialogAction onClick={loadNewer}>{conflict === "deleted" ? "Back to projects" : "Load the newer copy"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  const previewTools = (
    <div className="flex flex-wrap items-center gap-1.5">
      {pinned && <Badge variant="secondary">from “{pinned}”</Badge>}
      {pinned && (
        <Button size="sm" variant="ghost" onClick={() => { setPinned(null); setPlayKey((k) => k + 1); }}>
          From start
        </Button>
      )}
      <Button size="sm" variant="outline" onClick={() => setPlayKey((k) => k + 1)} aria-label="Restart preview">
        <RotateCcw /> Restart
      </Button>
      <Button ref={fullBtn} size="sm" variant="outline" onClick={() => openFull(fullBtn.current)} aria-label="Play full window">
        <Maximize2 /> Full window
      </Button>
    </div>
  );

  if (compact) {
    const errors = diagnostics.filter((d) => d.severity === "error").length;
    const panes = [
      { id: "scenes", label: "Scenes", icon: <ListTree /> },
      { id: "write", label: "Write", icon: <PenLine /> },
      { id: "play", label: "Play", icon: <Play /> },
      { id: "check", label: "Check", icon: <ShieldCheck /> },
    ] as const;
    return (
      <div className="flex h-full flex-col" data-testid="editor-compact">
        <header hidden={hide.header} className="flex shrink-0 items-center gap-1.5 border-b px-2 py-1.5">
          <Button variant="ghost" size="icon" onClick={leave} aria-label="Back to projects">
            <ArrowLeft />
          </Button>
          <Input aria-label="Story title" title={story.meta.title} className="h-9 min-w-0 flex-1 text-ellipsis font-semibold" maxLength={LIMITS.name} value={story.meta.title} onChange={(e) => update((s) => ({ ...s, meta: { ...s.meta, title: e.target.value } }), "title")} />
          <span role="status" data-testid="save-state" className="sr-only">
            {saveText(saved, true)}
          </span>
          <span aria-hidden className={cn("size-2 shrink-0 rounded-full", saved === "saved" ? "bg-success" : saved === "conflict" ? "bg-destructive" : "animate-pulse bg-warning")} title={saveText(saved, true)} />
          {/* Under 360 px Undo and Redo move into the menu so the title keeps room. */}
          <Button variant="ghost" size="icon" className="max-[359px]:hidden" aria-label="Undo" disabled={h.past.length === 0} onClick={() => stepHistory("undo")}>
            <Undo2 />
          </Button>
          <Button variant="ghost" size="icon" className="max-[359px]:hidden" aria-label="Redo" disabled={h.future.length === 0} onClick={() => stepHistory("redo")}>
            <Redo2 />
          </Button>
          <input ref={fileInput} type="file" tabIndex={-1} accept=".json,application/json" className="sr-only" aria-label="Import story.json" onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = ""; }} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Story menu">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-60">
              <DropdownMenuItem className="min-[360px]:hidden" disabled={h.past.length === 0} onSelect={() => stepHistory("undo")}>
                <Undo2 /> Undo
              </DropdownMenuItem>
              <DropdownMenuItem className="min-[360px]:hidden" disabled={h.future.length === 0} onSelect={() => stepHistory("redo")}>
                <Redo2 /> Redo
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setJumpOpen(true)}>
                <Search /> Jump to scene…
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={addScene}>
                <Plus /> Add empty scene
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={generateBackdrop}>
                <ImagePlus /> Generate backdrop…
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={improve}>
                <Sparkles /> Improve this scene…
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={openSettings}>
                <Settings2 /> {`AI settings…${ai.status.fake ? " (fake AI on)" : ""}`}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
                <FileUp /> Import story.json…
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => doExport()} disabled={sizeState === "over"}>
                <Download /> Export story.json
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => doExport(true)} disabled={sizeState === "over"}>
                <Download /> Export as playable HTML
              </DropdownMenuItem>
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Project size {fmtBytes(bytes)} of {fmtBytes(LIMITS.projectMax)}</DropdownMenuLabel>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="min-h-0 flex-1">
          <h1 className="sr-only">Grimoire Studio editor: {story.meta.title}</h1>
          <div hidden={pane !== "scenes"} className="h-full">
            <SceneList story={story} selected={current} actions={sceneActions} onSelect={selectAndShow} onAdd={addScene} onSnippet={addSnippet} diagnostics={diagnostics} guidance={guidance} />
          </div>
          <div hidden={pane !== "write"} className="h-full">
            {centre}
          </div>
          <section hidden={pane !== "play"} aria-label="Live preview" className="flex h-full min-h-0 flex-col gap-2 p-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Live preview</h2>
              {previewTools}
            </div>
            {blocking && <p className="text-xs text-warning">Preview shows your last working version. Fix the errors in Check to update it.</p>}
            <div className="min-h-0 flex-1 overflow-hidden rounded-lg border" data-testid="preview-box">
              <PreviewFrame story={previewStory} playKey={playKey} title="Story preview" />
            </div>
          </section>
          <div hidden={pane !== "check"} className="h-full overflow-y-auto p-3">
            <ValidatorPanel diagnostics={diagnostics} stats={stats} onSelect={selectAndShow} guidance={guidance} />
          </div>
        </main>

        <nav hidden={hide.bottomBar} aria-label="Editor panes" className="grid shrink-0 grid-cols-4 border-t bg-card pb-[env(safe-area-inset-bottom)]">
          {panes.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-current={pane === p.id ? "page" : undefined}
              onClick={() => setPane(p.id)}
              className={cn(
                "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&_svg]:size-5",
                pane === p.id && "text-primary hover:text-primary",
              )}
            >
              {pane === p.id && <span aria-hidden className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-primary" />}
              {p.icon}
              <span>
                {p.label}
                {p.id === "check" && errors > 0 && <span className="ml-1 rounded-full bg-destructive px-1.5 text-[10px] text-white" aria-label={`${errors} errors`}>{errors}</span>}
              </span>
            </button>
          ))}
        </nav>
        {dialogs}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 xl:gap-3 xl:px-4">
        <IconTip label="Back to your stories">
          <Button variant="ghost" size="sm" onClick={leave} aria-label="Back to projects">
            <ArrowLeft /> Projects
          </Button>
        </IconTip>
        <Separator orientation="vertical" className="h-6" />
        <Input
          aria-label="Story title"
          title={story.meta.title}
          className="h-9 w-40 text-ellipsis font-semibold xl:w-60"
          maxLength={LIMITS.name}
          value={story.meta.title}
          onChange={(e) => update((s) => ({ ...s, meta: { ...s.meta, title: e.target.value } }), "title")}
        />
        <span role="status" data-testid="save-state" className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
          <span className={cn("size-1.5 rounded-full", saved === "saved" ? "bg-success" : saved === "conflict" ? "bg-destructive" : "animate-pulse bg-warning")} />
          {saved === "saved" ? (
            <span>
              Saved<span className="hidden xl:inline"> in this browser</span>
            </span>
          ) : (
            saveText(saved, false)
          )}
        </span>
        <input ref={fileInput} type="file" tabIndex={-1} accept=".json,application/json" className="sr-only" aria-label="Import story.json" onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = ""; }} />
        <Menubar className="ml-1 h-9 border-transparent bg-transparent shadow-none" aria-label="Editor menu">
          <MenubarMenu>
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarItem onSelect={() => fileInput.current?.click()}>
                <FileUp /> Import story.json…
              </MenubarItem>
              <MenubarItem onSelect={() => doExport()} disabled={sizeState === "over"}>
                <Download /> Export story.json
              </MenubarItem>
              <MenubarItem onSelect={() => doExport(true)} disabled={sizeState === "over"}>
                <Download /> Export as playable HTML (story theme only)
              </MenubarItem>
              <BackupMenuItem />
              <MenubarSeparator />
              <MenubarItem onSelect={leave}>
                <ArrowLeft /> Back to projects
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>Edit</MenubarTrigger>
            <MenubarContent>
              <MenubarItem onSelect={() => stepHistory("undo")} disabled={h.past.length === 0}>
                <Undo2 /> Undo <MenubarShortcut>{MOD} Z</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onSelect={() => stepHistory("redo")} disabled={h.future.length === 0}>
                <Redo2 /> Redo <MenubarShortcut>Shift {MOD} Z</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onSelect={() => setJumpOpen(true)}>
                <Search /> Jump to scene… <MenubarShortcut>{MOD} K</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>Scene</MenubarTrigger>
            <MenubarContent className="min-w-56">
              <MenubarItem onSelect={addScene}>
                <Plus /> Add empty scene
              </MenubarItem>
              <MenubarSub>
                <MenubarSubTrigger>
                  <Plus /> Insert structure
                </MenubarSubTrigger>
                <MenubarSubContent className="w-72">
                  {SNIPPETS.map((x) => (
                    <MenubarItem key={x.id} onSelect={() => addSnippet(x.id)} className="items-start">
                      {SNIPPET_ICONS[x.id]}
                      <span className="grid">
                        <span className="font-medium">{x.label}</span>
                        <span className="text-xs text-muted-foreground">{x.hint}</span>
                      </span>
                    </MenubarItem>
                  ))}
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSeparator />
              <SceneMenubarItems items={sceneActions(current).filter((x) => x.key !== "improve")} />
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>
              AI{ai.status.fake ? <Badge variant="secondary" className="ml-1.5 rounded-md">fake</Badge> : ai.status.gemini || ai.status.fal ? <span className="ml-1.5 size-1.5 rounded-full bg-success" aria-hidden /> : null}
            </MenubarTrigger>
            <MenubarContent className="min-w-56">
              <MenubarItem onSelect={generateBackdrop}>
                <ImagePlus /> Generate backdrop…
              </MenubarItem>
              <MenubarItem onSelect={improve}>
                <Sparkles /> Improve this scene…
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onSelect={openSettings}>
                <Settings2 /> {`AI settings…${ai.status.fake ? " (fake AI on)" : ""}`}
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger ref={viewTrigger}>View</MenubarTrigger>
            <MenubarContent className="min-w-56">
              <MenubarCheckboxItem
                checked={mapWide}
                onCheckedChange={(on) => {
                  if (on) setTab("map");
                  setMapWide(on);
                }}
              >
                Map fills window
              </MenubarCheckboxItem>
              <MenubarItem onSelect={() => openFull(viewTrigger.current)}>
                <Maximize2 /> Full window preview
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onSelect={() => setPlayKey((k) => k + 1)}>
                <RotateCcw /> Restart preview
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
        <div className="ml-auto flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" className="rounded-md px-1 py-1 hover:bg-accent" aria-label={`Project size ${fmtBytes(bytes)}. Show details`}>
                <span data-testid="size-state" data-state={sizeState} className="flex items-center gap-2 xl:w-40">
                  {/* A plain bar (spans only): a <button> may hold phrasing content only. */}
                  <span aria-hidden className="relative hidden h-1.5 w-full overflow-hidden rounded-full bg-muted xl:block">
                    <span className={cn("block h-full bg-primary", sizeState === "warn" && "bg-warning", sizeState === "over" && "bg-destructive")} style={{ width: `${Math.min(100, (bytes / LIMITS.projectMax) * 100)}%` }} />
                  </span>
                  <span className={cn("shrink-0 text-xs tabular-nums", sizeState === "ok" ? "text-muted-foreground" : sizeState === "warn" ? "text-warning" : "text-destructive")}>{fmtBytes(bytes)}</span>
                </span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 text-sm">
              <p className="font-medium">Project size: {fmtBytes(bytes)}</p>
              <Progress aria-label="Project size" value={Math.min(100, (bytes / LIMITS.projectMax) * 100)} className={cn("my-2 h-1.5", sizeState === "warn" && "[&>div]:bg-warning", sizeState === "over" && "[&>div]:bg-destructive")} />
              <p className="text-muted-foreground">
                The Studio warns at {fmtBytes(LIMITS.projectWarn)} and stops export at {fmtBytes(LIMITS.projectMax)}. Images and sounds take most of the space.
              </p>
              {sizeState !== "ok" && <p className={cn("mt-2", sizeState === "warn" ? "text-warning" : "text-destructive")}>{sizeState === "warn" ? "Getting large. Smaller images keep it fast." : "Too large to export. Remove or shrink some assets."}</p>}
            </PopoverContent>
          </Popover>
          <ButtonGroup>
            <IconTip label="Undo" shortcut={`${MOD} Z`}>
              <Button variant="outline" size="icon" aria-label="Undo" disabled={h.past.length === 0} onClick={() => stepHistory("undo")}>
                <Undo2 />
              </Button>
            </IconTip>
            <IconTip label="Redo" shortcut={`Shift ${MOD} Z`}>
              <Button variant="outline" size="icon" aria-label="Redo" disabled={h.future.length === 0} onClick={() => stepHistory("redo")}>
                <Redo2 />
              </Button>
            </IconTip>
          </ButtonGroup>
          <IconTip label="Jump to a scene" shortcut={`${MOD} K`}>
            <Button variant="outline" size="sm" onClick={() => setJumpOpen(true)}>
              <Search /> Jump <Kbd className="hidden xl:inline-flex">{MOD} K</Kbd>
            </Button>
          </IconTip>
          <Button size="sm" onClick={() => doExport()} disabled={sizeState === "over"} aria-label="Export story.json">
            <Download /> Export<span className="hidden xl:inline"> story.json</span>
          </Button>
        </div>
      </header>

      <main className="min-h-0 flex-1">
        <h1 className="sr-only">Grimoire Studio editor: {story.meta.title}</h1>
        {mapWide ? (
          <div className="h-full">{centre}</div>
        ) : (
          <ResizablePanelGroup orientation="horizontal">
            <ResizablePanel id="scenes" defaultSize="20%" minSize={200} maxSize="32%">
              <SceneList story={story} selected={current} actions={sceneActions} onSelect={selectAndShow} onAdd={addScene} onSnippet={addSnippet} diagnostics={diagnostics} guidance={guidance} />
            </ResizablePanel>
            <ResizableHandle withHandle aria-label="Resize the scene list" />
            <ResizablePanel id="editor" defaultSize="46%" minSize={420}>
              {centre}
            </ResizablePanel>
            <ResizableHandle withHandle aria-label="Resize the preview" />
            <ResizablePanel id="preview" defaultSize="34%" minSize={412} maxSize="50%">
              <aside className="flex h-full min-h-0 flex-col gap-3 p-3">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                  <h2 className="whitespace-nowrap text-sm font-semibold">Live preview</h2>
                  {previewTools}
                </div>
                <Card className="shrink-0 overflow-hidden py-0" data-testid="preview-box">
                  <CardContent className="aspect-video min-h-[480px] w-full p-0">
                    <PreviewFrame story={previewStory} playKey={playKey} title="Story preview" />
                  </CardContent>
                </Card>
                {blocking ? <p className="text-xs text-warning">Preview shows your last working version. Fix the errors below to update it.</p> : <p className="text-xs text-muted-foreground">The preview restarts when you edit.</p>}
                <Separator />
                <ValidatorPanel diagnostics={diagnostics} stats={stats} onSelect={selectAndShow} guidance={guidance} compact={width < 1280} />
              </aside>
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </main>

      {dialogs}
    </div>
  );
}
