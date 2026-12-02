/**
 * A force layout for the relations map: nodes push each other apart, edges pull their ends
 * together like springs, and a faint gravity keeps the whole thing from drifting off.
 *
 * Written here rather than taken from d3-force because the app adds no dependency without
 * asking (CLAUDE.md §10), and a few hundred nodes need nothing cleverer than the plain
 * O(n²) repulsion below — a vault with three hundred records is ninety thousand pair checks
 * a tick, well inside a frame.
 *
 * - **Deterministic.** Starting positions come from a hash of each id, never `Math.random`, so
 *   the same vault opens to the same picture and a test can hold the result.
 * - **Positions survive a refilter.** `createLayout` takes the positions from before, so
 *   hiding an edge type does not scatter everything and start again.
 * - **Mutable on purpose.** The state is typed arrays changed in place: the map ticks this
 *   sixty times a second while it settles, and allocating per tick would be the cost.
 *
 * Pure in the sense that matters (§3): no I/O, no clock, no DOM.
 */

export interface LayoutState {
  readonly ids: readonly string[];
  readonly index: ReadonlyMap<string, number>;
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly vx: Float64Array;
  readonly vy: Float64Array;
  /** 1 where a node is held — being dragged, or left where it was dropped. */
  readonly pinned: Uint8Array;
  /**
   * Where each node's gravity pulls: the origin normally, its side's point when the map is
   * clustered by faction (`relation-factions.ts`). Null for plain gravity to the centre.
   */
  readonly ax: Float64Array | null;
  readonly ay: Float64Array | null;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The constants, tuned for nodes about 48 units across. */
export const LAYOUT = {
  repulsion: 16000,
  springLength: 150,
  spring: 0.035,
  gravity: 0.006,
  damping: 0.6,
  maxSpeed: 40,
  /** Centre to centre, the closest two nodes may sit: a node and its label need the room. */
  minGap: 96,
  /** Gravity toward a node's anchor when clustering — firmer, or the sides would not part. */
  anchorGravity: 0.05,
} as const;

/** FNV-1a: a stable number from a string. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Where a node starts: a point in a disc sized to the graph, picked by its id. */
export function seedPosition(id: string, count: number): Point {
  const h = hash(id);
  const angle = ((h & 0xffff) / 0x10000) * Math.PI * 2;
  const radius = Math.sqrt(((h >>> 16) & 0xffff) / 0x10000) * Math.sqrt(Math.max(1, count)) * 45;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

export function createLayout(
  ids: readonly string[],
  previous?: ReadonlyMap<string, Point>,
  pinned?: ReadonlySet<string>,
  anchors?: ReadonlyMap<string, Point>,
): LayoutState {
  const n = ids.length;
  const ax = anchors ? new Float64Array(ids.map((id) => anchors.get(id)?.x ?? 0)) : null;
  const ay = anchors ? new Float64Array(ids.map((id) => anchors.get(id)?.y ?? 0)) : null;
  const state: LayoutState = {
    ax,
    ay,
    ids,
    index: new Map(ids.map((id, i) => [id, i])),
    x: new Float64Array(n),
    y: new Float64Array(n),
    vx: new Float64Array(n),
    vy: new Float64Array(n),
    pinned: new Uint8Array(n),
  };
  ids.forEach((id, i) => {
    const at = previous?.get(id) ?? seedPosition(id, n);
    state.x[i] = at.x;
    state.y[i] = at.y;
    if (pinned?.has(id)) state.pinned[i] = 1;
  });
  return state;
}

/** Edges as index pairs, dropping any whose ends are not in the layout. */
export function edgeIndices(
  state: LayoutState,
  edges: readonly { readonly source: string; readonly target: string }[],
): readonly (readonly [number, number])[] {
  const out: [number, number][] = [];
  for (const edge of edges) {
    const a = state.index.get(edge.source);
    const b = state.index.get(edge.target);
    if (a !== undefined && b !== undefined && a !== b) out.push([a, b]);
  }
  return out;
}

/** One step. `alpha` (0–1) is how hot the layout is; it cools toward 0 as it settles. */
export function tick(state: LayoutState, links: readonly (readonly [number, number])[], alpha: number): void {
  const { x, y, vx, vy, pinned } = state;
  const n = x.length;

  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      let dx = (x[i] as number) - (x[j] as number);
      let dy = (y[i] as number) - (y[j] as number);
      // Two nodes on the same spot would divide by zero; nudge them apart by their indices.
      if (dx === 0 && dy === 0) {
        dx = (i - j) * 0.1;
        dy = (j - i) * 0.07;
      }
      const d2 = Math.max(dx * dx + dy * dy, 25);
      const d = Math.sqrt(d2);
      // Inverse-square repulsion, plus a firm shove inside the minimum gap so two pictures and
      // their names never end up stacked — charge alone lets a crowded middle overlap.
      const overlap = d < LAYOUT.minGap ? (LAYOUT.minGap - d) * 0.25 * Math.max(alpha, 0.2) : 0;
      const force = (LAYOUT.repulsion * alpha) / d2 + overlap;
      const fx = (dx / d) * force;
      const fy = (dy / d) * force;
      vx[i] = (vx[i] as number) + fx;
      vy[i] = (vy[i] as number) + fy;
      vx[j] = (vx[j] as number) - fx;
      vy[j] = (vy[j] as number) - fy;
    }
  }

  for (const [a, b] of links) {
    const dx = (x[b] as number) - (x[a] as number);
    const dy = (y[b] as number) - (y[a] as number);
    const d = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
    const pull = (d - LAYOUT.springLength) * LAYOUT.spring * alpha;
    const fx = (dx / d) * pull;
    const fy = (dy / d) * pull;
    vx[a] = (vx[a] as number) + fx;
    vy[a] = (vy[a] as number) + fy;
    vx[b] = (vx[b] as number) - fx;
    vy[b] = (vy[b] as number) - fy;
  }

  for (let i = 0; i < n; i += 1) {
    if (pinned[i]) {
      vx[i] = 0;
      vy[i] = 0;
      continue;
    }
    const gx = state.ax ? (state.ax[i] as number) : 0;
    const gy = state.ay ? (state.ay[i] as number) : 0;
    const pull = state.ax ? LAYOUT.anchorGravity : LAYOUT.gravity;
    vx[i] = ((vx[i] as number) - ((x[i] as number) - gx) * pull * alpha) * LAYOUT.damping;
    vy[i] = ((vy[i] as number) - ((y[i] as number) - gy) * pull * alpha) * LAYOUT.damping;
    const speed = Math.hypot(vx[i] as number, vy[i] as number);
    if (speed > LAYOUT.maxSpeed) {
      vx[i] = ((vx[i] as number) / speed) * LAYOUT.maxSpeed;
      vy[i] = ((vy[i] as number) / speed) * LAYOUT.maxSpeed;
    }
    x[i] = (x[i] as number) + (vx[i] as number);
    y[i] = (y[i] as number) + (vy[i] as number);
  }
}

/** How much a layout cools per tick. ~300 ticks from 1 to the stopping point. */
export const COOLING = 0.985;
export const STOP_ALPHA = 0.01;

/** Run a layout to rest in one go — for reduced motion, and for tests. */
export function settle(state: LayoutState, links: readonly (readonly [number, number])[], from = 1): void {
  for (let alpha = from; alpha > STOP_ALPHA; alpha *= COOLING) tick(state, links, alpha);
}

export function positions(state: LayoutState): ReadonlyMap<string, Point> {
  return new Map(state.ids.map((id, i) => [id, { x: state.x[i] as number, y: state.y[i] as number }]));
}

/** The box round every node, padded — for fitting the view to the graph. */
export function bounds(state: LayoutState, pad = 60): { x: number; y: number; width: number; height: number } {
  if (state.ids.length === 0) return { x: -200, y: -150, width: 400, height: 300 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < state.ids.length; i += 1) {
    minX = Math.min(minX, state.x[i] as number);
    maxX = Math.max(maxX, state.x[i] as number);
    minY = Math.min(minY, state.y[i] as number);
    maxY = Math.max(maxY, state.y[i] as number);
  }
  return { x: minX - pad, y: minY - pad, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 };
}
