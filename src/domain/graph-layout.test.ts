import { describe, expect, it } from 'vitest';

import { bounds, createLayout, edgeIndices, positions, seedPosition, settle } from './graph-layout';

const ids = Array.from({ length: 24 }, (_, i) => `node-${i}`);
// Two rings of twelve, joined to their neighbours, nothing joining the rings to each other.
const edges = [
  ...Array.from({ length: 12 }, (_, i) => ({ source: `node-${i}`, target: `node-${(i + 1) % 12}` })),
  ...Array.from({ length: 12 }, (_, i) => ({ source: `node-${12 + i}`, target: `node-${12 + ((i + 1) % 12)}` })),
];

function settled() {
  const state = createLayout(ids);
  settle(state, edgeIndices(state, edges));
  return state;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('the force layout', () => {
  it('starts every node from the same place for the same id', () => {
    expect(seedPosition('walker', 10)).toEqual(seedPosition('walker', 10));
    expect(seedPosition('walker', 10)).not.toEqual(seedPosition('aoi', 10));
  });

  it('settles to the same picture every time', () => {
    expect(positions(settled())).toEqual(positions(settled()));
  });

  it('never produces a position that is not a number', () => {
    const state = settled();
    for (let i = 0; i < ids.length; i += 1) {
      expect(Number.isFinite(state.x[i])).toBe(true);
      expect(Number.isFinite(state.y[i])).toBe(true);
    }
  });

  it('pulls linked nodes together and keeps strangers apart', () => {
    const at = positions(settled());
    const linked = edges.map((e) => dist(at.get(e.source)!, at.get(e.target)!));
    const meanLinked = linked.reduce((a, b) => a + b, 0) / linked.length;
    const pairs: number[] = [];
    for (let i = 0; i < 12; i += 1) for (let j = 12; j < 24; j += 1) pairs.push(dist(at.get(`node-${i}`)!, at.get(`node-${j}`)!));
    const meanAcross = pairs.reduce((a, b) => a + b, 0) / pairs.length;
    expect(meanLinked).toBeLessThan(meanAcross);
  });

  it('keeps nodes from landing on top of one another', () => {
    const at = [...positions(settled()).values()];
    for (let i = 0; i < at.length; i += 1) {
      for (let j = i + 1; j < at.length; j += 1) expect(dist(at[i]!, at[j]!)).toBeGreaterThan(70);
    }
  });

  it('leaves a pinned node exactly where it was put', () => {
    const state = createLayout(ids, new Map([['node-3', { x: 500, y: -500 }]]), new Set(['node-3']));
    settle(state, edgeIndices(state, edges));
    expect(positions(state).get('node-3')).toEqual({ x: 500, y: -500 });
  });

  it('starts from earlier positions where it has them', () => {
    const before = positions(settled());
    const state = createLayout(ids, before);
    expect(positions(state)).toEqual(before);
  });

  it('ignores an edge to a node that is not drawn', () => {
    const state = createLayout(['a', 'b']);
    expect(edgeIndices(state, [{ source: 'a', target: 'b' }, { source: 'a', target: 'gone' }])).toEqual([[0, 1]]);
  });

  it('gives a box round the graph, and a default one for no graph', () => {
    expect(bounds(settled()).width).toBeGreaterThan(0);
    expect(bounds(createLayout([]))).toEqual({ x: -200, y: -150, width: 400, height: 300 });
  });
});
