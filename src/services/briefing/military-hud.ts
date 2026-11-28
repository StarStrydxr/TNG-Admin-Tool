/**
 * The military feed's furniture: the backdrop, the reticle, the header and the static. Split out
 * of `military.ts` so each file stays readable; nothing here is used by the other styles.
 */

import type { BriefingScript } from '../../domain/briefing';
import { easeOut, noise, typedText, type BriefingTimeline } from '../../domain/briefing-timeline';
import { FACES, brackets, coverPicture, font, makeCanvas, rgba, scanlines, speckle, type BriefingAssets, type Palette } from './kit';
import { contourMap } from './terrain';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Backdrop {
  readonly intel: HTMLCanvasElement;
  readonly shade: HTMLCanvasElement;
  readonly grid: HTMLCanvasElement;
  readonly lines: HTMLCanvasElement;
  readonly grain: readonly HTMLCanvasElement[];
}

/** Everything behind the words that does not move: drawn once. */
export function militaryBackdrop(script: BriefingScript, assets: BriefingAssets): Backdrop {
  const P = assets.palette;
  const { width: W, height: H, seed } = script;
  const wide = script.shape === 'wide';
  const intel = assets.picture
    ? coverPicture(assets.picture, W, H, 'grayscale(1) contrast(1.35) brightness(0.85)', 0.2)
    : contourMap(W, H, seed, P);
  if (assets.picture) {
    const tint = intel.getContext('2d');
    if (tint) {
      tint.globalCompositeOperation = 'color';
      tint.fillStyle = rgba(P.accent, 0.5);
      tint.fillRect(0, 0, W, H);
    }
  }
  const { canvas: shade, context: s } = makeCanvas(W, H);
  const gradient = wide ? s.createLinearGradient(0, 0, W, 0) : s.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, rgba(P.ground, wide ? 0.94 : 0.15));
  gradient.addColorStop(wide ? 0.55 : 0.3, rgba(P.ground, wide ? 0.8 : 0.35));
  gradient.addColorStop(wide ? 1 : 0.41, rgba(P.ground, wide ? 0.25 : 0.94));
  if (!wide) gradient.addColorStop(1, rgba(P.ground, 0.97));
  s.fillStyle = gradient;
  s.fillRect(0, 0, W, H);

  const { canvas: grid, context: g } = makeCanvas(W, H);
  g.strokeStyle = rgba(P.line, 0.45);
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 64; x < W; x += 64) g.rect(x, 0, 0.5, H);
  for (let y = 64; y < H; y += 64) g.rect(0, y, W, 0.5);
  g.stroke();
  const lines = scanlines(W, H, P.ground, 0.2);
  const grain = [0, 1, 2].map((index) => speckle(W, H, seed + index, P.text, Math.round(W * H * 0.004), 0.55, 1.8));

  return { intel, shade, grid, lines, grain };
}

/** The reticle closes on the target, then the grid reference is typed beneath it. */
export function drawReticle(c: CanvasRenderingContext2D, script: BriefingScript, timeline: BriefingTimeline, target: Point, pr: number, k: number, P: Palette, t: number): void {
  const { width: W, height: H } = script;
  const wide = script.shape === 'wide';
  if (pr <= 0) return;
  {
    const size = (300 - 214 * easeOut(pr)) * (wide ? 1 : 1.2);
    c.save();
    c.globalAlpha = Math.min(1, pr * 3);
    c.strokeStyle = P.accentBright;
    c.lineWidth = 2;
    brackets(c, target.x - size / 2, target.y - size / 2, size, size, size * 0.24);
    c.strokeStyle = rgba(P.lineStrong, 0.8);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(target.x, 0);
    c.lineTo(target.x, target.y - size / 2 - 8);
    c.moveTo(target.x, target.y + size / 2 + 8);
    c.lineTo(target.x, H);
    c.moveTo(wide ? W * 0.6 : 0, target.y);
    c.lineTo(target.x - size / 2 - 8, target.y);
    c.moveTo(target.x + size / 2 + 8, target.y);
    c.lineTo(W, target.y);
    c.stroke();
    if (pr >= 1) {
      c.fillStyle = P.danger;
      c.fillRect(target.x - 3, target.y - 3, 6, 6);
      font(c, 12 * k, FACES.mono);
      c.fillStyle = P.accentBright;
      c.fillText('TGT // LOCKED', target.x + size / 2 + 10, target.y - size / 2 + 12 * k);
    }
    font(c, 13 * k, FACES.mono);
    c.fillStyle = P.textSoft;
    c.fillText(typedText(timeline, 'coords', script.coordinates, t), target.x - size / 2, target.y + size / 2 + 22 * k);
    c.restore();
  }

}

/** The header, the frame's corners and the blinking feed light. */
/** The header, the frame's corners and the blinking feed light; the UN-PACT crest before the name when it is shown. */
export function drawHeader(c: CanvasRenderingContext2D, script: BriefingScript, pf: number, margin: number, k: number, P: Palette, t: number, crest: HTMLCanvasElement | null = null): void {
  const { width: W, height: H } = script;
  if (pf <= 0) return;
  {
    c.save();
    c.globalAlpha = pf;
    c.strokeStyle = P.accent;
    c.lineWidth = 2;
    brackets(c, 18, 18, W - 36, H - 36, 36);
    c.fillStyle = P.lineStrong;
    c.fillRect(margin, 64, (W - margin * 2) * pf, 1);
    font(c, 22 * k, FACES.stencil, 'bold');
    c.letterSpacing = `${4 * k}px`;
    c.fillStyle = P.text;
    const crestSize = crest ? 40 * k : 0;
    if (crest) c.drawImage(crest, margin, 50 - crestSize * 0.78, crestSize, crestSize);
    const nameX = margin + (crest ? crestSize + 12 : 0);
    c.fillText(script.issuer.toUpperCase(), nameX, 50);
    const issuerWidth = c.measureText(script.issuer.toUpperCase()).width + (nameX - margin);
    c.letterSpacing = '0px';
    font(c, 12 * k, FACES.mono);
    c.fillStyle = P.textDim;
    c.fillText('// MISSION BRIEFING', margin + issuerWidth + 14, 49);
    c.textAlign = 'right';
    c.fillText('SECURE FEED', W - margin, 49);
    c.textAlign = 'left';
    if (Math.floor(t * 2) % 2 === 0) {
      c.fillStyle = P.danger;
      c.beginPath();
      c.arc(W - margin - c.measureText('SECURE FEED').width - 12, 45, 4, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

}

/** Static, breaking up into the feed. */
export function drawStatic(c: CanvasRenderingContext2D, script: BriefingScript, open: number, grain: readonly HTMLCanvasElement[], P: Palette, t: number): void {
  const { width: W, height: H } = script;
  if (open >= 1) return;
  {
    c.save();
    c.globalAlpha = 1 - open;
    c.fillStyle = P.ground;
    c.fillRect(0, 0, W, H);
    c.drawImage(grain[Math.floor(t * 24) % grain.length]!, 0, 0);
    for (let index = 0; index < 7; index += 1) {
      const n = noise(Math.floor(t * 24), index, 9);
      c.fillStyle = rgba(P.text, 0.25 * (1 - open));
      c.fillRect(0, n * H, W, 2 + noise(index, Math.floor(t * 24)) * 14);
    }
    c.restore();
  }
}
