/**
 * How a card animates: which parts arrive when, and how they move.
 *
 * Asked for by TNG Staff, 28 Nov 2026 — animated character, clan and mission cards, "so our
 * mission posts look a bit more snazzy". A card is drawn as a stack of **layers** (the ground,
 * the picture, the title, the grade chip, each block, the footer — see `card-blocks.ts`), and an
 * animation is nothing more than a pose for each layer at each moment: how visible, how far
 * from home, how large, how much of it is uncovered. This module decides those poses. It draws
 * nothing; `services/card-animate.ts` paints the layers it is told to, and the same function
 * drives the in-app preview, the GIF and the video, so the three cannot disagree.
 *
 * ⚠️ **Every animation comes to rest on the still card.** Whatever the entrance, once it has
 * played every layer is at rest — no offset, full opacity, nothing clipped — for the whole hold,
 * which is exactly the SVG the PNG export writes. `card-look.test.ts` holds every preset to
 * that, because a posting whose last frame differs from its still would be two different cards.
 *
 * Pure (CLAUDE.md §3). Time is in seconds; distances are in card units, the same coordinates
 * the SVG is laid out in.
 */

export {
  AMBIENTS,
  AMBIENT_LABELS,
  AMBIENT_NOTES,
  MOTION_PRESETS,
  MOTION_PRESET_LABELS,
  MOTION_PRESET_NOTES,
  SIGNATURE_PRESETS,
  sharedPresets,
  type Ambient,
  type Effect,
  type MotionPreset,
} from './card-motion-presets';
export * from './card-ambient';

import { poseFor, REST, type Pose } from './card-pose';

export { REST, type Pose } from './card-pose';
import {
  AMBIENTS,
  MOTION_PRESETS,
  RECIPES,
  type Ambient,
  type Effect,
  type MotionPreset,
  type Step,
} from './card-motion-presets';

export const MOTION_SPEEDS = ['slow', 'normal', 'quick'] as const;
export type MotionSpeed = (typeof MOTION_SPEEDS)[number];

export interface CardMotion {
  readonly preset: MotionPreset;
  readonly speed: MotionSpeed;
  /** Something that keeps moving once the card has arrived. */
  readonly ambient: Ambient;
  /** Seconds the finished card stays up before the animation ends or loops. */
  readonly hold: number;
  /**
   * Loop rather than play once. A looping animation fades back out to the bare background at
   * the end, so its last frame meets its first and the seam does not show.
   */
  readonly loop: boolean;
}

export const DEFAULT_MOTION: CardMotion = {
  preset: 'reveal',
  speed: 'normal',
  ambient: 'none',
  hold: 2.5,
  loop: false,
};

export const HOLD_MIN = 1;
export const HOLD_MAX = 8;

export const MOTION_SPEED_LABELS: Record<MotionSpeed, string> = {
  slow: 'Slow',
  normal: 'Normal',
  quick: 'Quick',
};

function oneOf<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (list as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

/** Additive, like every settings field: absent means the default. */
export function parseMotion(value: unknown): CardMotion {
  const raw = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const hold = typeof raw['hold'] === 'number' && Number.isFinite(raw['hold']) ? raw['hold'] : NaN;
  return {
    preset: oneOf(MOTION_PRESETS, raw['preset'], DEFAULT_MOTION.preset),
    speed: oneOf(MOTION_SPEEDS, raw['speed'], DEFAULT_MOTION.speed),
    ambient: oneOf(AMBIENTS, raw['ambient'], DEFAULT_MOTION.ambient),
    hold: Number.isNaN(hold) ? DEFAULT_MOTION.hold : Math.min(HOLD_MAX, Math.max(HOLD_MIN, hold)),
    loop: typeof raw['loop'] === 'boolean' ? raw['loop'] : DEFAULT_MOTION.loop,
  };
}

/** What a layer is, which decides how it moves. */
export type LayerRole = 'ground' | 'picture' | 'title' | 'chip' | 'block' | 'footer' | 'trim';

export interface LayerRef {
  readonly id: string;
  readonly role: LayerRole;
}

export interface Track {
  readonly layer: string;
  readonly start: number;
  readonly duration: number;
  readonly effect: Effect;
}

export interface Timeline {
  readonly tracks: readonly Track[];
  /** When the last layer comes to rest. */
  readonly intro: number;
  readonly hold: number;
  /** The fade back to the bare background that closes a loop. Zero when not looping. */
  readonly outro: number;
  readonly total: number;
  readonly loop: boolean;
}

const SPEED: Record<MotionSpeed, number> = { slow: 1.45, normal: 1, quick: 0.65 };
const OUTRO = 0.5;

/**
 * The longest the blocks may take to arrive between them, in seconds at normal speed.
 *
 * A card has three or four blocks; a full sheet can have twenty (29 Nov 2026). At the recipes'
 * own stagger that is a three-second wait before the footer, so a long stack is staggered more
 * tightly instead — it still builds top to bottom, it just does not keep anyone waiting.
 */
const BLOCK_WINDOW = 2.2;

/**
 * The schedule for a card's layers.
 *
 * Blocks arrive one after another in the order they stack, so a card reads top to bottom as it
 * builds. The footer comes last, whatever its position in the list.
 */
export function buildTimeline(layers: readonly LayerRef[], motion: CardMotion): Timeline {
  const outro = motion.loop ? OUTRO : 0;

  if (motion.preset === 'none') {
    return { tracks: [], intro: 0, hold: motion.hold, outro, total: motion.hold + outro, loop: motion.loop };
  }

  const recipe = RECIPES[motion.preset];
  const k = SPEED[motion.speed];
  const tracks: Track[] = [];
  const blockCount = layers.filter((layer) => layer.role === 'block').length;
  const [blockStart, blockDuration, blockEffect, recipeStagger] = recipe.blocks;
  const stagger = Math.min(recipeStagger, BLOCK_WINDOW / Math.max(1, blockCount));
  let blockIndex = 0;
  let lastBlockEnd = blockStart;

  const add = (layer: string, [start, duration, effect]: Step) =>
    tracks.push({ layer, start: start * k, duration: duration * k, effect });

  for (const layer of layers) {
    switch (layer.role) {
      case 'ground':
      case 'trim': // the frame's trim sits on top, but arrives with the frame
        add(layer.id, recipe.ground);
        break;
      case 'picture':
        add(layer.id, recipe.picture);
        break;
      case 'title':
        add(layer.id, recipe.title);
        break;
      case 'chip':
        add(layer.id, recipe.chip);
        break;
      case 'block': {
        const at = blockStart + blockIndex * stagger;
        const effect: Effect =
          recipe.alternate && blockIndex % 2 === 1 ? 'slide-right' : blockEffect;
        add(layer.id, [at, blockDuration, effect]);
        lastBlockEnd = Math.max(lastBlockEnd, at + stagger);
        blockIndex += 1;
        break;
      }
      case 'footer':
        break;
    }
  }

  // The footer waits for the blocks, wherever it sits in the layer order.
  for (const layer of layers) {
    if (layer.role === 'footer') add(layer.id, [lastBlockEnd + 0.1, 0.4, recipe.footer]);
  }

  const intro = tracks.reduce((end, track) => Math.max(end, track.start + track.duration), 0);
  return {
    tracks,
    intro,
    hold: motion.hold,
    outro,
    total: intro + motion.hold + outro,
    loop: motion.loop,
  };
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const HIDDEN: Pose = { ...REST, opacity: 0 };

/** How far through the closing fade of a loop `t` is: 0 before it, 1 at the very end. */
function outroProgress(timeline: Timeline, t: number): number {
  if (!timeline.loop || timeline.outro === 0) return 0;
  return clamp((t - (timeline.intro + timeline.hold)) / timeline.outro);
}

/**
 * A layer's pose at `t`.
 *
 * A layer with no track — every layer, when the preset is `none` — is simply at rest. Before its
 * track starts a layer is hidden; after it ends, at rest.
 */
export function poseAt(timeline: Timeline, layer: string, t: number): Pose {
  const track = timeline.tracks.find((candidate) => candidate.layer === layer);
  let pose: Pose;
  if (!track) pose = REST;
  else if (t < track.start) pose = HIDDEN;
  else if (t >= track.start + track.duration) pose = REST;
  else pose = poseFor(track.effect, (t - track.start) / track.duration);

  const out = outroProgress(timeline, t);
  return out > 0 ? { ...pose, opacity: pose.opacity * (1 - easeOut(out)) } : pose;
}

/**
 * How strongly the ambient effect is showing, 0–1. It comes up as the card arrives, so embers do
 * not drift over an empty background, and goes with the card when a loop closes.
 */
export function ambientLevel(timeline: Timeline, t: number): number {
  const rise = timeline.intro > 0 ? clamp(t / (timeline.intro * 0.6)) : 1;
  return rise * (1 - easeOut(outroProgress(timeline, t)));
}

/** Frames per second for each animated format. A GIF's delay is in hundredths, so 20 is exact. */
export const GIF_FPS = 20;
export const VIDEO_FPS = 30;

/**
 * The moments to draw. Played once, the last is the final still. Looping, the last is left out:
 * it would be the bare background again, and drawing it as well as the first frame shows as a
 * stutter at the seam.
 */
export function frameTimes(timeline: Timeline, fps: number): readonly number[] {
  const count = Math.max(1, Math.round(timeline.total * fps));
  const frames = Array.from({ length: count + 1 }, (_, index) => Math.min(timeline.total, index / fps));
  return timeline.loop ? frames.slice(0, -1) : frames;
}
