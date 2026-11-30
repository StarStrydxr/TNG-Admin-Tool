/**
 * What keeps moving once a card has arrived: embers, a shimmer, falling ash, an aura, scanlines
 * and crackling arcs.
 *
 * Each is a pure function of time and size, so `services/card-animate.ts` only has to paint what
 * it is handed, and the preview, the GIF and the video agree frame for frame. Everything random
 * comes from `noise`, a deterministic hash, never `Math.random` — two exports of one card are
 * the same file.
 *
 * Split out of `card-motion.ts` with the second batch of motion (29 Nov 2026) and re-exported
 * from there, so the existing imports still resolve.
 *
 * Pure (CLAUDE.md §3). Distances are in card units.
 */

export interface Spark {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly alpha: number;
  /** Drawn in the brighter accent tone rather than the deeper one. */
  readonly bright: boolean;
}

/** A small deterministic hash in 0–1, so the same card always throws the same embers. */
export function noise(index: number, salt: number): number {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Embers at `t`: motes rising from the lower part of the card, swaying, fading in and out over
 * their lives. Each has its own period, so the field never repeats in lockstep.
 */
export function embersAt(t: number, width: number, height: number, count = 42): readonly Spark[] {
  const sparks: Spark[] = [];
  for (let index = 0; index < count; index += 1) {
    const period = 2.4 + noise(index, 1) * 2.6;
    const phase = (t / period + noise(index, 2)) % 1;
    const sway = Math.sin((phase + noise(index, 3)) * Math.PI * 2 * (1 + noise(index, 4))) * 18;
    sparks.push({
      x: noise(index, 5) * width + sway,
      y: height * (1.02 - phase * (0.55 + noise(index, 6) * 0.4)),
      radius: 1.6 + noise(index, 7) * 3.2,
      alpha: Math.sin(phase * Math.PI) * (0.45 + noise(index, 8) * 0.5),
      bright: noise(index, 9) > 0.55,
    });
  }
  return sparks;
}

/**
 * Ash at `t`: flakes falling the full height of the card, slower and wider-swaying than embers
 * rise, and mostly in the dim tone — ash, not fire.
 */
export function ashAt(t: number, width: number, height: number, count = 48): readonly Spark[] {
  const flakes: Spark[] = [];
  for (let index = 0; index < count; index += 1) {
    const period = 5 + noise(index, 11) * 4;
    const phase = (t / period + noise(index, 12)) % 1;
    const sway = Math.sin((phase * 2 + noise(index, 13)) * Math.PI * 2) * (14 + noise(index, 14) * 22);
    flakes.push({
      x: noise(index, 15) * width + sway,
      y: -20 + phase * (height + 40),
      radius: 1.4 + noise(index, 16) * 2.6,
      alpha: Math.min(1, Math.sin(phase * Math.PI) * 1.4) * (0.35 + noise(index, 17) * 0.45),
      bright: noise(index, 18) > 0.8,
    });
  }
  return flakes;
}

/** Seconds between one pass of the shimmer and the next. */
export const SHIMMER_PERIOD = 2.6;

/**
 * Where the shimmer's band is, 0–1 across the card's diagonal, or null between passes. It
 * crosses in the first 45% of each period and is absent for the rest, so it reads as a glint
 * rather than as a stripe that is always there.
 */
export function shimmerAt(t: number): number | null {
  const phase = (t % SHIMMER_PERIOD) / SHIMMER_PERIOD;
  return phase < 0.45 ? phase / 0.45 : null;
}

/** Seconds for one breath of the aura, and how many times a second it changes. */
export const AURA_PERIOD = 2.2;
export const AURA_STEPS = 8;

/**
 * How strongly the aura is showing, 0.35–1. A slow breath with a second, quicker ripple on top,
 * so it reads as something alive rather than a light on a dimmer.
 */
export function auraAt(time: number): number {
  // Stepped at 8 a second. It glows from all four edges, so every change repaints the whole
  // frame; stepped, the GIF writer folds the frames in between into one, and a sheet's aura GIF
  // is a third of the size for a breath that still reads as smooth.
  const t = Math.floor(time * AURA_STEPS) / AURA_STEPS;
  const breath = (1 - Math.cos((t / AURA_PERIOD) * Math.PI * 2)) / 2;
  const ripple = (1 - Math.cos((t / (AURA_PERIOD / 3)) * Math.PI * 2)) / 2;
  return 0.35 + 0.5 * breath + 0.15 * ripple;
}

/** Distance between scanlines, in card units. */
export const SCANLINE_GAP = 6;

export interface Scanlines {
  /**
   * Where the lines start, 0 to `SCANLINE_GAP`. Always 0: the lines stand still and only the bar
   * rolls. Rolling lines change every pixel of every frame, and a GIF of a sheet with them was
   * 10.7 MB — past Discord's upload limit — where a still set of lines costs almost nothing.
   */
  readonly offset: number;
  /** Where the brighter roll bar is, 0–1 down the card. */
  readonly bar: number;
  /** 1 most of the time; dips briefly, now and then, for a flicker. */
  readonly flicker: number;
}

export function scanlinesAt(t: number): Scanlines {
  const tick = Math.floor(t * 20);
  return {
    offset: 0,
    bar: (t / 3.4) % 1,
    flicker: noise(tick, 21) > 0.96 ? 0.55 : 1,
  };
}

export interface Bolt {
  /** The arc's points, in card units, from where it starts to where it ends. */
  readonly points: readonly (readonly [number, number])[];
  readonly alpha: number;
}

/** Seconds between one strike and the next. A strike lasts `CRACKLE_LIFE`. */
export const CRACKLE_PERIOD = 1.4;
export const CRACKLE_LIFE = 0.22;

/**
 * The arcs showing at `t`, if any. A strike every `CRACKLE_PERIOD`, from a point on the card's
 * edge inwards, in jagged segments, with a smaller fork off it. Between strikes, nothing — an
 * arc that is always there is a drawing, not a crackle.
 */
export function crackleAt(t: number, width: number, height: number): readonly Bolt[] {
  const strike = Math.floor(t / CRACKLE_PERIOD);
  const age = t - strike * CRACKLE_PERIOD - noise(strike, 31) * (CRACKLE_PERIOD - CRACKLE_LIFE);
  if (age < 0 || age > CRACKLE_LIFE) return [];

  // Flickers twice in its short life rather than fading evenly.
  const alpha = (age < CRACKLE_LIFE * 0.4 ? 1 : 0.55) * (1 - age / CRACKLE_LIFE / 2);
  const side = Math.floor(noise(strike, 32) * 4);
  const along = 0.15 + noise(strike, 33) * 0.7;
  const start: [number, number] =
    side === 0 ? [along * width, 0]
    : side === 1 ? [width, along * height]
    : side === 2 ? [along * width, height]
    : [0, along * height];
  // Head towards a point near the middle, so every arc crosses the card rather than its edge.
  const target: [number, number] = [
    width * (0.3 + noise(strike, 34) * 0.4),
    height * (0.3 + noise(strike, 35) * 0.4),
  ];

  const main = jagged(start, target, 9, Math.min(width, height) * 0.06, strike, 40);
  const forkFrom = main[Math.floor(main.length / 2)]!;
  const forkTo: [number, number] = [
    forkFrom[0] + (noise(strike, 36) - 0.5) * width * 0.4,
    forkFrom[1] + (noise(strike, 37) - 0.5) * height * 0.3,
  ];
  const fork = jagged(forkFrom, forkTo, 5, Math.min(width, height) * 0.04, strike, 60);
  return [
    { points: main, alpha },
    { points: fork, alpha: alpha * 0.7 },
  ];
}

function jagged(
  from: readonly [number, number],
  to: readonly [number, number],
  segments: number,
  spread: number,
  strike: number,
  salt: number,
): readonly (readonly [number, number])[] {
  const points: [number, number][] = [];
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy) || 1;
  // Perpendicular, for the sideways jitter.
  const px = -dy / length;
  const py = dx / length;
  for (let index = 0; index <= segments; index += 1) {
    const along = index / segments;
    const jitter = index === 0 || index === segments ? 0 : (noise(strike * 13 + index, salt) - 0.5) * 2 * spread;
    points.push([from[0] + dx * along + px * jitter, from[1] + dy * along + py * jitter]);
  }
  return points;
}
