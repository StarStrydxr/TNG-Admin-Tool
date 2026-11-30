/**
 * The pose a layer is in partway through its entrance, for each effect.
 *
 * Split out of `card-motion.ts` with the second batch of entrances (29 Nov 2026). Every effect is
 * a curve over its track's progress `p`, 0–1, and **every one reaches `REST` at `p = 1`** —
 * `poseAt` returns `REST` itself once a track ends, so a curve that stopped short would jump on
 * its last frame. `card-look.test.ts` checks the end of every curve as well as the hold.
 *
 * Pure (CLAUDE.md §3).
 */

import { noise } from './card-ambient';
import type { Effect } from './card-motion-presets';

/** Where a layer is at one moment. The rest pose is `REST`. */
export interface Pose {
  readonly opacity: number;
  /** Offset from home, in card units. */
  readonly dx: number;
  readonly dy: number;
  /** About the layer's own centre. */
  readonly scale: number;
  /** Turn about the layer's own centre, in degrees. */
  readonly rotate: number;
  /** How much is uncovered, 0–1, from the left and from the top. 1 is all of it. */
  readonly revealX: number;
  readonly revealY: number;
  /** A circle opening from the layer's centre, 0–1. 1 is all of it. */
  readonly iris: number;
  /** A diagonal cut from the top left, 0–1. 1 is all of it. */
  readonly slash: number;
  /** Extra brightness for a flare, 0–1. */
  readonly glow: number;
  /** Darkening, 0–1 — a forge's cold metal, a domain's void. */
  readonly dim: number;
  /** Out of focus, in card units of blur. */
  readonly blur: number;
  /** A torn signal: how far its horizontal strips are knocked sideways, 0–1. */
  readonly slices: number;
}

export const REST: Pose = {
  opacity: 1,
  dx: 0,
  dy: 0,
  scale: 1,
  rotate: 0,
  revealX: 1,
  revealY: 1,
  iris: 1,
  slash: 1,
  glow: 0,
  dim: 0,
  blur: 0,
  slices: 0,
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (p: number) => 1 - (1 - p) ** 3;
function easeOutBack(p: number): number {
  const c = 1.9;
  return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2;
}
/** Falls, lands, and bounces twice — lower each time. */
function easeOutBounce(p: number): number {
  const n = 7.5625;
  const d = 2.75;
  if (p < 1 / d) return n * p * p;
  if (p < 2 / d) return n * (p - 1.5 / d) ** 2 + 0.75;
  if (p < 2.5 / d) return n * (p - 2.25 / d) ** 2 + 0.9375;
  return n * (p - 2.625 / d) ** 2 + 0.984375;
}

export function poseFor(effect: Effect, p: number): Pose {
  const e = easeOut(p);
  switch (effect) {
    case 'fade':
      return { ...REST, opacity: e };
    case 'rise':
      return { ...REST, opacity: e, dy: (1 - e) * 34 };
    case 'zoom':
      return { ...REST, opacity: clamp(p * 2.2), scale: 1 + 0.09 * (1 - e) };
    case 'wipe-right':
      return { ...REST, opacity: clamp(p * 6), revealX: e };
    case 'wipe-down':
    case 'unroll':
      return { ...REST, opacity: clamp(p * 6), revealY: effect === 'unroll' ? p * p * (3 - 2 * p) : e };
    case 'stamp':
      return { ...REST, opacity: clamp(p * 3), scale: 1.7 - 0.7 * easeOutBack(p) };
    case 'flash':
      return { ...REST, opacity: clamp(p * 1.6), glow: (1 - e) * clamp(p * 4) };
    case 'focus':
      return { ...REST, opacity: e, blur: (1 - e) * 14 };
    case 'bloom':
      return { ...REST, opacity: clamp(p * 3), blur: (1 - e) * 18, glow: (1 - e) * clamp(p * 5) };
    case 'slide-left':
    case 'slide-right':
      return { ...REST, opacity: e, dx: (effect === 'slide-left' ? -1 : 1) * (1 - e) * 140 };
    case 'iris':
      return { ...REST, opacity: clamp(p * 5), iris: e };
    case 'void':
      return { ...REST, opacity: clamp(p * 5), iris: e, dim: 1 - e };
    case 'drop':
      return { ...REST, opacity: clamp(p * 4), dy: -(1 - easeOutBounce(p)) * 90 };
    case 'seal':
      return {
        ...REST,
        opacity: clamp(p * 3),
        scale: 1.6 - 0.6 * easeOutBack(p),
        rotate: -14 * (1 - e),
      };
    case 'type':
      // Struck a character-width at a time rather than wiped smoothly.
      return { ...REST, opacity: clamp(p * 20), revealX: Math.floor(e * 18) / 18 };
    case 'glitch': {
      const tick = Math.floor(p * 24);
      const on = p > 0.75 || noise(tick, 7) > 0.3;
      return {
        ...REST,
        opacity: on ? clamp(p * 4) : clamp(p * 4) * 0.3,
        dx: (noise(tick, 8) - 0.5) * 36 * (1 - e),
        slices: 1 - e,
      };
    }
    case 'heat':
      return {
        ...REST,
        opacity: clamp(p * 3),
        dim: Math.max(0, 1 - p * 2.5),
        // sin(π) is 6e-17, not 0 — so the end is pinned rather than computed.
        glow: p < 1 ? Math.sin(clamp((p - 0.15) / 0.85) * Math.PI) * 0.5 : 0,
      };
    case 'slash':
      return { ...REST, opacity: clamp(p * 8), slash: e };
  }
}

