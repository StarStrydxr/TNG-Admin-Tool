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
  embersAt,
  poseAt,
  shimmerAt,
  type CardMotion,
  type LayerRole,
  type Timeline,
} from '../domain/card-motion';
import { encodeGif, even, playAnimation, recordVideo, type Animation } from './animation';
import { loadSvg } from './cards';

/** The token colours an animation paints with. */
export interface MotionColours {
  readonly background: string;
  readonly ember: string;
  readonly emberBright: string;
  readonly shimmer: string;
  /** Every token value, so the GIF palette can hold each one exactly. */
  readonly all: readonly string[];
}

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

function drawEmbers(
  context: CanvasRenderingContext2D,
  card: PreparedCard,
  t: number,
  level: number,
  colours: MotionColours,
): void {
  if (level <= 0) return;
  context.save();
  for (const spark of embersAt(t, card.width / card.scale, card.height / card.scale)) {
    const alpha = spark.alpha * level;
    if (alpha <= 0.01) continue;
    const colour = spark.bright ? colours.emberBright : colours.ember;
    context.globalAlpha = alpha;
    context.fillStyle = colour;
    context.shadowColor = colour;
    context.shadowBlur = spark.radius * 5 * card.scale;
    context.beginPath();
    context.arc(spark.x * card.scale, spark.y * card.scale, spark.radius * card.scale, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawShimmer(
  context: CanvasRenderingContext2D,
  card: PreparedCard,
  t: number,
  level: number,
  colours: MotionColours,
): void {
  const at = shimmerAt(t);
  if (at === null || level <= 0) return;
  const { width, height } = card;
  const span = width + height;
  const centre = -height + at * (span + height * 0.6);
  const gradient = context.createLinearGradient(centre - 120 * card.scale, 0, centre + 120 * card.scale, height * 0.6);
  gradient.addColorStop(0, 'transparent');
  gradient.addColorStop(0.5, colours.shimmer);
  gradient.addColorStop(1, 'transparent');
  context.save();
  // `soft-light` brightens a dark card and deepens a light one, so it reads on any theme.
  context.globalCompositeOperation = 'soft-light';
  context.globalAlpha = 0.55 * level;
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.restore();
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
  context.fillStyle = colours.background;
  context.fillRect(0, 0, card.width, card.height);

  const level = ambientLevel(timeline, t);
  // Embers drift over the picture but under the words, so the name is never behind a spark.
  const emberAfter =
    card.layers.find((layer) => layer.role === 'picture')?.id ?? card.layers[0]?.id ?? '';

  for (const layer of card.layers) {
    const pose = poseAt(timeline, layer.id, t);
    if (pose.opacity > 0.001) {
      const b = layer.bounds;
      context.save();
      context.globalAlpha = pose.opacity;
      context.translate(pose.dx * card.scale, pose.dy * card.scale);
      if (pose.scale !== 1) {
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        context.translate(cx, cy);
        context.scale(pose.scale, pose.scale);
        context.translate(-cx, -cy);
      }
      if (pose.revealX < 1 || pose.revealY < 1) {
        context.beginPath();
        context.rect(b.x, b.y, b.width * pose.revealX, b.height * pose.revealY);
        context.clip();
      }
      if (pose.glow > 0) {
        context.filter = `brightness(${1 + pose.glow * 1.8}) saturate(${1 + pose.glow})`;
      }
      context.drawImage(layer.image, 0, 0);
      context.restore();
    }
    if (layer.id === emberAfter && motion.ambient === 'embers') {
      drawEmbers(context, card, t, level, colours);
    }
  }

  if (motion.ambient === 'shimmer') drawShimmer(context, card, t, level, colours);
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

