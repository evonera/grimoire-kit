/**
 * Story map layout. Pure: Story in, positions out.
 * Layers run left to right by longest path from the start scene (loops are
 * detected and drawn as back edges), and scenes inside a layer are ordered by
 * the average position of their parents to keep lines from crossing.
 */
import type { Id, Story } from "@grimoire/engine";

export const NODE_W = 150;
export const NODE_H = 58;
export const COL_GAP = 136; // wide enough for a choice label (at most 120 px) to sit between two columns
export const ROW_GAP = 22;
const MARGIN = 40;

export type NodeKind = "scene" | "choice" | "good" | "bad" | "neutral" | "secret";

export interface GNode {
  id: Id;
  x: number;
  y: number;
  layer: number;
  kind: NodeKind;
  /** Not reachable from the start scene. */
  orphan: boolean;
}

export interface GEdge {
  from: Id;
  to: Id;
  label: string;
  /** Goes to an earlier or the same layer: a loop. */
  back: boolean;
  /** The choice has an `if`. */
  conditional: boolean;
}

export interface Graph {
  nodes: GNode[];
  edges: GEdge[];
  width: number;
  height: number;
}

export function layoutGraph(story: Story): Graph {
  const ids = Object.keys(story.nodes);
  const raw: Array<Omit<GEdge, "back">> = [];
  for (const [from, n] of Object.entries(story.nodes)) {
    if (n.next !== undefined && n.next in story.nodes) raw.push({ from, to: n.next, label: "", conditional: false });
    for (const c of n.choices ?? []) if (c.go in story.nodes) raw.push({ from, to: c.go, label: c.text, conditional: c.if !== undefined });
  }
  const out = new Map<Id, Id[]>();
  for (const id of ids) out.set(id, []);
  for (const e of raw) out.get(e.from)?.push(e.to);

  // DFS from start: finds loops (edges to a scene still on the stack) and a visiting order.
  const state = new Map<Id, 0 | 1 | 2>();
  const loops = new Set<string>();
  const post: Id[] = [];
  const dfs = (u: Id): void => {
    state.set(u, 1);
    for (const v of out.get(u) ?? []) {
      const s = state.get(v);
      if (s === 1) loops.add(`${u}>${v}`);
      else if (s === undefined) dfs(v);
    }
    state.set(u, 2);
    post.push(u);
  };
  const start = story.meta.start in story.nodes ? story.meta.start : ids[0];
  if (start !== undefined) dfs(start);
  const reachable = new Set(post);

  // Longest-path layering over forward edges, in topological order (reverse post-order).
  const layer = new Map<Id, number>();
  for (const id of [...post].reverse()) {
    const l = layer.get(id) ?? 0;
    layer.set(id, l);
    for (const v of out.get(id) ?? []) {
      if (loops.has(`${id}>${v}`)) continue;
      layer.set(v, Math.max(layer.get(v) ?? 0, l + 1));
    }
  }
  const maxReach = Math.max(0, ...layer.values());
  const orphans = ids.filter((id) => !reachable.has(id));
  for (const id of orphans) layer.set(id, maxReach + 1);

  const columns: Id[][] = [];
  for (const id of [...[...post].reverse(), ...orphans]) {
    const l = layer.get(id) as number;
    (columns[l] ??= []).push(id);
  }
  for (let i = 0; i < columns.length; i++) columns[i] ??= [];

  // Barycenter ordering sweeps.
  const parents = new Map<Id, Id[]>();
  const kids = new Map<Id, Id[]>();
  for (const id of ids) {
    parents.set(id, []);
    kids.set(id, []);
  }
  for (const e of raw) {
    if (loops.has(`${e.from}>${e.to}`) || (layer.get(e.from) as number) >= (layer.get(e.to) as number)) continue;
    parents.get(e.to)?.push(e.from);
    kids.get(e.from)?.push(e.to);
  }
  const index = new Map<Id, number>();
  const reindex = (): void => columns.forEach((col) => col.forEach((id, i) => index.set(id, i)));
  reindex();
  const sweep = (col: Id[], nbrs: Map<Id, Id[]>): void => {
    const score = new Map<Id, number>();
    col.forEach((id, i) => {
      const ns = nbrs.get(id) ?? [];
      score.set(id, ns.length ? ns.reduce((a, n) => a + (index.get(n) ?? 0), 0) / ns.length : i);
    });
    col.sort((a, b) => (score.get(a) as number) - (score.get(b) as number));
    col.forEach((id, i) => index.set(id, i));
  };
  for (let pass = 0; pass < 4; pass++) {
    for (let l = 1; l < columns.length; l++) sweep(columns[l] as Id[], parents);
    for (let l = columns.length - 2; l >= 0; l--) sweep(columns[l] as Id[], kids);
  }

  const tallest = Math.max(1, ...columns.map((c) => c.length));
  const colHeight = (n: number): number => n * NODE_H + (n - 1) * ROW_GAP;
  const totalH = colHeight(tallest);
  const nodes: GNode[] = [];
  columns.forEach((col, l) => {
    const top = MARGIN + (totalH - colHeight(col.length)) / 2;
    col.forEach((id, i) => {
      const n = story.nodes[id];
      const kind: NodeKind = n?.ending ? (n.ending.kind ?? "neutral") : n?.choices ? "choice" : "scene";
      nodes.push({ id, x: MARGIN + l * (NODE_W + COL_GAP), y: top + i * (NODE_H + ROW_GAP), layer: l, kind, orphan: !reachable.has(id) });
    });
  });

  const edges: GEdge[] = raw.map((e) => ({ ...e, back: loops.has(`${e.from}>${e.to}`) || (layer.get(e.from) as number) >= (layer.get(e.to) as number) }));
  return {
    nodes,
    edges,
    width: MARGIN * 2 + columns.length * NODE_W + Math.max(0, columns.length - 1) * COL_GAP,
    height: MARGIN * 2 + totalH + 70,
  };
}

/** SVG path for one edge. Forward edges are S-curves; loops arc under the graph. */
export function edgePath(a: GNode, b: GNode, back: boolean): string {
  if (!back) {
    const x1 = a.x + NODE_W;
    const y1 = a.y + NODE_H / 2;
    const x2 = b.x;
    const y2 = b.y + NODE_H / 2;
    const dx = Math.max(40, (x2 - x1) / 2);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }
  const x1 = a.x + NODE_W / 2;
  const y1 = a.y + NODE_H;
  const x2 = b.x + NODE_W / 2;
  const y2 = b.y + NODE_H;
  const drop = 46 + Math.abs(a.layer - b.layer) * 6;
  return `M ${x1} ${y1} C ${x1} ${y1 + drop}, ${x2} ${y2 + drop}, ${x2} ${y2}`;
}
