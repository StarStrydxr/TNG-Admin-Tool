/**
 * The briefing painters' shared toolkit: colours, faces, wrapping, typed text, textures.
 *
 * ⚠️ No colour is named anywhere under `services/briefing/` (CLAUDE.md §9). Every painter takes a
 * `Palette` built from the mission card's theme tokens by `paletteFrom`, and `rgba` only adds an
 * alpha to one of those — the same door every card colour comes through.
 *
 * Faces are system faces, matched locally and never fetched (§1). Each stack names the Windows
 * face first, because that is where the app runs, then falls back to a generic family — so a
 * machine without Bahnschrift still gets a condensed sans and the film still reads.
 */

import { tone } from '../../domain/card';
import { hexToRgb } from '../../domain/color';
import { noise } from '../../domain/briefing-timeline';
import type { ThemeTokens } from '../../domain/theme';

export interface Palette {
  readonly ground: string;
  readonly panel: string;
  readonly raised: string;
  readonly line: string;
  readonly lineStrong: string;
  readonly text: string;
  readonly textSoft: string;
  readonly textDim: string;
  readonly textFaint: string;
  readonly accent: string;
  readonly accentBright: string;
  readonly accentDeep: string;
  readonly danger: string;
  /** Every token value, for the GIF palette. */
  readonly all: readonly string[];
}

export function paletteFrom(tokens: ThemeTokens): Palette {
  return {
    ground: tone(tokens, 'void-950'),
    panel: tone(tokens, 'void-900'),
    raised: tone(tokens, 'void-850'),
    line: tone(tokens, 'void-700'),
    lineStrong: tone(tokens, 'void-600'),
    text: tone(tokens, 'ash-100'),
    textSoft: tone(tokens, 'ash-300'),
    textDim: tone(tokens, 'ash-400'),
    textFaint: tone(tokens, 'ash-500'),
    accent: tone(tokens, 'cursed-500'),
    accentBright: tone(tokens, 'cursed-400'),
    accentDeep: tone(tokens, 'cursed-600'),
    danger: tone(tokens, 'blood-500'),
    all: Object.values(tokens),
  };
}

/** A token colour at an opacity. */
export function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha)).toFixed(3)})`;
}

export const FACES = {
  mono: '"Cascadia Mono", Consolas, "Lucida Console", "DejaVu Sans Mono", monospace',
  stencil: 'Bahnschrift, "Arial Narrow", "Roboto Condensed", "DejaVu Sans Condensed", sans-serif',
  typewriter: '"Courier New", Courier, "Nimbus Mono PS", monospace',
  marker: '"Ink Free", "Segoe Print", "Comic Sans MS", "Comic Neue", cursive',
  /** The house display face, vendored with the app (CLAUDE.md §9). */
  house: '"Zen Antique", Georgia, serif',
} as const;

export function font(
  context: CanvasRenderingContext2D,
  size: number,
  family: string,
  weight: number | 'bold' = 400,
  style: 'normal' | 'italic' = 'normal',
): void {
  context.font = `${style} ${weight} ${size}px ${family}`;
}

/** Load the faces a painter will measure with, so the first frame is not set in a fallback. */
export async function loadFaces(specs: readonly string[]): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all(specs.map((spec) => document.fonts.load(spec).catch(() => [])));
}

/** Break `text` into lines no wider than `width`, ellipsising past `maxLines`. */
export function wrap(context: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width <= width || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1]!;
  while (last.length > 1 && context.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.replace(/[\s,.;:]+$/, '')}…`;
  return kept;
}

/** How many characters of a wrapped block are on screen, line by line. */
export function revealLines(lines: readonly string[], shown: number): string[] {
  const out: string[] = [];
  let left = shown;
  for (const line of lines) {
    if (left <= 0) break;
    out.push(line.slice(0, left));
    left -= line.length + 1;
  }
  return out;
}

export const charCount = (lines: readonly string[]) =>
  lines.reduce((sum, line) => sum + line.length, 0) + Math.max(0, lines.length - 1);

/** A block cursor after the last character drawn. */
export function blockCursor(context: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, colour: string): void {
  const width = context.measureText(text).width;
  context.fillStyle = colour;
  context.fillRect(x + width + 3, y - size * 0.78, size * 0.55, size * 0.95);
}

export function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This machine could not provide a drawing canvas.');
  return { canvas, context };
}

/** The mission's picture, or null — a missing picture is never an error (§9). */
export function loadPicture(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/**
 * The picture cropped to fill `width`×`height`, through a CSS filter. `focusY` is where the crop
 * sits vertically, 0 top to 1 bottom — the top by default, so a face survives the crop.
 */
export function coverPicture(image: HTMLImageElement, width: number, height: number, filter: string, focusY = 0.2): HTMLCanvasElement {
  const { canvas, context } = makeCanvas(width, height);
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  context.filter = filter;
  context.drawImage(image, (width - w) / 2, (height - h) * focusY, w, h);
  context.filter = 'none';
  return canvas;
}

/** Specks of `colour` scattered at random but repeatably — grain, toner, ink texture. */
export function speckle(width: number, height: number, seed: number, colour: string, count: number, maxAlpha: number, size = 1.4): HTMLCanvasElement {
  const { canvas, context } = makeCanvas(width, height);
  for (let index = 0; index < count; index += 1) {
    context.fillStyle = rgba(colour, maxAlpha * noise(seed, index, 3));
    const s = size * (0.5 + noise(seed, index, 4));
    context.fillRect(noise(seed, index, 1) * width, noise(seed, index, 2) * height, s, s);
  }
  return canvas;
}

/** Fine horizontal lines, the texture of a screen rather than a print. */
export function scanlines(width: number, height: number, colour: string, alpha: number, gap = 3): HTMLCanvasElement {
  const { canvas, context } = makeCanvas(width, height);
  context.fillStyle = rgba(colour, alpha);
  for (let y = 0; y < height; y += gap) context.fillRect(0, y, width, 1);
  return canvas;
}

/** Punch random holes in a drawing, so a stamp or a stencil looks pressed rather than printed. */
export function distress(canvas: HTMLCanvasElement, seed: number, count: number, size: number): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  context.save();
  context.globalCompositeOperation = 'destination-out';
  for (let index = 0; index < count; index += 1) {
    context.globalAlpha = 0.35 + 0.65 * noise(seed, index, 7);
    const r = size * (0.3 + noise(seed, index, 8));
    context.beginPath();
    context.arc(noise(seed, index, 5) * canvas.width, noise(seed, index, 6) * canvas.height, r, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

/** Corner brackets around a box — the HUD's way of saying "this, here". */
export function brackets(context: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, reach: number): void {
  context.beginPath();
  context.moveTo(x, y + reach);
  context.lineTo(x, y);
  context.lineTo(x + reach, y);
  context.moveTo(x + w - reach, y);
  context.lineTo(x + w, y);
  context.lineTo(x + w, y + reach);
  context.moveTo(x + w, y + h - reach);
  context.lineTo(x + w, y + h);
  context.lineTo(x + w - reach, y + h);
  context.moveTo(x + reach, y + h);
  context.lineTo(x, y + h);
  context.lineTo(x, y + h - reach);
  context.stroke();
}

/** Where to put things: a column with a cursor that stops at the bottom. */
export class Flow {
  constructor(
    readonly x: number,
    readonly width: number,
    public y: number,
    readonly bottom: number,
  ) {}

  /** Claim `height` and return its top, or null if it would not fit. */
  take(height: number, gap = 0): number | null {
    const top = this.y + gap;
    if (top + height > this.bottom) return null;
    this.y = top + height;
    return top;
  }
}

/** A line of text, measured and placed — what each painter lays out before the first frame. */
export interface Placed {
  readonly beat: string;
  readonly lines: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly leading: number;
}

/** What a painter is given besides the script: the picture, the colours and the card's faces. */
export interface BriefingAssets {
  readonly picture: HTMLImageElement | null;
  readonly palette: Palette;
  /** The mission card's display and body stacks, from Settings → Card fonts. */
  readonly fonts: { readonly display: string; readonly body: string };
}

/**
 * A painter, laid out and ready.
 *
 * `fitted` is the script trimmed to what the layout could hold — an objective that would run off
 * the frame is dropped whole, and so is everything after it, the same rule as the card's `fits()`
 * (§9). The timeline is built from `fitted`, so no beat waits on a line that is never drawn.
 */
export interface PreparedPainter {
  readonly fitted: import('../../domain/briefing').BriefingScript;
  paint(timeline: import('../../domain/briefing-timeline').BriefingTimeline): (context: CanvasRenderingContext2D, t: number) => void;
}
