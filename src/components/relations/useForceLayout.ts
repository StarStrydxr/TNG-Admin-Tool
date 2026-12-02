import { useCallback, useEffect, useRef, useState } from 'react';

import {
  COOLING,
  STOP_ALPHA,
  createLayout,
  edgeIndices,
  positions,
  settle,
  tick,
  type LayoutState,
  type Point,
} from '../../domain/graph-layout';
import type { RelationGraph } from '../../domain/relations';

/**
 * The layout, alive: it settles a frame at a time like Obsidian's, warms up again when a node
 * is dragged, and keeps everyone where they were when the filters change.
 *
 * Under reduced motion it runs to rest at once and draws only the result — the graph still
 * moves when you drag a node, because that motion is yours, but it does not float about on
 * its own.
 */
export function useForceLayout(
  graph: RelationGraph,
  still: boolean,
  /** Each node's gathering point when clustering by faction; null for one centre. */
  anchors: ReadonlyMap<string, Point> | null = null,
) {
  const state = useRef<LayoutState>(createLayout([]));
  const links = useRef<readonly (readonly [number, number])[]>([]);
  const alpha = useRef(0);
  const frame = useRef(0);
  const lastAnchors = useRef<ReadonlyMap<string, Point> | null>(null);
  const [, setVersion] = useState(0);
  /** Bumped when a layout first comes to rest, so the view can fit itself to it once. */
  const [settledCount, setSettledCount] = useState(0);

  const redraw = useCallback(() => setVersion((v) => v + 1), []);

  const run = useCallback(() => {
    if (frame.current) return;
    const step = () => {
      tick(state.current, links.current, alpha.current);
      alpha.current *= COOLING;
      redraw();
      if (alpha.current > STOP_ALPHA) {
        frame.current = requestAnimationFrame(step);
      } else {
        frame.current = 0;
        setSettledCount((n) => n + 1);
      }
    };
    frame.current = requestAnimationFrame(step);
  }, [redraw]);

  useEffect(() => {
    const before = positions(state.current);
    const fresh = before.size === 0;
    state.current = createLayout(graph.nodes.map((node) => node.id), before, undefined, anchors ?? undefined);
    links.current = edgeIndices(state.current, graph.edges);
    // A refilter only nudges; a first layout starts hot, and so does a change of clustering,
    // which has a long way to move everyone.
    alpha.current = fresh ? 1 : anchors !== lastAnchors.current ? 0.8 : 0.4;
    lastAnchors.current = anchors;
    if (still) {
      settle(state.current, links.current, alpha.current);
      alpha.current = 0;
      redraw();
      setSettledCount((n) => n + 1);
    } else {
      run();
    }
  }, [graph, still, anchors, run, redraw]);

  // Zeroed as well as cancelled: StrictMode unmounts and remounts once in development, and a
  // stale frame id left behind would make `run` think a loop was already going.
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [],
  );

  /** Hold a node at a point while it is dragged; the rest of the graph answers. */
  const hold = useCallback(
    (id: string, x: number, y: number) => {
      const i = state.current.index.get(id);
      if (i === undefined) return;
      state.current.pinned[i] = 1;
      state.current.x[i] = x;
      state.current.y[i] = y;
      if (still) {
        // No floating, but the ties still follow the hand: a few quick steps, then rest.
        for (let n = 0; n < 6; n += 1) tick(state.current, links.current, 0.08);
        redraw();
        return;
      }
      alpha.current = Math.max(alpha.current, 0.25);
      run();
    },
    [still, run, redraw],
  );

  /** Let go: the node joins the simulation again, as Obsidian's do. */
  const release = useCallback((id: string) => {
    const i = state.current.index.get(id);
    if (i !== undefined) state.current.pinned[i] = 0;
  }, []);

  return { layout: state.current, hold, release, settledCount };
}
