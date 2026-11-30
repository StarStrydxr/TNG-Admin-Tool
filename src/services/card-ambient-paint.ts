/**
 * Painting what keeps moving once a card has arrived.
 *
 * `domain/card-ambient.ts` decides where every ember, flake, line and arc is; this only draws
 * them. Split out of `card-animate.ts` with the second batch of motion (29 Nov 2026), so that
 * file stays about layers and this one about weather.
 *
 * ⚠️ No colour is named here. Every fill and stroke is a token value handed in through
 * `MotionColours`, exactly as the SVG layouts take theirs (CLAUDE.md §9).
 */

import {
  SCANLINE_GAP,
  ashAt,
  auraAt,
  crackleAt,
  embersAt,
  scanlinesAt,
  shimmerAt,
  type Ambient,
  type Spark,
} from '../domain/card-motion';

/** The token colours an animation paints with. */
export interface MotionColours {
  readonly background: string;
  readonly ember: string;
  readonly emberBright: string;
  readonly shimmer: string;
  /** Every token value, so the GIF palette can hold each one exactly. */
  readonly all: readonly string[];
}

/** The size of what is being painted: pixels, and pixels per card unit. */
export interface Canvas {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
}

/** Ambients drawn behind the words, over the picture. The rest go on top of everything. */
export const BEHIND_WORDS: readonly Ambient[] = ['embers', 'ash'];

function drawSparks(
  context: CanvasRenderingContext2D,
  card: Canvas,
  sparks: readonly Spark[],
  level: number,
  colours: MotionColours,
  glow: number,
): void {
  context.save();
  for (const spark of sparks) {
    const alpha = spark.alpha * level;
    if (alpha <= 0.01) continue;
    const colour = spark.bright ? colours.emberBright : colours.ember;
    context.globalAlpha = alpha;
    context.fillStyle = colour;
    context.shadowColor = colour;
    context.shadowBlur = spark.radius * glow * card.scale;
    context.beginPath();
    context.arc(spark.x * card.scale, spark.y * card.scale, spark.radius * card.scale, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawShimmer(
  context: CanvasRenderingContext2D,
  card: Canvas,
  t: number,
  level: number,
  colours: MotionColours,
): void {
  const at = shimmerAt(t);
  if (at === null) return;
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

/** A glow from every edge, breathing in and out. */
function drawAura(
  context: CanvasRenderingContext2D,
  card: Canvas,
  t: number,
  level: number,
  colours: MotionColours,
): void {
  const strength = auraAt(t) * level;
  const depth = Math.min(card.width, card.height) * 0.16;
  context.save();
  context.globalCompositeOperation = 'screen';
  const edges: readonly [number, number, number, number, number, number, number, number][] = [
    [0, 0, 0, depth, 0, 0, card.width, depth],
    [0, card.height, 0, card.height - depth, 0, card.height - depth, card.width, depth],
    [0, 0, depth, 0, 0, 0, depth, card.height],
    [card.width, 0, card.width - depth, 0, card.width - depth, 0, depth, card.height],
  ];
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of edges) {
    const gradient = context.createLinearGradient(x0, y0, x1, y1);
    gradient.addColorStop(0, colours.emberBright);
    gradient.addColorStop(0.35, colours.ember);
    gradient.addColorStop(1, 'transparent');
    context.globalAlpha = 0.42 * strength;
    context.fillStyle = gradient;
    context.fillRect(rx, ry, rw, rh);
  }
  context.restore();
}

function drawScanlines(
  context: CanvasRenderingContext2D,
  card: Canvas,
  t: number,
  level: number,
  colours: MotionColours,
): void {
  const lines = scanlinesAt(t);
  const gap = SCANLINE_GAP * card.scale;
  context.save();
  context.globalAlpha = 0.22 * level * lines.flicker;
  context.fillStyle = colours.background;
  const thick = Math.max(1, gap * 0.35);
  for (let y = (lines.offset * card.scale) % gap; y < card.height; y += gap) {
    context.fillRect(0, y, card.width, thick);
  }
  // The roll bar: a soft band of light moving down.
  const barY = lines.bar * card.height;
  const band = card.height * 0.08;
  const gradient = context.createLinearGradient(0, barY - band, 0, barY + band);
  gradient.addColorStop(0, 'transparent');
  gradient.addColorStop(0.5, colours.shimmer);
  gradient.addColorStop(1, 'transparent');
  context.globalCompositeOperation = 'soft-light';
  context.globalAlpha = 0.35 * level;
  context.fillStyle = gradient;
  context.fillRect(0, barY - band, card.width, band * 2);
  context.restore();
}

function drawCrackle(
  context: CanvasRenderingContext2D,
  card: Canvas,
  t: number,
  level: number,
  colours: MotionColours,
): void {
  const bolts = crackleAt(t, card.width / card.scale, card.height / card.scale);
  if (bolts.length === 0) return;
  context.save();
  context.lineJoin = 'round';
  context.lineCap = 'round';
  for (const bolt of bolts) {
    context.beginPath();
    bolt.points.forEach(([x, y], index) => {
      if (index === 0) context.moveTo(x * card.scale, y * card.scale);
      else context.lineTo(x * card.scale, y * card.scale);
    });
    // A wide soft stroke in the deep accent, then a thin bright core over it.
    context.globalAlpha = bolt.alpha * level * 0.6;
    context.strokeStyle = colours.ember;
    context.shadowColor = colours.emberBright;
    context.shadowBlur = 18 * card.scale;
    context.lineWidth = 7 * card.scale;
    context.stroke();
    context.globalAlpha = bolt.alpha * level;
    context.strokeStyle = colours.emberBright;
    context.lineWidth = 2.2 * card.scale;
    context.stroke();
  }
  context.restore();
}

/** Paint one ambient effect at `t`, at strength `level` (0–1). */
export function drawAmbient(
  context: CanvasRenderingContext2D,
  ambient: Ambient,
  card: Canvas,
  t: number,
  level: number,
  colours: MotionColours,
): void {
  if (level <= 0) return;
  const w = card.width / card.scale;
  const h = card.height / card.scale;
  switch (ambient) {
    case 'none':
      return;
    case 'embers':
      return drawSparks(context, card, embersAt(t, w, h), level, colours, 5);
    case 'ash':
      return drawSparks(context, card, ashAt(t, w, h), level, colours, 1.5);
    case 'shimmer':
      return drawShimmer(context, card, t, level, colours);
    case 'aura':
      return drawAura(context, card, t, level, colours);
    case 'scanlines':
      return drawScanlines(context, card, t, level, colours);
    case 'crackle':
      return drawCrackle(context, card, t, level, colours);
  }
}
