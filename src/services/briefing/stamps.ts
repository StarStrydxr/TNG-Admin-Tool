/**
 * Rubber stamps, a sprayed stencil and a seal — each drawn once to its own canvas, distressed so
 * it looks pressed rather than printed, then dropped onto the film at the end.
 */

import { SEAL_BODY, SEAL_GLYPHS, SEAL_HEIGHT, SEAL_WIDTH } from '../../components/brand/art';
import { FACES, distress, font, makeCanvas, rgba } from './kit';

/** A ruled box with a line of stencil in it — AUTHORISED, BURN AFTER READING. */
export function ruledStamp(text: string, colour: string, size: number, seed: number, double: boolean): HTMLCanvasElement {
  const { context: m } = makeCanvas(8, 8);
  font(m, size, FACES.stencil, 'bold');
  const pad = size * (double ? 1.4 : 0.9);
  const width = m.measureText(text).width + pad * 2;
  const height = size * (double ? 2.2 : 2.25);
  const { canvas, context } = makeCanvas(width, height);
  const line = Math.max(2, size * (double ? 0.12 : 0.13));
  context.strokeStyle = colour;
  context.lineWidth = line;
  context.strokeRect(line, line, width - line * 2, height - line * 2);
  if (double) {
    context.lineWidth = line * 0.4;
    context.strokeRect(line * 2.8, line * 2.8, width - line * 5.6, height - line * 5.6);
  }
  font(context, size, FACES.stencil, 'bold');
  context.fillStyle = colour;
  context.textBaseline = 'middle';
  context.fillText(text, pad, height / 2 + 1);
  distress(canvas, seed, double ? 160 : 70, size * (double ? 0.09 : 0.11));
  return canvas;
}

/** A name sprayed through a stencil: soft overspray at the edges, gaps where the paint skipped. */
export function sprayedName(text: string, colour: string, size: number, seed: number): HTMLCanvasElement {
  const { context: m } = makeCanvas(8, 8);
  font(m, size, FACES.stencil, 'bold');
  const { canvas, context } = makeCanvas(m.measureText(text).width + 30, size * 1.75);
  font(context, size, FACES.stencil, 'bold');
  context.fillStyle = colour;
  context.shadowColor = rgba(colour, 0.7);
  context.shadowBlur = 9;
  context.fillText(text, 12, size * 1.22);
  distress(canvas, seed, 120, size * 0.048);
  return canvas;
}

/** The Academy seals with the server's own mark; anyone else with their initials. */
export function sealsWithMark(issuer: string): boolean {
  return /academy|jujutsu high|next generation|tng|次世代/i.test(issuer);
}

export function initials(issuer: string): string {
  const words = issuer.replace(/\b(the|of|clan|family|house)\b/gi, ' ').split(/\s+/).filter(Boolean);
  return (words.length ? words : [issuer]).slice(0, 2).map((word) => [...word][0]!.toUpperCase()).join('');
}

/**
 * The issuer's seal: 次世代 — the server's own, from `art.ts` — for the Academy, or a square seal
 * cut with a clan's initials for anyone else.
 */
export function issuerSeal(issuer: string, colour: string, height: number, seed: number): HTMLCanvasElement {
  const mark = sealsWithMark(issuer);
  const width = mark ? (height * SEAL_WIDTH) / SEAL_HEIGHT : height * 0.72;
  const { canvas, context } = makeCanvas(width, mark ? height : width);
  context.fillStyle = colour;
  if (mark) {
    context.scale(width / SEAL_WIDTH, height / SEAL_HEIGHT);
    context.fill(new Path2D(SEAL_BODY + SEAL_GLYPHS), 'evenodd');
  } else {
    context.beginPath();
    context.roundRect(4, 4, width - 8, width - 8, width * 0.08);
    context.fill();
    // The border and the letters are cut out of the red, not painted on it.
    context.globalCompositeOperation = 'destination-out';
    context.lineWidth = width * 0.035;
    context.strokeRect(width * 0.1, width * 0.1, width * 0.8, width * 0.8);
    const letters = initials(issuer);
    font(context, width * (letters.length > 1 ? 0.36 : 0.5), FACES.house);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(letters, width / 2, width / 2 + width * 0.03);
  }
  distress(canvas, seed, 90, height * 0.012);
  return canvas;
}
