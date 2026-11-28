/**
 * The militia film's medium: a photocopied page, a marker ring, and the camcorder it was shot on.
 * Split out of `militia.ts` so each file stays readable.
 */

import { noise } from '../../domain/briefing-timeline';
import { FACES, font, makeCanvas, rgba, speckle } from './kit';

/** Paper with toner specks, copier streaks and the darkened edges of a cheap copy. */
export function photocopy(W: number, H: number, seed: number, paper: string, ink: string): HTMLCanvasElement {
  const { canvas, context: pg } = makeCanvas(W, H);
  pg.fillStyle = paper;
  pg.fillRect(0, 0, W, H);
  pg.drawImage(speckle(W, H, seed, ink, Math.round(W * H * 0.0022), 0.45, 1.6), 0, 0);
  for (let index = 0; index < 4; index += 1) {
    pg.fillStyle = rgba(ink, 0.05);
    pg.fillRect(noise(seed, index, 21) * W, 0, 1.5 + noise(seed, index, 22) * 2, H);
  }
  const edge = pg.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  edge.addColorStop(0, rgba(ink, 0));
  edge.addColorStop(1, rgba(ink, 0.32));
  pg.fillStyle = edge;
  pg.fillRect(0, 0, W, H);
  return canvas;
}

export interface Ring {
  readonly points: readonly (readonly [number, number])[];
  readonly length: number;
}

/** A marker ring around a box: one and a bit times round, wobbling as a hand does. */
export function markerRing(box: { x: number; y: number; w: number; h: number }, seed: number): Ring {
  const points: [number, number][] = [];
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  for (let step = 0; step <= 90; step += 1) {
    const a = -0.5 + (step / 90) * (Math.PI * 2 + 0.7);
    const wobble = 1 + Math.sin(a * 3 + seed) * 0.025 + (step / 90) * 0.05;
    points.push([cx + Math.cos(a) * (box.w / 2 + 34) * wobble, cy + Math.sin(a) * (box.h / 2 + 30) * wobble]);
  }
  const length = points.reduce(
    (sum, point, index) => (index ? sum + Math.hypot(point[0] - points[index - 1]![0], point[1] - points[index - 1]![1]) : 0),
    0,
  );
  return { points, length };
}

interface Camcorder {
  readonly W: number;
  readonly H: number;
  readonly k: number;
  readonly t: number;
  /** How far the tape is past its opening roll, 0–1. */
  readonly open: number;
  readonly clock: string;
  readonly grain: readonly HTMLCanvasElement[];
  readonly paper: string;
  readonly ink: string;
  readonly red: string;
}

/** The camcorder's overlay — REC and the clock — and the tape tearing as it starts. */
export function drawCamcorder(c: CanvasRenderingContext2D, o: Camcorder): void {
  const { W, H, k, t, open, grain } = o;
  c.save();
  font(c, 20 * k, FACES.mono, 'bold');
  const x = 62 + 12 * k;
  const w = c.measureText(o.clock).width;
  c.fillStyle = rgba(o.ink, 0.6);
  c.fillRect(x - 10, 22, w + 20, 36 * k);
  c.fillStyle = o.paper;
  c.fillText(o.clock, x, 22 + 26 * k);
  if (Math.floor(t * 2) % 2 === 0) {
    c.fillStyle = o.red;
    c.beginPath();
    c.arc(40, 22 + 18 * k, 8 * k, 0, Math.PI * 2);
    c.fill();
  }
  const wobble = Math.floor(t * 10);
  c.drawImage(grain[wobble % grain.length]!, 0, H - 34 - noise(wobble, 5) * 8, W, 6);
  if (open < 1) {
    for (let index = 0; index < 6; index += 1) {
      c.globalAlpha = 1 - open;
      c.drawImage(grain[(index + Math.floor(t * 24)) % grain.length]!, 0, noise(Math.floor(t * 24), index, 6) * H, W, 10 + noise(index, 7) * 30);
    }
  }
  c.restore();
}
