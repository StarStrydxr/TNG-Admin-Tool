/**
 * A made-up topographic map, for a military briefing whose mission has no picture.
 *
 * Contour lines traced through smooth noise with marching squares — so the intel feed always
 * has ground to scan, and the same mission always gets the same ground. Original, procedural,
 * and painted only in the palette's own colours.
 */

import { noise } from '../../domain/briefing-timeline';
import { makeCanvas, rgba, type Palette } from './kit';

/** Smooth noise in [0, 1]: bilinear between lattice points, two octaves. */
function field(seed: number, x: number, y: number): number {
  const sample = (fx: number, fy: number, salt: number) => {
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const sx = fx - x0;
    const sy = fy - y0;
    const u = sx * sx * (3 - 2 * sx);
    const v = sy * sy * (3 - 2 * sy);
    const n = (i: number, j: number) => noise(seed + salt, i, j);
    const top = n(x0, y0) * (1 - u) + n(x0 + 1, y0) * u;
    const bottom = n(x0, y0 + 1) * (1 - u) + n(x0 + 1, y0 + 1) * u;
    return top * (1 - v) + bottom * v;
  };
  return sample(x, y, 0) * 0.7 + sample(x * 2.3, y * 2.3, 17) * 0.3;
}

export function contourMap(width: number, height: number, seed: number, palette: Palette): HTMLCanvasElement {
  const { canvas, context } = makeCanvas(width, height);
  context.fillStyle = palette.raised;
  context.fillRect(0, 0, width, height);

  const cell = 12;
  const cols = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;
  const values: number[] = [];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) values.push(field(seed % 997, (i * cell) / 260, (j * cell) / 260));
  }
  const at = (i: number, j: number) => values[j * cols + i]!;

  const levels = 14;
  for (let level = 1; level < levels; level += 1) {
    const iso = level / levels;
    const major = level % 4 === 0;
    context.strokeStyle = major ? rgba(palette.accent, 0.55) : rgba(palette.lineStrong, 0.7);
    context.lineWidth = major ? 1.6 : 1;
    context.beginPath();
    for (let j = 0; j < rows - 1; j += 1) {
      for (let i = 0; i < cols - 1; i += 1) {
        const a = at(i, j);
        const b = at(i + 1, j);
        const c = at(i + 1, j + 1);
        const d = at(i, j + 1);
        const x = i * cell;
        const y = j * cell;
        // The points where the level crosses each edge of the cell.
        const cross: [number, number][] = [];
        const edge = (v1: number, v2: number, x1: number, y1: number, x2: number, y2: number) => {
          if ((v1 < iso) !== (v2 < iso)) {
            const k = (iso - v1) / (v2 - v1);
            cross.push([x1 + (x2 - x1) * k, y1 + (y2 - y1) * k]);
          }
        };
        edge(a, b, x, y, x + cell, y);
        edge(b, c, x + cell, y, x + cell, y + cell);
        edge(c, d, x + cell, y + cell, x, y + cell);
        edge(d, a, x, y + cell, x, y);
        for (let k = 0; k + 1 < cross.length; k += 2) {
          context.moveTo(cross[k]![0], cross[k]![1]);
          context.lineTo(cross[k + 1]![0], cross[k + 1]![1]);
        }
      }
    }
    context.stroke();
  }

  // A scatter of blocks — buildings, seen from above — so the ground reads as somewhere.
  context.fillStyle = rgba(palette.line, 0.9);
  for (let index = 0; index < 90; index += 1) {
    const w = 8 + noise(seed, index, 11) * 26;
    const h = 8 + noise(seed, index, 12) * 26;
    context.fillRect(noise(seed, index, 13) * width, noise(seed, index, 14) * height, w, h);
  }
  return canvas;
}
