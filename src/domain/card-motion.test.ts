/**
 * The second batch of motion (TNG Staff, 29 Nov 2026): twelve entrances, four ambients, and two
 * signature entrances for each kind.
 *
 * `card-look.test.ts` already holds every entrance in `MOTION_PRESETS` to coming to rest on the
 * still card; these add what the new ones bring — every curve ending exactly at rest, the long
 * stacks of a full sheet not keeping anyone waiting, and the ambients being deterministic and
 * staying on the card.
 */

import { describe, expect, it } from 'vitest';

import { CARD_KINDS } from './card-style';
import {
  AMBIENTS,
  DEFAULT_MOTION,
  MOTION_PRESETS,
  REST,
  SIGNATURE_PRESETS,
  ashAt,
  auraAt,
  buildTimeline,
  crackleAt,
  parseMotion,
  poseAt,
  scanlinesAt,
  sharedPresets,
  type LayerRef,
} from './card-motion';
import { RECIPES, type Effect } from './card-motion-presets';
import { poseFor } from './card-pose';

const EFFECTS: readonly Effect[] = [
  'fade', 'rise', 'zoom', 'wipe-right', 'wipe-down', 'stamp', 'flash', 'focus', 'bloom', 'slide-left',
  'slide-right', 'iris', 'void', 'drop', 'unroll', 'seal', 'type', 'glitch', 'heat', 'slash',
];

function stack(blocks: number): readonly LayerRef[] {
  return [
    { id: 'ground', role: 'ground' },
    { id: 'picture', role: 'picture' },
    { id: 'title', role: 'title' },
    ...Array.from({ length: blocks }, (_, i) => ({ id: `block-${i + 1}`, role: 'block' as const })),
    { id: 'footer', role: 'footer' },
  ];
}

describe('the entrances', () => {
  // `poseAt` returns REST itself once a track ends, so a curve that stopped short of it would
  // jump on the frame after its last.
  it('ends every curve exactly at rest', () => {
    // `-0` and `0` draw the same; `toEqual` tells them apart, so they are folded together first.
    const plain = (pose: object) => Object.fromEntries(Object.entries(pose).map(([k, v]) => [k, v === 0 ? 0 : v]));
    for (const effect of EFFECTS) expect(plain(poseFor(effect, 1)), effect).toEqual(plain(REST));
  });

  it('gives every curve sane values on the way', () => {
    for (const effect of EFFECTS) {
      for (let p = 0; p <= 1; p += 0.05) {
        const pose = poseFor(effect, p);
        for (const key of ['opacity', 'revealX', 'revealY', 'iris', 'slash', 'dim', 'slices'] as const) {
          expect(pose[key], `${effect}@${p}.${key}`).toBeGreaterThanOrEqual(0);
          expect(pose[key], `${effect}@${p}.${key}`).toBeLessThanOrEqual(1);
        }
        expect(Number.isFinite(pose.blur + pose.rotate + pose.dx + pose.dy + pose.scale)).toBe(true);
      }
    }
  });

  it('has a recipe for every entrance but none', () => {
    for (const preset of MOTION_PRESETS) {
      if (preset !== 'none') expect(RECIPES[preset], preset).toBeTruthy();
    }
  });

  it('gives each kind two signatures, and offers it everything else after them', () => {
    for (const kind of CARD_KINDS) {
      expect(SIGNATURE_PRESETS[kind]).toHaveLength(2);
      const all = [...SIGNATURE_PRESETS[kind], ...sharedPresets(kind)];
      expect(new Set(all).size).toBe(MOTION_PRESETS.length);
    }
  });

  it('alternates the sides a cascade comes in from', () => {
    const timeline = buildTimeline(stack(4), { ...DEFAULT_MOTION, preset: 'cascade' });
    const effects = timeline.tracks.filter((t) => t.layer.startsWith('block')).map((t) => t.effect);
    expect(effects).toEqual(['slide-left', 'slide-right', 'slide-left', 'slide-right']);
  });

  // A full sheet has twenty blocks; at a card's stagger that was a three-second wait.
  it('keeps a long stack of blocks from dragging', () => {
    for (const preset of MOTION_PRESETS) {
      const short = buildTimeline(stack(4), { ...DEFAULT_MOTION, preset });
      const long = buildTimeline(stack(24), { ...DEFAULT_MOTION, preset });
      expect(long.intro - short.intro, preset).toBeLessThan(2.4);
    }
  });

  it('still brings the sheet to rest on the still', () => {
    const layers = stack(20);
    for (const preset of MOTION_PRESETS) {
      const timeline = buildTimeline(layers, { ...DEFAULT_MOTION, preset, speed: 'slow' });
      for (const layer of layers) expect(poseAt(timeline, layer.id, timeline.intro)).toEqual(REST);
    }
  });
});

describe('the ambients', () => {
  it('reads every one from settings, and drops one it does not know', () => {
    for (const ambient of AMBIENTS) expect(parseMotion({ ambient }).ambient).toBe(ambient);
    expect(parseMotion({ ambient: 'confetti' }).ambient).toBe(DEFAULT_MOTION.ambient);
  });

  it('drops the same ash at the same moment, and keeps it on the card', () => {
    expect(ashAt(2.1, 1000, 1400)).toEqual(ashAt(2.1, 1000, 1400));
    for (const flake of ashAt(3.3, 1000, 1400)) {
      expect(flake.y).toBeGreaterThanOrEqual(-20);
      expect(flake.y).toBeLessThanOrEqual(1420);
      expect(flake.alpha).toBeGreaterThanOrEqual(0);
      expect(flake.alpha).toBeLessThanOrEqual(1);
    }
  });

  it('breathes the aura between its bounds', () => {
    for (let t = 0; t < 5; t += 0.05) {
      expect(auraAt(t)).toBeGreaterThanOrEqual(0.35);
      expect(auraAt(t)).toBeLessThanOrEqual(1.0001);
    }
  });

  it('holds the scanlines still and rolls only the bar', () => {
    expect(scanlinesAt(0).offset).toBe(0);
    expect(scanlinesAt(1.7).offset).toBe(0);
    expect(scanlinesAt(1).bar).not.toBe(scanlinesAt(2).bar);
  });

  it('crackles now and then, not all the time, and starts on the edge', () => {
    let lit = 0;
    const steps = 400;
    for (let i = 0; i < steps; i += 1) {
      const bolts = crackleAt(i * 0.05, 1000, 1400);
      if (bolts.length === 0) continue;
      lit += 1;
      const [x, y] = bolts[0]!.points[0]!;
      expect(x === 0 || y === 0 || x === 1000 || y === 1400).toBe(true);
    }
    expect(lit).toBeGreaterThan(0);
    expect(lit / steps).toBeLessThan(0.3);
  });
});
