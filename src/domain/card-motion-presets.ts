/**
 * The entrances and ambient effects a card can play, and the recipe behind each entrance.
 *
 * Split out of `card-motion.ts` when the second batch landed (TNG Staff, 29 Nov 2026: "more
 * styles for the card animations for each card type"), to keep both inside the ~300-line
 * convention (CLAUDE.md §9). `card-motion.ts` re-exports everything here, so callers still
 * need one import.
 *
 * **Every entrance works on every kind.** Each kind also has two **signature** entrances made
 * for it — a Domain Expansion for a character, a banner unfurling for a clan — which the panel
 * lists first. Signatures are a suggestion, not a lock: a clan can play a Blade cut if somebody
 * wants it to, and a saved style never becomes invalid by moving between kinds.
 *
 * Pure (CLAUDE.md §3).
 */

import type { CardKind } from './card-style';

export const MOTION_PRESETS = [
  'none',
  'reveal',
  'ink',
  'stamp',
  'surge',
  'focus',
  'cascade',
  'iris',
  'drop',
  'domain',
  'awaken',
  'unfurl',
  'seal',
  'dossier',
  'intercept',
  'forge',
  'slash',
] as const;
export type MotionPreset = (typeof MOTION_PRESETS)[number];

export const AMBIENTS = ['none', 'embers', 'shimmer', 'ash', 'aura', 'scanlines', 'crackle'] as const;
export type Ambient = (typeof AMBIENTS)[number];

export const MOTION_PRESET_LABELS: Record<MotionPreset, string> = {
  none: 'None',
  reveal: 'Reveal',
  ink: 'Ink',
  stamp: 'Stamp',
  surge: 'Surge',
  focus: 'Focus pull',
  cascade: 'Cascade',
  iris: 'Iris',
  drop: 'Drop',
  domain: 'Domain Expansion',
  awaken: 'Awakening',
  unfurl: 'Banner unfurl',
  seal: 'Seal press',
  dossier: 'Dossier',
  intercept: 'Intercept',
  forge: 'Forge',
  slash: 'Blade cut',
};

/** One line under the control, saying what the chosen entrance does. */
export const MOTION_PRESET_NOTES: Record<MotionPreset, string> = {
  none: 'The finished card from the first frame. Pair it with something that plays afterwards.',
  reveal: 'The picture settles into place, then the name and each block rise in.',
  ink: 'Brushed on: the picture top to bottom, the words left to right.',
  stamp: 'Pressed down hard, a seal at a time.',
  surge: 'Flares in with cursed energy, then settles.',
  focus: 'Everything starts out of focus and sharpens, like a lens pulling onto the subject.',
  cascade: 'Blocks slide in from alternate sides, one after another.',
  iris: 'Opens from the centre in a widening circle.',
  drop: 'Each part falls into place and lands with a bounce.',
  domain: 'A void closes over the card from the centre, then everything inside it snaps into being.',
  awaken: 'The picture blooms out of a blinding glow; the rest comes into focus around it.',
  unfurl: 'Unrolls from the top like a hanging banner, then the seal is pressed.',
  seal: 'The name and grade are stamped down at a slight turn, like a hanko.',
  dossier: 'Typed onto the page line by line, with the grade stamped at the end.',
  intercept: 'Breaks in like an intercepted signal: torn, offset, then locked.',
  forge: 'Comes out of the dark glowing hot, then cools to the finished card.',
  slash: 'Each part is cut in on a diagonal, a bright edge following the blade.',
};

export const AMBIENT_LABELS: Record<Ambient, string> = {
  none: 'Nothing',
  embers: 'Embers',
  shimmer: 'Shimmer',
  ash: 'Falling ash',
  aura: 'Cursed aura',
  scanlines: 'Scanlines',
  crackle: 'Crackle',
};

export const AMBIENT_NOTES: Record<Ambient, string> = {
  none: '',
  embers: 'Embers drift up behind the words once it arrives.',
  shimmer: 'A glint of light passes over every few seconds.',
  ash: 'Flakes of ash fall slowly behind the words.',
  aura: 'The edges pulse with the accent colour, like cursed energy leaking out.',
  scanlines: 'Faint scanlines roll down the card, with a flicker now and then.',
  crackle: 'Arcs of cursed energy snap across the card every so often.',
};

/** The two entrances made for each kind, listed first in its panel. */
export const SIGNATURE_PRESETS: Record<CardKind, readonly MotionPreset[]> = {
  character: ['domain', 'awaken'],
  clan: ['unfurl', 'seal'],
  mission: ['dossier', 'intercept'],
  'cursed-tool': ['forge', 'slash'],
};

/** Every other entrance — offered to every kind after its signatures. */
export function sharedPresets(kind: CardKind): readonly MotionPreset[] {
  return MOTION_PRESETS.filter((preset) => !SIGNATURE_PRESETS[kind].includes(preset));
}

/** How a layer arrives. Each is a curve over its track's progress, in `poseFor`. */
export type Effect =
  | 'fade'
  | 'rise'
  | 'zoom'
  | 'wipe-right'
  | 'wipe-down'
  | 'stamp'
  | 'flash'
  | 'focus'
  | 'bloom'
  | 'slide-left'
  | 'slide-right'
  | 'iris'
  | 'void'
  | 'drop'
  | 'unroll'
  | 'seal'
  | 'type'
  | 'glitch'
  | 'heat'
  | 'slash';

export type Step = readonly [start: number, duration: number, effect: Effect];

export interface Recipe {
  readonly ground: Step;
  readonly picture: Step;
  readonly title: Step;
  readonly chip: Step;
  /** The first block's start and duration, then the gap between one block and the next. */
  readonly blocks: readonly [start: number, duration: number, effect: Effect, stagger: number];
  readonly footer: Effect;
  /** Alternate the blocks' effect between `slide-left` and `slide-right`. */
  readonly alternate?: boolean;
}

export const RECIPES: Record<Exclude<MotionPreset, 'none'>, Recipe> = {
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
  focus: {
    ground: [0, 0.35, 'fade'],
    picture: [0.1, 1, 'focus'],
    title: [0.5, 0.6, 'focus'],
    chip: [0.9, 0.35, 'fade'],
    blocks: [0.95, 0.5, 'focus', 0.12],
    footer: 'focus',
  },
  cascade: {
    ground: [0, 0.3, 'fade'],
    picture: [0.1, 0.8, 'zoom'],
    title: [0.4, 0.5, 'slide-left'],
    chip: [0.7, 0.4, 'stamp'],
    blocks: [0.8, 0.5, 'slide-left', 0.1],
    footer: 'rise',
    alternate: true,
  },
  iris: {
    ground: [0, 0.7, 'iris'],
    picture: [0.15, 0.8, 'iris'],
    title: [0.6, 0.5, 'rise'],
    chip: [0.9, 0.4, 'stamp'],
    blocks: [0.95, 0.45, 'rise', 0.1],
    footer: 'fade',
  },
  drop: {
    ground: [0, 0.3, 'fade'],
    picture: [0.1, 0.7, 'drop'],
    title: [0.45, 0.6, 'drop'],
    chip: [0.8, 0.5, 'drop'],
    blocks: [0.85, 0.5, 'drop', 0.1],
    footer: 'drop',
  },
  domain: {
    ground: [0, 0.9, 'void'],
    picture: [0.6, 0.7, 'flash'],
    title: [1, 0.45, 'stamp'],
    chip: [1.25, 0.4, 'seal'],
    blocks: [1.3, 0.45, 'focus', 0.1],
    footer: 'fade',
  },
  awaken: {
    ground: [0, 0.4, 'fade'],
    picture: [0.1, 1.2, 'bloom'],
    title: [0.7, 0.55, 'flash'],
    chip: [1, 0.4, 'flash'],
    blocks: [1.05, 0.5, 'focus', 0.1],
    footer: 'focus',
  },
  unfurl: {
    ground: [0, 0.8, 'unroll'],
    picture: [0.15, 0.8, 'unroll'],
    title: [0.7, 0.5, 'rise'],
    chip: [0.95, 0.45, 'seal'],
    blocks: [1, 0.45, 'unroll', 0.12],
    footer: 'unroll',
  },
  seal: {
    ground: [0, 0.3, 'fade'],
    picture: [0.05, 0.5, 'fade'],
    title: [0.35, 0.5, 'seal'],
    chip: [0.7, 0.45, 'seal'],
    blocks: [0.8, 0.4, 'rise', 0.1],
    // Not `seal`: turning a full-width footer swings its ends off the card.
    footer: 'fade',
  },
  dossier: {
    ground: [0, 0.3, 'fade'],
    picture: [0.1, 0.6, 'focus'],
    title: [0.4, 0.7, 'type'],
    chip: [1, 0.35, 'stamp'],
    blocks: [1.05, 0.55, 'type', 0.16],
    footer: 'type',
  },
  intercept: {
    ground: [0, 0.5, 'glitch'],
    picture: [0.1, 0.8, 'glitch'],
    title: [0.5, 0.5, 'glitch'],
    chip: [0.85, 0.35, 'flash'],
    blocks: [0.85, 0.35, 'glitch', 0.09],
    footer: 'glitch',
  },
  forge: {
    ground: [0, 0.4, 'fade'],
    picture: [0.1, 1.1, 'heat'],
    title: [0.55, 0.7, 'heat'],
    chip: [0.95, 0.4, 'stamp'],
    blocks: [1, 0.5, 'heat', 0.1],
    footer: 'heat',
  },
  slash: {
    ground: [0, 0.3, 'fade'],
    picture: [0.1, 0.5, 'slash'],
    title: [0.4, 0.45, 'slash'],
    chip: [0.7, 0.35, 'stamp'],
    blocks: [0.7, 0.35, 'slash', 0.08],
    footer: 'slash',
  },
};
