/**
 * StoryMap: read-only SVG story map.
 * BFS layers (column = BFS depth from meta.start).
 * Back-edges (loops) drawn as curved arrows.
 * Convergence nodes (multiple parents) have a diamond marker.
 * Terminal (ending) nodes have a double border.
 * Clicking a node calls onWarp(nodeId).
 * Target: under 200 lines of logic.
 */
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import type { Story } from "@grimoire/engine";
import { LABEL_UNITS, fitMap } from "./mapFit.ts";

const NODE_W = 112;
const NODE_H = 40;
const COL_GAP = 170;
const ROW_GAP = 54;
const MARGIN = 24;

interface NodePos { x: number; y: number; col: number; row: number }

function bfsLayout(story: Story): Map<string, NodePos> {
  const nodes = story.nodes;
  const start = story.meta.start;
  const depth = new Map<string, number>();
  const queue = [start];
  depth.set(start, 0);
  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = nodes[id];
    if (!node) continue;
    const d = depth.get(id)!;
    const nexts: string[] = [];
    if (node.next) nexts.push(node.next);
    if (node.choices) nexts.push(...node.choices.map((c) => c.go));
    for (const nxt of nexts) {
      if (!depth.has(nxt)) { depth.set(nxt, d + 1); queue.push(nxt); }
    }
  }

  // Group by column
  const cols = new Map<number, string[]>();
  for (const [id, d] of depth.entries()) {
    const bucket = cols.get(d) ?? [];
    bucket.push(id);
    cols.set(d, bucket);
  }

  const pos = new Map<string, NodePos>();
  for (const [col, ids] of cols.entries()) {
    ids.forEach((id, row) => {
      const x = MARGIN + col * COL_GAP;
      const y = MARGIN + row * ROW_GAP;
      pos.set(id, { x, y, col, row });
    });
  }
  return pos;
}

function parentCounts(story: Story): Map<string, number> {
  const counts = new Map<string, number>();
  for (const node of Object.values(story.nodes)) {
    const nexts: string[] = [];
    if (node.next) nexts.push(node.next);
    if (node.choices) nexts.push(...node.choices.map((c) => c.go));
    for (const nxt of nexts) counts.set(nxt, (counts.get(nxt) ?? 0) + 1);
  }
  return counts;
}

interface StoryMapProps {
  story: Story;
  currentNodeId?: string;
  onWarp: (nodeId: string) => void;
}

export function StoryMap({ story, currentNodeId, onWarp }: StoryMapProps) {
  const box = useRef<HTMLDivElement | null>(null);
  const [panelW, setPanelW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setPanelW(el.clientWidth - 16);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pos = bfsLayout(story);
  const parents = parentCounts(story);

  const maxX = Math.max(...[...pos.values()].map((p) => p.x)) + NODE_W + MARGIN;
  const maxY = Math.max(...[...pos.values()].map((p) => p.y)) + NODE_H + MARGIN;

  const edges: ReactElement[] = [];
  for (const [fromId, node] of Object.entries(story.nodes)) {
    const fromPos = pos.get(fromId);
    if (!fromPos) continue;
    const nexts: string[] = [];
    if (node.next) nexts.push(node.next);
    if (node.choices) nexts.push(...node.choices.map((c) => c.go));
    for (const toId of nexts) {
      const toPos = pos.get(toId);
      if (!toPos) continue;
      const x1 = fromPos.x + NODE_W;
      const y1 = fromPos.y + NODE_H / 2;
      const x2 = toPos.x;
      const y2 = toPos.y + NODE_H / 2;
      const isBack = fromPos.col >= toPos.col;
      const key = `${fromId}->${toId}`;
      if (isBack) {
        // Curved back-edge: arc above the row
        const mx = (x1 + x2) / 2;
        const cy = Math.min(y1, y2) - 40;
        edges.push(
          <path key={key} d={`M ${x1} ${y1} Q ${mx} ${cy} ${x2} ${y2}`}
            fill="none" stroke="var(--gk-accent)" strokeWidth={1.5}
            strokeDasharray="5 3" markerEnd="url(#arrowhead)" opacity={0.6} />,
        );
      } else {
        edges.push(
          <line key={key} x1={x1} y1={y1} x2={x2} y2={y2}
            stroke="var(--gk-text)" strokeWidth={1.2} markerEnd="url(#arrowhead)" opacity={0.5} />,
        );
      }
    }
  }

  const nodeEls: ReactElement[] = [];
  for (const [id, p] of pos.entries()) {
    const node = story.nodes[id];
    if (!node) continue;
    const isEnding = !!node.ending;
    const isConverge = (parents.get(id) ?? 0) > 1;
    const isCurrent = id === currentNodeId;
    const label = id.length > 10 ? id.slice(0, 9) + "…" : id;
    nodeEls.push(
      <g key={id} role="button" aria-label={`Warp to ${id}`}
        onClick={() => onWarp(id)} style={{ cursor: "pointer" }}>
        {isConverge && (
          <polygon
            points={`${p.x + NODE_W / 2},${p.y - 5} ${p.x + NODE_W + 5},${p.y + NODE_H / 2} ${p.x + NODE_W / 2},${p.y + NODE_H + 5} ${p.x - 5},${p.y + NODE_H / 2}`}
            fill="none" stroke="var(--gk-accent)" strokeWidth={1} opacity={0.5} />
        )}
        <rect x={p.x} y={p.y} width={NODE_W} height={NODE_H} rx={4}
          fill={isCurrent ? "var(--gk-accent)" : "var(--gk-panel)"}
          stroke={isEnding ? "var(--gk-accent)" : "var(--gk-text)"}
          strokeWidth={isEnding ? 2.5 : 1}
          opacity={isEnding ? 1 : 0.9} />
        {isEnding && (
          <rect x={p.x + 3} y={p.y + 3} width={NODE_W - 6} height={NODE_H - 6} rx={2}
            fill="none" stroke="var(--gk-accent)" strokeWidth={1} opacity={0.6} />
        )}
        <text x={p.x + NODE_W / 2} y={p.y + NODE_H / 2 + 5}
          textAnchor="middle"
          fontSize={LABEL_UNITS}
          fill={isCurrent ? "var(--gk-bg)" : "var(--gk-text)"}
          style={{ userSelect: "none" }}>
          {label}
        </text>
      </g>,
    );
  }

  const fit = fitMap(panelW, maxX);
  return (
    <div className="gk-panel gk-map" ref={box}>
      {fit.scrolls && <div className="gk-map__hint">Scroll sideways to see more →</div>}
      <svg width={fit.width} height={maxY * fit.scale} viewBox={`0 0 ${maxX} ${maxY}`}
        preserveAspectRatio="xMinYMin meet" role="img" aria-label="Story map">
        <defs>
          <marker id="arrowhead" markerWidth={8} markerHeight={6}
            refX={8} refY={3} orient="auto">
            <polygon points="0 0, 8 3, 0 6"
              fill="var(--gk-text)" opacity={0.6} />
          </marker>
        </defs>
        {edges}
        {nodeEls}
      </svg>
    </div>
  );
}
