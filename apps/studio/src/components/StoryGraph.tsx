import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minus, Plus } from "lucide-react";
import type { Diagnostic, Id, Story } from "@grimoire/engine";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { ButtonGroup } from "./ui/button-group";
import { NODE_H, NODE_W, edgePath, layoutGraph } from "../lib/graph";
import type { GNode, NodeKind } from "../lib/graph";
import { SceneContextMenu } from "./SceneActions";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "./ui/hover-card";
import type { SceneActionsFor } from "./SceneActions";

/** Node kinds map to theme tokens. Colour is never the only cue: KIND_LABEL names each one. */
const COLORS: Record<NodeKind, string> = {
  scene: "var(--chart-4)",
  choice: "var(--primary)",
  good: "var(--success)",
  bad: "var(--destructive)",
  neutral: "var(--muted-foreground)",
  secret: "var(--chart-5)",
};

const KIND_LABEL: Record<NodeKind, string> = {
  scene: "Scene",
  choice: "Choice",
  good: "Good ending",
  bad: "Bad ending",
  neutral: "Neutral ending",
  secret: "Secret ending",
};

const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

interface View {
  k: number;
  x: number;
  y: number;
}

/** The story as a map: scenes left to right, choices as labelled lines, loops as arcs underneath. */
export function StoryGraph({ story, selected, actions, diagnostics, onSelect, onOpen }: { story: Story; selected: Id; actions: SceneActionsFor; diagnostics: Diagnostic[]; onSelect: (id: Id) => void; onOpen: (id: Id) => void }) {
  const graph = useMemo(() => layoutGraph(story), [story]);
  const byId = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);
  const status = useMemo(() => {
    const m = new Map<Id, "error" | "warning">();
    for (const d of diagnostics) {
      if (!d.nodeId) continue;
      if (d.severity === "error") m.set(d.nodeId, "error");
      else if (!m.has(d.nodeId)) m.set(d.nodeId, "warning");
    }
    return m;
  }, [diagnostics]);

  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const fitted = useRef(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const fit = (w = size.w, h = size.h) => {
    if (!w || !h) return;
    const k = Math.min(1.1, Math.max(0.15, Math.min(w / graph.width, h / graph.height)));
    setView({ k, x: (w - graph.width * k) / 2, y: Math.max(8, (h - graph.height * k) / 2) });
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!fitted.current && size.w > 0) {
      fitted.current = true;
      // Big maps open at a readable size on the selected scene; the Fit button shows everything.
      const whole = Math.min(size.w / graph.width, size.h / graph.height);
      const n = byId.get(selected);
      // Open showing the whole story when it fits at full size (card text 12 px and up).
      // A bigger map opens at 100% on the selected scene instead, and Fit shows everything.
      const k = 1;
      if (whole < k && n) setView({ k, x: Math.min(24, size.w / 2 - (n.x + NODE_W / 2) * k), y: size.h / 2 - (n.y + NODE_H / 2) * k });
      else fit(size.w, size.h);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  // Wheel zooms toward the pointer. Needs a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      setView((v) => {
        const k = Math.min(2.5, Math.max(0.15, v.k * Math.exp(-e.deltaY * 0.0015)));
        return { k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const zoom = (f: number) => setView((v) => {
    const k = Math.min(2.5, Math.max(0.15, v.k * f));
    const cx = size.w / 2;
    const cy = size.h / 2;
    return { k, x: cx - ((cx - v.x) / v.k) * k, y: cy - ((cy - v.y) / v.k) * k };
  });

  // Keep the selected scene in view when it is picked elsewhere.
  useEffect(() => {
    const n = byId.get(selected);
    if (!n || !size.w) return;
    setView((v) => {
      const sx = n.x * v.k + v.x;
      const sy = n.y * v.k + v.y;
      const inside = sx > 0 && sy > 0 && sx + NODE_W * v.k < size.w && sy + NODE_H * v.k < size.h;
      return inside ? v : { ...v, x: size.w / 2 - (n.x + NODE_W / 2) * v.k, y: size.h / 2 - (n.y + NODE_H / 2) * v.k };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const kinds = useMemo(() => [...new Set(graph.nodes.map((n) => n.kind))], [graph]);
  const hasLoops = graph.edges.some((e) => e.back);
  const hasOrphans = graph.nodes.some((n) => n.orphan);

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {kinds.map((k) => (
          <Badge key={k} variant="outline" className="gap-1.5">
            <span className="size-2 rounded-sm" style={{ background: COLORS[k] }} />
            {KIND_LABEL[k]}
          </Badge>
        ))}
        {hasLoops && <Badge variant="outline">Dashed arc: loops back</Badge>}
        {hasOrphans && <Badge variant="outline" className="border-destructive/50 text-destructive">Dotted: not reachable</Badge>}
        <ButtonGroup className="ml-auto">
          <Button variant="outline" size="icon-sm" aria-label="Zoom out" onClick={() => zoom(1 / 1.25)}>
            <Minus />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Zoom in" onClick={() => zoom(1.25)}>
            <Plus />
          </Button>
          <Button variant="outline" size="sm" aria-label="Fit map to view" onClick={() => fit()}>
            <Maximize2 /> Fit
          </Button>
        </ButtonGroup>
      </div>
      <div
        ref={box}
        data-testid="story-graph"
        className="relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden rounded-lg border bg-[radial-gradient(circle_at_1px_1px,var(--border)_1px,transparent_0)] [background-size:22px_22px] active:cursor-grabbing"
        onPointerDown={(e) => {
          if ((e.target as Element).closest("[data-node]")) return;
          drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }));
        }}
        onPointerUp={() => (drag.current = null)}
      >
        <svg width={size.w} height={size.h} role="group" aria-label="Story map">
          <defs>
            <marker id="g-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" style={{ fill: "var(--muted-foreground)" }} />
            </marker>
            <marker id="g-arrow-hot" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" style={{ fill: "var(--primary)" }} />
            </marker>
          </defs>
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {graph.edges.map((e, i) => {
              const a = byId.get(e.from);
              const b = byId.get(e.to);
              if (!a || !b) return null;
              const hot = e.from === selected || e.to === selected;
              return (
                <g key={i} opacity={hot ? 1 : e.back ? 0.28 : 0.75}>
                  <path d={edgePath(a, b, e.back)} fill="none" style={{ stroke: hot ? "var(--primary)" : "var(--muted-foreground)" }} strokeWidth={hot ? 2 : 1.4} strokeDasharray={e.back || e.conditional ? "6 4" : undefined} markerEnd={hot ? "url(#g-arrow-hot)" : "url(#g-arrow)"} />
                </g>
              );
            })}
            {graph.nodes.map((n) => (
              <SceneContextMenu key={n.id} id={n.id} actions={actions}>
              <PeekNode n={n} story={story} selected={n.id === selected} isStart={story.meta.start === n.id} status={status.get(n.id)} onSelect={onSelect} onOpen={onOpen} />
              </SceneContextMenu>
            ))}
            {/* Choice labels go last so a scene card never hides one (SVG paints in DOM order). */}
            <g pointerEvents="none" data-testid="edge-labels">
              {graph.edges.map((e, i) => {
                const a = byId.get(e.from);
                const b = byId.get(e.to);
                if (!a || !b || !e.label) return null;
                const hot = e.from === selected || e.to === selected;
                if (!hot && view.k <= 1.15) return null;
                const mid = labelPos(a, b, e.back);
                const text = clip(e.label, 16);
                return (
                  <g key={i} transform={`translate(${mid.x} ${mid.y})`} opacity={hot ? 1 : e.back ? 0.6 : 0.9}>
                    <rect x={-Math.min(60, text.length * 3.4 + 6)} y={-9} width={Math.min(120, text.length * 6.8 + 12)} height={18} rx={4} style={{ fill: "var(--background)", stroke: hot ? "var(--primary)" : "var(--border)" }} />
                    <text textAnchor="middle" y={4} fontSize={11} style={{ fill: hot ? "var(--primary)" : "var(--muted-foreground)" }}>
                      {e.conditional ? "? " : ""}
                      {text}
                    </text>
                  </g>
                );
              })}
            </g>
          </g>
        </svg>
        <p className="pointer-events-none absolute bottom-2 left-3 right-3 text-xs text-muted-foreground">
          <span className="pointer-coarse:hidden">Drag to move · scroll to zoom · click a scene to see its choices · double-click to edit</span>
          <span className="hidden pointer-coarse:inline">Drag to move · − and + zoom · tap a scene to see its choices · double-tap to edit</span>
        </p>
      </div>
    </div>
  );
}

function labelPos(a: GNode, b: GNode, back: boolean): { x: number; y: number } {
  if (back) return { x: (a.x + b.x) / 2 + NODE_W / 2, y: Math.max(a.y, b.y) + NODE_H + 38 };
  return { x: (a.x + NODE_W + b.x) / 2, y: (a.y + b.y) / 2 + NODE_H / 2 };
}

type NodeProps = Parameters<typeof Node>[0];

/**
 * A map node with a preview card: opens on hover and on keyboard focus, and never takes the click.
 * The right-click trigger (asChild) passes its ref and handlers here as plain props; that works because
 * React 19 treats `ref` as a prop. On React 18 this needs forwardRef, or right-click silently stops working.
 */
function PeekNode(props: NodeProps) {
  const [open, setOpen] = useState(false);
  const node = props.story.nodes[props.n.id];
  const first = node?.lines[0]?.text ?? "";
  const choices = node?.choices?.length ?? 0;
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={300} closeDelay={100}>
      <HoverCardTrigger asChild>
        <Node
          {...props}
          onFocus={(e) => {
            props.onFocus?.(e);
            setOpen(true);
          }}
          onBlur={(e) => {
            props.onBlur?.(e);
            setOpen(false);
          }}
        />
      </HoverCardTrigger>
      <HoverCardContent side="top" className="pointer-events-none w-64 text-sm">
        <p className="font-mono text-xs text-muted-foreground">{props.n.id}</p>
        <p className="mt-1 line-clamp-3">{first ? clip(first, 60) : "No lines yet."}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          {node?.ending ? `Ending: ${node.ending.title}` : choices ? `${choices} choice${choices === 1 ? "" : "s"}` : node?.next ? `Goes on to ${node.next}` : "No way out yet"}
        </p>
      </HoverCardContent>
    </HoverCard>
  );
}

/** Starts with the text drawn on the node (id, then preview), so voice control can say what it sees. */
export const nodeLabel = (id: string, preview: string, isStart: boolean, status?: "error" | "warning"): string =>
  `${clip(id, 17)} ${clip(preview, 20)}`.trim() + (isStart ? ", start scene" : ", scene") + (status ? `, has ${status}s` : "");

/** Extra props (from the menu and card triggers) go onto the <g>. */
function Node({ n, story, selected, isStart, status, onSelect, onOpen, ...rest }: { n: GNode; story: Story; selected: boolean; isStart: boolean; status?: "error" | "warning"; onSelect: (id: Id) => void; onOpen: (id: Id) => void } & Omit<React.SVGProps<SVGGElement>, "onSelect">) {
  const node = story.nodes[n.id];
  const first = node?.lines[0]?.text ?? "";
  const color = COLORS[n.kind];
  const ring = status === "error" ? "var(--destructive)" : selected ? "var(--primary)" : "var(--input)";
  return (
    <g
      {...rest}
      data-node={n.id}
      transform={`translate(${n.x} ${n.y})`}
      role="button"
      tabIndex={0}
      aria-label={nodeLabel(n.id, node?.ending ? `Ending: ${node.ending.title}` : first, isStart, status)}
      aria-pressed={selected}
      style={{ cursor: "pointer", outline: "none" }}
      onClick={() => onSelect(n.id)}
      onDoubleClick={() => onOpen(n.id)}
      onKeyDown={(e) => {
        rest.onKeyDown?.(e);
        if (e.key === "Enter") onOpen(n.id);
        if (e.key === " ") {
          e.preventDefault();
          onSelect(n.id);
        }
      }}
    >
      <rect width={NODE_W} height={NODE_H} rx={6} style={{ fill: "var(--card)", stroke: ring }} strokeWidth={selected || status === "error" ? 2.5 : 1.2} strokeDasharray={n.orphan ? "3 4" : undefined} />
      <rect width={5} height={NODE_H} rx={2.5} style={{ fill: color }} />
      {/* One <text>, with a real space between the two lines: assistive tech and axe read "id preview", matching the aria-label. */}
      <text>
        <tspan x={16} y={22} fontSize={12.5} fontWeight={600} style={{ fill: "var(--foreground)" }}>
          {clip(n.id, 17)}
        </tspan>{" "}
        <tspan x={16} y={42} fontSize={12} style={{ fill: "var(--muted-foreground)" }}>
          {clip(node?.ending ? `Ending: ${node.ending.title}` : first, 20)}
        </tspan>
      </text>
      {isStart && (
        <g transform={`translate(${NODE_W - 22} 8)`}>
          <circle cx={7} cy={7} r={8} style={{ fill: "var(--primary)" }} />
          <path d="M5 3.5 L10.5 7 L5 10.5 z" style={{ fill: "var(--primary-foreground)" }} />
        </g>
      )}
      {status && !isStart && <circle cx={NODE_W - 14} cy={14} r={5} style={{ fill: status === "error" ? "var(--destructive)" : "var(--warning)" }} />}
    </g>
  );
}
