/**
 * Deltaforce's rank sigils, as geometry.
 *
 * Supplied by TNG Staff on 28 Nov 2026 as three 512×512 images — **Assailant** (the lowest rank),
 * **Conjurer** and **Vessel** (the highest) — and redrawn here as strokes so a film can trace them
 * line by line and the panel can show them at any size, in any colour (tokens only, §9).
 *
 * ⚠️ The numbers are measured, not invented: every edge was located on the originals' scanlines
 * and the redrawing checked against them pixel for pixel (≈ 0.8 overlap, the rest sub-pixel
 * edges of hairline strokes). Change them only against the source images.
 *
 * All three share a near-equilateral outer triangle (heavy) and an inner one (light) inside a
 * circle that **breaks** where the outer triangle passes — a clearance of `haloWidth` around that
 * triangle. `ringArcs` turns that into the arcs actually drawn, so neither the film nor the icon
 * needs a mask (a mask would need a black and a white, and §9 allows no colour literals). Pure (§3).
 */

export const DELTA_RANKS = ['assailant', 'conjurer', 'vessel'] as const;
export type DeltaRank = (typeof DELTA_RANKS)[number];

export const DELTA_RANK_LABELS: Record<DeltaRank, string> = {
  assailant: 'Assailant',
  conjurer: 'Conjurer',
  vessel: 'Vessel',
};

export const DELTA_RANK_NOTES: Record<DeltaRank, string> = {
  assailant: 'The lowest rank: the triangle within the broken circle.',
  conjurer: 'The middle rank: crossed by two inverted triangles.',
  vessel: 'The highest rank: a doubled circle and triangles nested to the centre.',
};

/** The originals' canvas. */
export const SIGIL_SIZE = 512;
export const SIGIL_CENTRE = { x: 255.5, y: 256 } as const;

export type Point = readonly [number, number];

export type SigilStroke =
  | { readonly kind: 'circle'; readonly r: number; readonly width: number }
  | { readonly kind: 'triangle'; readonly points: readonly [Point, Point, Point]; readonly width: number };

export interface Sigil {
  /** In drawing order: the rings first, then the triangles from the outside in. */
  readonly strokes: readonly SigilStroke[];
  /** The heavy outer triangle, which the rings stop short of. */
  readonly outer: readonly [Point, Point, Point];
  /** The width of the clearance cut out of the rings around `outer`. */
  readonly haloWidth: number;
}

/** Every edge of every triangle runs at the same slope: 0.5708 across for each unit down. */
const SLOPE = 0.5708;
const C = SIGIL_CENTRE.x;

function upright(apexY: number, baseY: number): [Point, Point, Point] {
  const half = (baseY - apexY) * SLOPE;
  return [
    [C, apexY],
    [C + half, baseY],
    [C - half, baseY],
  ];
}

function inverted(topY: number, apexY: number): [Point, Point, Point] {
  const half = (apexY - topY) * SLOPE;
  return [
    [C - half, topY],
    [C + half, topY],
    [C, apexY],
  ];
}

const OUTER = upright(22.1, 370.5);
const OUTER_WIDTH = 9.5;
const CLEARANCE = 10;

const tri = (points: [Point, Point, Point], width: number): SigilStroke => ({ kind: 'triangle', points, width });
const ring = (r: number, width: number): SigilStroke => ({ kind: 'circle', r, width });

const COMMON_RING = ring(209.5, 4.5);
const COMMON = [tri(OUTER, OUTER_WIDTH), tri(upright(69.4, 347.5), 6.5)];

const SIGILS: Record<DeltaRank, Sigil> = {
  assailant: {
    strokes: [COMMON_RING, ...COMMON],
    outer: OUTER,
    haloWidth: OUTER_WIDTH + CLEARANCE * 2,
  },
  conjurer: {
    strokes: [COMMON_RING, ...COMMON, tri(inverted(164.5, 441.2), 6), tri(inverted(210, 347.5), 6.5)],
    outer: OUTER,
    haloWidth: OUTER_WIDTH + CLEARANCE * 2,
  },
  vessel: {
    strokes: [
      COMMON_RING,
      ring(193, 3.5),
      ...COMMON,
      tri(inverted(199.5, 365.7), 3.8),
      tri(inverted(211.5, 339.7), 6),
      tri(upright(214.1, 275), 6.5),
    ],
    outer: OUTER,
    haloWidth: OUTER_WIDTH + CLEARANCE * 2,
  },
};

export function sigilFor(rank: DeltaRank): Sigil {
  return SIGILS[rank];
}

/** How long each stroke is, for tracing them at an even speed. */
export function strokeLength(stroke: SigilStroke): number {
  if (stroke.kind === 'circle') return 2 * Math.PI * stroke.r;
  const [a, b, c] = stroke.points;
  const d = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  return d(a, b) + d(b, c) + d(c, a);
}

/**
 * How much of each stroke is drawn at `progress` (0–1) through the tracing, given every stroke
 * is traced in turn at one speed. Returns a fraction per stroke.
 */
export function tracing(sigil: Sigil, progress: number): readonly number[] {
  const lengths = sigil.strokes.map(strokeLength);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let left = Math.min(1, Math.max(0, progress)) * total;
  return lengths.map((length) => {
    const drawn = Math.min(length, Math.max(0, left));
    left -= length;
    const part = length > 0 ? drawn / length : 1;
    // Summing and subtracting lengths leaves the last stroke a hair short of whole at progress 1;
    // a finished sigil must be drawn completely, so snap anything that close.
    return part > 1 - 1e-9 ? 1 : part;
  });
}

export interface Arc {
  /** Radians, clockwise from three o'clock (canvas convention, y down). */
  readonly start: number;
  readonly end: number;
}

function distanceToSegment(px: number, py: number, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}

/**
 * The parts of a ring that are drawn: everywhere except within the clearance of the outer
 * triangle. Found by sampling the ring every quarter of a degree, which is finer than a pixel
 * at any size the sigil is drawn.
 */
export function ringArcs(sigil: Sigil, r: number): readonly Arc[] {
  const steps = 1440;
  const [a, b, c] = sigil.outer;
  const clear = sigil.haloWidth / 2;
  const visible = (angle: number) => {
    const x = C + Math.cos(angle) * r;
    const y = SIGIL_CENTRE.y + Math.sin(angle) * r;
    return Math.min(distanceToSegment(x, y, a, b), distanceToSegment(x, y, b, c), distanceToSegment(x, y, c, a)) > clear;
  };
  // Start from a hidden point, so a visible run never wraps across the start.
  let offset = 0;
  while (offset < steps && visible((offset / steps) * Math.PI * 2)) offset += 1;
  if (offset === steps) return [{ start: 0, end: Math.PI * 2 }];
  const arcs: Arc[] = [];
  let runStart: number | null = null;
  for (let k = 0; k <= steps; k += 1) {
    const angle = ((offset + k) / steps) * Math.PI * 2;
    if (visible(angle)) {
      if (runStart === null) runStart = angle;
    } else if (runStart !== null) {
      arcs.push({ start: runStart, end: angle - (Math.PI * 2) / steps });
      runStart = null;
    }
  }
  return arcs;
}

/** The sigil as SVG, drawn in `currentColor`: the rings' arcs, then the triangles. For icons. */
export function sigilSvg(rank: DeltaRank): string {
  const sigil = sigilFor(rank);
  const round = (value: number) => Math.round(value * 100) / 100;
  const at = (r: number, angle: number) => `${round(C + Math.cos(angle) * r)} ${round(SIGIL_CENTRE.y + Math.sin(angle) * r)}`;
  const parts = sigil.strokes.map((stroke) => {
    if (stroke.kind === 'triangle') {
      const points = stroke.points.map(([x, y]) => `${x},${y}`).join(' ');
      return `<polygon points="${points}" stroke-width="${stroke.width}"/>`;
    }
    const d = ringArcs(sigil, stroke.r)
      .map(({ start, end }) => `M${at(stroke.r, start)}A${stroke.r} ${stroke.r} 0 ${end - start > Math.PI ? 1 : 0} 1 ${at(stroke.r, end)}`)
      .join('');
    return `<path d="${d}" stroke-width="${stroke.width}"/>`;
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIGIL_SIZE} ${SIGIL_SIZE}" fill="none" stroke="currentColor" stroke-linejoin="miter">` +
    `${parts.join('')}</svg>`
  );
}
