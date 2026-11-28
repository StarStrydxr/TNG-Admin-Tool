import { describe, expect, it } from 'vitest';

import { DELTA_RANKS, SIGIL_SIZE, ringArcs, sigilFor, sigilSvg, strokeLength, tracing } from './sigils';

describe('the Deltaforce sigils', () => {
  it('climb in rank by adding to the same base', () => {
    const count = (rank: (typeof DELTA_RANKS)[number]) => sigilFor(rank).strokes.length;
    expect(count('assailant')).toBe(3);
    expect(count('conjurer')).toBeGreaterThan(count('assailant'));
    expect(count('vessel')).toBeGreaterThan(count('conjurer'));
    const base = JSON.stringify(sigilFor('assailant').strokes);
    for (const rank of DELTA_RANKS) {
      for (const stroke of sigilFor('assailant').strokes) expect(JSON.stringify(sigilFor(rank).strokes)).toContain(JSON.stringify(stroke));
    }
    expect(base.length).toBeGreaterThan(0);
  });

  it('stays inside the originals’ canvas', () => {
    for (const rank of DELTA_RANKS) {
      for (const stroke of sigilFor(rank).strokes) {
        if (stroke.kind === 'triangle') {
          for (const [x, y] of stroke.points) {
            expect(x).toBeGreaterThan(0);
            expect(x).toBeLessThan(SIGIL_SIZE);
            expect(y).toBeGreaterThan(0);
            expect(y).toBeLessThan(SIGIL_SIZE);
          }
        } else {
          expect(stroke.r).toBeLessThan(SIGIL_SIZE / 2);
        }
      }
    }
  });

  // The rings break where the heavy triangle passes: three places for the outer ring.
  it('breaks the ring around the outer triangle, and nowhere else', () => {
    const sigil = sigilFor('assailant');
    const arcs = ringArcs(sigil, 209.5);
    expect(arcs.length).toBe(3);
    const drawn = arcs.reduce((sum, arc) => sum + (arc.end - arc.start), 0);
    expect(drawn / (Math.PI * 2)).toBeGreaterThan(0.6);
    expect(drawn / (Math.PI * 2)).toBeLessThan(0.95);
    // The bottom of the ring, well clear of the triangle, is drawn.
    expect(arcs.some((arc) => arc.start < Math.PI / 2 && arc.end > Math.PI / 2)).toBe(true);
  });

  it('traces stroke by stroke at an even speed', () => {
    const sigil = sigilFor('vessel');
    expect(tracing(sigil, 0).every((part) => part === 0)).toBe(true);
    expect(tracing(sigil, 1).every((part) => part === 1)).toBe(true);
    const half = tracing(sigil, 0.5);
    const first = half.findIndex((part) => part < 1);
    expect(half.slice(0, first).every((part) => part === 1)).toBe(true);
    expect(half.slice(first + 1).every((part) => part === 0)).toBe(true);
    expect(strokeLength(sigil.strokes[0]!)).toBeCloseTo(2 * Math.PI * 209.5);
  });

  it('draws as SVG in currentColor, with no colour of its own', () => {
    for (const rank of DELTA_RANKS) {
      const svg = sigilSvg(rank);
      expect(svg).toContain('stroke="currentColor"');
      expect(svg).not.toMatch(/#[0-9a-f]{3,6}\b/i);
      expect(svg).not.toContain('NaN');
    }
  });
});
