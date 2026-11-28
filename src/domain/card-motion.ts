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
 * which is exactly the SVG the PNG export writes. `card-motion.test.ts` holds every preset to that, because a posting whose
 * last frame differs from its still would be two different cards.
 *
 * Pure (CLAUDE.md §3). Time is in seconds; distances are in card units, the same coordinates
 * the SVG is laid out in.
 */

export const MOTION_PRESETS = ['none', 'reveal', 'ink', 'stamp', 'surge'] as const;
export type MotionPreset = (typeof MOTION_PRESETS)[number];

export const MOTION_SPEEDS = ['slow', 'normal', 'quick'] as const;
export type MotionSpeed = (typeof MOTION_SPEEDS)[number];

export const AMBIENTS = ['none', 'embers', 'shimmer'] as const;
export type Ambient = (typeof AMBIENTS)[number];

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

export const MOTION_PRESET_LABELS: Record<MotionPreset, string> = {
  none: 'None',
  reveal: 'Reveal',
  ink: 'Ink',
  stamp: 'Stamp',
  surge: 'Surge',
};

/** One line under the control, saying what the chosen entrance does. */
export const MOTION_PRESET_NOTES: Record<MotionPreset, string> = {
  none: 'The finished card from the first frame. Pair it with embers or a shimmer.',
  reveal: 'The picture settles into place, then the name and each block rise in.',
  ink: 'Brushed on: the picture top to bottom, the words left to right.',
  stamp: 'Pressed down hard, a seal at a time.',
  surge: 'Flares in with cursed energy, then settles.',
};

export const MOTION_SPEED_LABELS: Record<MotionSpeed, string> = {
  slow: 'Slow',
  normal: 'Normal',
  quick: 'Quick',
};

export const AMBIENT_LABELS: Record<Ambient, string> = {
  none: 'Nothing',
  embers: 'Embers',
  shimmer: 'Shimmer',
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

export type Effect = 'fade' | 'rise' | 'zoom' | 'wipe-right' | 'wipe-down' | 'stamp' | 'flash';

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

type Step = readonly [start: number, duration: number, effect: Effect];

interface Recipe {
  readonly ground: Step;
  readonly picture: Step;
  readonly title: Step;
  readonly chip: Step;
  /** The first block's start and duration, then the gap between one block and the next. */
  readonly blocks: readonly [start: number, duration: number, effect: Effect, stagger: number];
  readonly footer: Effect;
}

const RECIPES: Record<Exclude<MotionPreset, 'none'>, Recipe> = {
  reveal: {
    ground: [0, 0.35, 'fade'],
    picture: [0.1, 0.9, 'zoom'],
    title: [0.45, 0.5, 'rise'],
    chip: [0.75, 0.4, 'stamp'],
    blocks: [0.85, 0.45, 'rise', 0.12],
    footer: 'fade',
  },
  ink: {
    ground: [0, 0.3, 'fade'],
    picture: [0.15, 0.8, 'wipe-down'],
    title: [0.55, 0.6, 'wipe-right'],
    chip: [0.95, 0.35, 'stamp'],
    blocks: [1, 0.5, 'wipe-right', 0.14],
    footer: 'wipe-right',
  },
  stamp: {
    ground: [0, 0.25, 'fade'],
    picture: [0.05, 0.4, 'fade'],
    title: [0.3, 0.35, 'stamp'],
    chip: [0.55, 0.35, 'stamp'],
    blocks: [0.7, 0.3, 'fade', 0.08],
    footer: 'fade',
  },
  surge: {
    ground: [0, 0.3, 'fade'],
    picture: [0.1, 0.9, 'flash'],
    title: [0.5, 0.6, 'flash'],
    chip: [0.9, 0.4, 'stamp'],
    blocks: [0.95, 0.45, 'rise', 0.1],
    footer: 'fade',
  },
};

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
  let blockIndex = 0;
  let lastBlockEnd = recipe.blocks[0];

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
        const [start, duration, effect, stagger] = recipe.blocks;
        const at = start + blockIndex * stagger;
        add(layer.id, [at, duration, effect]);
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

/** Where a layer is at one moment. The rest pose is `REST`. */
export interface Pose {
  readonly opacity: number;
  /** Offset from home, in card units. */
  readonly dx: number;
  readonly dy: number;
  /** About the layer's own centre. */
  readonly scale: number;
  /** How much is uncovered, 0–1, from the left and from the top. 1 is all of it. */
  readonly revealX: number;
  readonly revealY: number;
  /** Extra brightness for a flare, 0–1. */
  readonly glow: number;
}

export const REST: Pose = { opacity: 1, dx: 0, dy: 0, scale: 1, revealX: 1, revealY: 1, glow: 0 };
const HIDDEN: Pose = { ...REST, opacity: 0 };

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (p: number) => 1 - (1 - p) ** 3;
function easeOutBack(p: number): number {
  const c = 1.9;
  return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2;
}

function poseFor(effect: Effect, p: number): Pose {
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
      return { ...REST, opacity: clamp(p * 6), revealY: e };
    case 'stamp':
      return { ...REST, opacity: clamp(p * 3), scale: 1.7 - 0.7 * easeOutBack(p) };
    case 'flash':
      return { ...REST, opacity: clamp(p * 1.6), glow: (1 - e) * clamp(p * 4) };
  }
}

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

export interface Spark {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly alpha: number;
  /** Drawn in the brighter accent tone rather than the deeper one. */
  readonly bright: boolean;
}

/** A small deterministic hash in 0–1, so the same card always throws the same embers. */
function noise(index: number, salt: number): number {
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
