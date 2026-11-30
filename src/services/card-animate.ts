/**
 * Animated cards: the frames, the in-app preview, and the GIF and video exports.
 *
 * One drawing function, `drawFrame`, serves all three, so what plays in the panel is what the GIF
 * and the video contain. It works from the card's **layers** (`domain/card-document.ts`): each is
 * rasterised once, at the start, and every frame after that is a handful of `drawImage` calls
 * with the pose `domain/card-motion.ts` gives it. Rasterising the whole SVG per frame would
 * decode the embedded portrait thirty times a second; this decodes it once.
 *
 * The playing, the GIF encoding and the video recording are shared with the briefing films in
 * `animation.ts`; this module only knows how to paint a card.
 *
 * ⚠️ No colour is named here. Everything painted — the background, the embers, the shimmer —
 * arrives as a token value from the caller, exactly as the SVG layouts take theirs (§9).
 */

import { documentSvg, type CardDocument } from '../domain/card-document';
import {
  ambientLevel,
  buildTimeline,
  noise,
  poseAt,
  type CardMotion,
  type LayerRole,
  type Pose,
  type Timeline,
} from '../domain/card-motion';
import { encodeGif, even, playAnimation, recordVideo, type Animation } from './animation';
import { BEHIND_WORDS, drawAmbient, type MotionColours } from './card-ambient-paint';
import { loadSvg } from './cards';

export type { MotionColours } from './card-ambient-paint';

interface Bounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface PreparedLayer {
  readonly id: string;
  readonly role: LayerRole;
  readonly image: HTMLCanvasElement;
  readonly bounds: Bounds;
}

export interface PreparedCard {
  /** Output size in pixels, and the factor from card units to pixels. */
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly layers: readonly PreparedLayer[];
}

/** The smallest box holding every visible pixel, so a layer scales and wipes about itself. */
function visibleBounds(canvas: HTMLCanvasElement): Bounds {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return { x: 0, y: 0, width: canvas.width, height: canvas.height };
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4 + 3]! > 8) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0) return { x: 0, y: 0, width, height };
  return { x: left, y: top, width: right - left + 2, height: bottom - top + 2 };
}

/** Rasterise every layer once, at `scale` pixels per card unit. */
export async function prepareCard(doc: CardDocument, scale: number): Promise<PreparedCard> {
  const width = even(doc.width * scale);
  const height = even(doc.height * scale);
  const layers: PreparedLayer[] = [];

  for (const layer of doc.layers) {
    const { image, revoke } = await loadSvg(documentSvg(doc, layer.id));
    try {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')?.drawImage(image, 0, 0, width, height);
      layers.push({ id: layer.id, role: layer.role, image: canvas, bounds: visibleBounds(canvas) });
    } finally {
      revoke();
    }
  }

  return { width, height, scale: width / doc.width, layers };
}

/** Uncover only part of a layer: a wipe, an iris or a diagonal cut. */
function clipReveal(context: CanvasRenderingContext2D, b: Bounds, pose: Pose): void {
  if (pose.revealX < 1 || pose.revealY < 1) {
    context.beginPath();
    context.rect(b.x, b.y, b.width * pose.revealX, b.height * pose.revealY);
    context.clip();
  }
  if (pose.iris < 1) {
    context.beginPath();
    const radius = (Math.hypot(b.width, b.height) / 2) * pose.iris;
    context.arc(b.x + b.width / 2, b.y + b.height / 2, Math.max(0.5, radius), 0, Math.PI * 2);
    context.clip();
  }
  if (pose.slash < 1) {
    // Everything on the near side of a line running down-left, moving from the top-left corner.
    const reach = (b.width + b.height) * pose.slash;
    context.beginPath();
    context.moveTo(b.x - 1, b.y - 1);
    context.lineTo(b.x + reach, b.y - 1);
    context.lineTo(b.x - 1, b.y + reach);
    context.closePath();
    context.clip();
  }
}

/** The bright edge that follows a blade cut, drawn over the layer it is cutting in. */
function drawSlashEdge(
  context: CanvasRenderingContext2D,
  b: Bounds,
  pose: Pose,
  colours: MotionColours,
  scale: number,
): void {
  if (pose.slash >= 1 || pose.slash <= 0) return;
  const reach = (b.width + b.height) * pose.slash;
  context.save();
  context.globalAlpha = pose.opacity;
  context.strokeStyle = colours.emberBright;
  context.shadowColor = colours.emberBright;
  context.shadowBlur = 16 * scale;
  context.lineWidth = 3 * scale;
  // Only across the part being cut, not the whole card.
  context.beginPath();
  context.rect(b.x, b.y, b.width, b.height);
  context.clip();
  context.beginPath();
  context.moveTo(b.x + reach, b.y);
  context.lineTo(b.x, b.y + reach);
  context.stroke();
  context.restore();
}

/** A torn signal: the layer drawn in strips, each knocked sideways by its own amount. */
function drawSliced(
  context: CanvasRenderingContext2D,
  layer: PreparedLayer,
  pose: Pose,
  t: number,
  scale: number,
): void {
  const strips = 14;
  const b = layer.bounds;
  const tick = Math.floor(t * 30);
  const stripHeight = Math.ceil(b.height / strips);
  for (let index = 0; index < strips; index += 1) {
    const y = b.y + index * stripHeight;
    const shift = (noise(index + tick * 17, 3) - 0.5) * 2 * pose.slices * 70 * scale;
    context.drawImage(layer.image, 0, y, layer.image.width, stripHeight, shift, y, layer.image.width, stripHeight);
  }
}

function filterFor(pose: Pose, scale: number): string {
  const parts: string[] = [];
  if (pose.blur > 0.05) parts.push(`blur(${(pose.blur * scale).toFixed(2)}px)`);
  const brightness = (1 + pose.glow * 1.8) * (1 - pose.dim * 0.85);
  if (brightness !== 1) parts.push(`brightness(${brightness.toFixed(3)})`);
  if (pose.glow > 0) parts.push(`saturate(${(1 + pose.glow).toFixed(3)})`);
  return parts.length ? parts.join(' ') : 'none';
}

function drawLayer(
  context: CanvasRenderingContext2D,
  card: PreparedCard,
  layer: PreparedLayer,
  pose: Pose,
  t: number,
  colours: MotionColours,
): void {
  const b = layer.bounds;
  context.save();
  context.globalAlpha = pose.opacity;
  context.translate(pose.dx * card.scale, pose.dy * card.scale);
  if (pose.scale !== 1 || pose.rotate !== 0) {
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    context.translate(cx, cy);
    if (pose.rotate !== 0) context.rotate((pose.rotate * Math.PI) / 180);
    context.scale(pose.scale, pose.scale);
    context.translate(-cx, -cy);
  }
  clipReveal(context, b, pose);
  context.filter = filterFor(pose, card.scale);
  if (pose.slices > 0.01) drawSliced(context, layer, pose, t, card.scale);
  else context.drawImage(layer.image, 0, 0);
  context.restore();
  drawSlashEdge(context, b, pose, colours, card.scale);
}

/** Paint the card as it stands at `t`. The one function every animated output goes through. */
export function drawFrame(
  context: CanvasRenderingContext2D,
  card: PreparedCard,
  timeline: Timeline,
  motion: CardMotion,
  t: number,
  colours: MotionColours,
): void {
  context.save();
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
  context.filter = 'none';
  context.fillStyle = colours.background;
  context.fillRect(0, 0, card.width, card.height);

  const level = ambientLevel(timeline, t);
  const behind = BEHIND_WORDS.includes(motion.ambient);
  // Embers and ash drift over the picture but under the words, so a name is never behind a spark.
  const ambientAfter =
    card.layers.find((layer) => layer.role === 'picture')?.id ?? card.layers[0]?.id ?? '';

  for (const layer of card.layers) {
    const pose = poseAt(timeline, layer.id, t);
    if (pose.opacity > 0.001) drawLayer(context, card, layer, pose, t, colours);
    if (behind && layer.id === ambientAfter) drawAmbient(context, motion.ambient, card, t, level, colours);
  }

  if (!behind) drawAmbient(context, motion.ambient, card, t, level, colours);
  context.restore();
}

/** The card as an `Animation`, for the shared player and exporters in `animation.ts`. */
export function cardAnimation(
  card: PreparedCard,
  timeline: Timeline,
  motion: CardMotion,
  colours: MotionColours,
): Animation {
  // The palette is built from the finished card and a few moments of its entrance, so the
  // colours that only appear mid-animation — a flare, an ember — are in it too.
  const settled = timeline.intro + Math.min(0.5, timeline.hold / 2);
  return {
    width: card.width,
    height: card.height,
    total: timeline.total,
    loop: timeline.loop,
    draw: (context, t) => drawFrame(context, card, timeline, motion, t, colours),
    paletteTimes: [settled, timeline.intro * 0.35, timeline.intro * 0.7, settled + 0.9],
    fixedColours: colours.all,
  };
}

/** Plays the card once into `canvas`, then calls `onEnd`. Returns a function that stops it. */
export function playCard(
  canvas: HTMLCanvasElement,
  card: PreparedCard,
  motion: CardMotion,
  colours: MotionColours,
  timeline: Timeline,
  onEnd: () => void,
): () => void {
  return playAnimation(canvas, cardAnimation(card, timeline, motion, colours), onEnd);
}

export function timelineFor(doc: CardDocument, motion: CardMotion): Timeline {
  return buildTimeline(doc.layers, motion);
}

/** Width a GIF is drawn at. Discord shows an embed at a few hundred pixels; more is file size. */
export function gifScale(doc: CardDocument, large: boolean): number {
  const target = doc.width > doc.height ? (large ? 1100 : 760) : large ? 900 : 600;
  return Math.min(1, target / doc.width);
}

export interface AnimatedExportInput {
  readonly doc: CardDocument;
  readonly motion: CardMotion;
  readonly colours: MotionColours;
  readonly scale: number;
  /** 0–1, for a progress line. */
  readonly onProgress?: (done: number) => void;
}

async function animationFor(input: AnimatedExportInput): Promise<Animation> {
  const card = await prepareCard(input.doc, input.scale);
  return cardAnimation(card, timelineFor(input.doc, input.motion), input.motion, input.colours);
}

export async function encodeCardGif(input: AnimatedExportInput): Promise<Uint8Array> {
  return encodeGif(await animationFor(input), input.onProgress);
}

export async function recordCardVideo(
  input: AnimatedExportInput,
): Promise<{ readonly bytes: Uint8Array; readonly ext: 'mp4' | 'webm' }> {
  return recordVideo(await animationFor(input), input.onProgress);
}

