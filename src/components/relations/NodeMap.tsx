import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';

import { bounds, type Point } from '../../domain/graph-layout';
import { neighbours, type GraphNode, type RelationGraph } from '../../domain/relations';
import type { RelationsView } from '../../domain/relations-view';
import { EDGE_STYLES } from './edgeStyles';
import { MapNode } from './MapNode';
import { useForceLayout } from './useForceLayout';
import { ZoomControls } from './ZoomControls';

/**
 * The map: every node its record's picture, every tie a line drawn by type.
 *
 * Obsidian's graph view is the model — drag a node and the rest answer, zoom with the wheel,
 * the buttons or the keys (+, −, 0 for 100%, F to fit), drag the background to pan, point at a
 * node to light up its neighbours and fade the rest. Drawn as SVG in theme tokens (§9); laid out
 * by `domain/graph-layout.ts`; each node drawn by `MapNode` to the Display settings.
 *
 * **Keyboard:** the map and every node are in the tab order. A node is named with its kind and
 * tie count; focusing it lights it as pointing does, Enter selects it. Selecting a node from the
 * panel or the search brings it into view if it is off the edge.
 */

interface NodeMapProps {
  readonly graph: RelationGraph;
  readonly images: ReadonlyMap<string, string>;
  readonly selectedId: string | null;
  readonly onSelect: (id: string | null) => void;
  /** Ids matching the search box; null when there is no search. Everything else fades. */
  readonly matches: ReadonlySet<string> | null;
  readonly still: boolean;
  readonly kindLabel: (node: GraphNode) => string;
  readonly view: RelationsView;
  /** Where each node's side gathers, when clustering by faction; null otherwise. */
  readonly anchors: ReadonlyMap<string, Point> | null;
}

interface View {
  readonly x: number;
  readonly y: number;
  readonly k: number;
}

type Drag =
  | { readonly mode: 'node'; readonly id: string; moved: boolean }
  | { readonly mode: 'pan'; readonly startX: number; readonly startY: number; readonly view: View; moved: boolean };

export const ZOOM_MIN = 0.15;
export const ZOOM_MAX = 4;
const STEP = 1.25;
const clampZoom = (k: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, k));

export function NodeMap({ graph, images, selectedId, onSelect, matches, still, kindLabel, view: display, anchors }: NodeMapProps) {
  const svg = useRef<SVGSVGElement>(null);
  const { layout, hold, release, settledCount } = useForceLayout(graph, still, anchors);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [hovered, setHovered] = useState<string | null>(null);
  const drag = useRef<Drag | null>(null);

  const ties = useMemo(() => neighbours(graph), [graph]);
  const focus = hovered ?? selectedId;
  const near = useMemo(() => {
    if (!focus) return null;
    const set = new Set([focus]);
    for (const edge of ties.get(focus) ?? []) set.add(edge.source).add(edge.target);
    return set;
  }, [focus, ties]);

  const size = () => svg.current?.getBoundingClientRect() ?? { width: 800, height: 600, left: 0, top: 0 };

  const fit = useCallback(() => {
    const { width, height } = size();
    const b = bounds(layout);
    const k = clampZoom(Math.min(width / b.width, height / b.height, 1.1));
    setView({ k, x: width / 2 - (b.x + b.width / 2) * k, y: height / 2 - (b.y + b.height / 2) * k });
  }, [layout]);

  /** Zoom to `k`, keeping the point under (px, py) — the middle, by default — where it is. */
  const zoomTo = useCallback((k: number, px?: number, py?: number) => {
    const { width, height } = size();
    const cx = px ?? width / 2;
    const cy = py ?? height / 2;
    setView((v) => {
      const next = clampZoom(k);
      return { k: next, x: cx - ((cx - v.x) * next) / v.k, y: cy - ((cy - v.y) * next) / v.k };
    });
  }, []);

  // Fit once each time a fresh layout comes to rest.
  useEffect(() => fit(), [settledCount, fit]);

  // Bring a node chosen from the panel or the search into view, if it is off the edge.
  useEffect(() => {
    if (!selectedId) return;
    const i = layout.index.get(selectedId);
    if (i === undefined) return;
    const { width, height } = size();
    const sx = (layout.x[i] as number) * view.k + view.x;
    const sy = (layout.y[i] as number) * view.k + view.y;
    // Wider at the foot, where the hint line sits.
    const margin = 70;
    if (sx < margin || sy < margin || sx > width - margin || sy > height - margin - 30) {
      setView((v) => ({ ...v, x: width / 2 - (layout.x[i] as number) * v.k, y: height / 2 - (layout.y[i] as number) * v.k }));
    }
    // Only when the selection changes — not every time the view moves.
  }, [selectedId]);

  // Wheel zoom about the cursor. Registered by hand because React's wheel listener is passive,
  // and a passive listener cannot stop the page scrolling underneath.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      setView((v) => {
        const k = clampZoom(v.k * Math.exp(-event.deltaY * 0.0015));
        return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    if (key === '+' || key === '=') zoomTo(view.k * STEP);
    else if (key === '-' || key === '_') zoomTo(view.k / STEP);
    else if (key === '0') zoomTo(1);
    else if (key === 'f' || key === 'F') fit();
    else return;
    event.preventDefault();
  };

  const toGraph = (event: ReactPointerEvent) => {
    const rect = size();
    return { x: (event.clientX - rect.left - view.x) / view.k, y: (event.clientY - rect.top - view.y) / view.k };
  };

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if ((event.target as Element).closest('[data-map-ui]')) return;
    svg.current?.setPointerCapture(event.pointerId);
    const id = (event.target as Element).closest('[data-node]')?.getAttribute('data-node');
    drag.current = id
      ? { mode: 'node', id, moved: false }
      : { mode: 'pan', startX: event.clientX, startY: event.clientY, view, moved: false };
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const current = drag.current;
    if (!current) return;
    if (current.mode === 'node') {
      const at = toGraph(event);
      current.moved = true;
      hold(current.id, at.x, at.y);
      return;
    }
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;
    if (Math.abs(dx) + Math.abs(dy) > 3) current.moved = true;
    setView({ ...current.view, x: current.view.x + dx, y: current.view.y + dy });
  };

  const onPointerUp = () => {
    const current = drag.current;
    drag.current = null;
    if (!current) return;
    if (current.mode === 'node') {
      release(current.id);
      if (!current.moved) onSelect(current.id);
    } else if (!current.moved) {
      onSelect(null);
    }
  };

  const at = (id: string) => {
    const i = layout.index.get(id);
    return i === undefined ? null : { x: layout.x[i] as number, y: layout.y[i] as number };
  };
  const hover = useCallback((id: string | null) => setHovered(id), []);

  return (
    <div className="relative h-full w-full">
      <svg
        ref={svg}
        className="h-full w-full touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-cursed-400"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        role="group"
        aria-label={`Relations map: ${graph.nodes.length} records, ${graph.edges.length} ties. Plus and minus zoom, 0 resets, F fits.`}
      >
        <defs>
          <clipPath id="rel-circle" clipPathUnits="objectBoundingBox">
            <circle cx="0.5" cy="0.5" r="0.5" />
          </clipPath>
          <clipPath id="rel-tile" clipPathUnits="objectBoundingBox">
            <rect width="1" height="1" rx="0.18" />
          </clipPath>
        </defs>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {graph.edges.map((edge) => {
            const a = at(edge.source);
            const b = at(edge.target);
            if (!a || !b) return null;
            const style = EDGE_STYLES[edge.type];
            const lit = !near || ((edge.source === focus || edge.target === focus) && near.has(edge.source) && near.has(edge.target));
            const mx = a.x + (b.x - a.x) * 0.55;
            const my = a.y + (b.y - a.y) * 0.55;
            const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
            return (
              <g key={edge.id} opacity={lit ? 1 : 0.12}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={style.stroke} strokeWidth={style.width} strokeDasharray={style.dash || undefined} strokeLinecap="round" />
                {/* One way only: a chevron pointing from whoever wrote it to whom it is about. */}
                {edge.mutual ? null : (
                  <path d="M-5 -4.5 L3 0 L-5 4.5" transform={`translate(${mx} ${my}) rotate(${angle})`} className={`${style.stroke} fill-none`} strokeWidth={2} />
                )}
                {near && lit && edge.label ? (
                  <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 6} textAnchor="middle" className="fill-ash-300 stroke-void-950 text-[10px]" style={{ paintOrder: 'stroke' }} strokeWidth={3}>
                    {edge.label}
                  </text>
                ) : null}
              </g>
            );
          })}

          {graph.nodes.map((node) => {
            const p = at(node.id);
            if (!p) return null;
            const tieCount = ties.get(node.id)?.length ?? 0;
            return (
              <MapNode
                key={node.id}
                node={node}
                x={p.x}
                y={p.y}
                image={images.get(node.id)}
                view={display}
                selected={node.id === selectedId}
                faded={Boolean(near && !near.has(node.id)) || (matches !== null && !matches.has(node.id))}
                lit={Boolean(near?.has(node.id))}
                tiny={view.k < 0.55}
                ariaLabel={`${node.name}, ${kindLabel(node)}, ${tieCount} ${tieCount === 1 ? 'tie' : 'ties'}`}
                onHover={hover}
                onSelect={onSelect}
              />
            );
          })}
        </g>
        {graph.nodes.length === 0 ? (
          <text x="50%" y="50%" textAnchor="middle" className="fill-ash-500 text-sm">
            Nothing to map with these filters.
          </text>
        ) : null}
      </svg>
      <ZoomControls
        zoom={view.k}
        min={ZOOM_MIN}
        max={ZOOM_MAX}
        onZoomIn={() => zoomTo(view.k * STEP)}
        onZoomOut={() => zoomTo(view.k / STEP)}
        onReset={() => zoomTo(1)}
        onFit={fit}
      />
    </div>
  );
}
