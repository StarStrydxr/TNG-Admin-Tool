/**
 * The card's new dress and motion (TNG Staff, 28 Nov 2026).
 *
 * Three things are worth holding hardest. That the default look is the card as it was, so
 * nothing already posted changes. That every animation comes to rest on exactly the still card,
 * so a GIF and a PNG of the same thing agree. And that the new decoration still paints only
 * with theme tokens and declares every id it points at — the two rules every card already obeys.
 */

import { describe, expect, it } from 'vitest';

import { approximateMeasurer, defaultCardOptions, presetsForKind } from './card';
import { CARD_FRAMES, CARD_PATTERNS, CARD_PICTURES, DEFAULT_DECOR, parseDecor } from './card-decor';
import { documentSvg } from './card-document';
import {
  DEFAULT_MOTION,
  HOLD_MAX,
  MOTION_PRESETS,
  REST,
  ambientLevel,
  buildTimeline,
  embersAt,
  frameTimes,
  parseMotion,
  poseAt,
  shimmerAt,
  type CardMotion,
} from './card-motion';
import { cardKindOf, renderCard, renderCardDocument, type CardSubject } from './card-render';
import { createCharacter } from './character';
import { parseEntity } from './entities-parse';
import { parseSettings } from './settings-parse';
import { buildThemeTokens, defaultSeed } from './theme';

const tokens = buildThemeTokens(defaultSeed());
const values = new Set(Object.values(tokens).map((value) => value.toLowerCase()));
const fonts = { display: 'sans-serif', body: 'sans-serif' };
const PORTRAIT = 'data:image/png;base64,iVBORw0KGgo=';

const character = {
  ...createCharacter({ id: 'c', kind: 'pc', now: '2026-11-28T00:00:00.000Z', grade: 'grade-1' }),
  name: 'Walker Masami',
  affiliation: 'Jujutsu Academy',
  cursedRating: '340',
};

function subjects(): readonly CardSubject[] {
  const clan = parseEntity({ kind: 'clan', id: 'k', name: 'Masami', motto: 'Faith first.' }, 'k');
  const mission = parseEntity(
    { kind: 'mission', id: 'm', name: 'The Shibuya Line', objectives: ['Clear the platform'], hosts: ['@host'] },
    'm',
  );
  return [character, clan, mission] as readonly CardSubject[];
}

function render(subject: CardSubject, decor = DEFAULT_DECOR, presetId = 'card' as const) {
  return renderCard({
    subject,
    options: { ...defaultCardOptions(cardKindOf(subject)), presetId },
    tokens,
    measure: approximateMeasurer(),
    portrait: PORTRAIT,
    fonts,
    fontFaceCss: '',
    decor,
  });
}

describe('the look', () => {
  it('defaults to the card as it already was', () => {
    expect(parseDecor(undefined)).toEqual(DEFAULT_DECOR);
    expect(DEFAULT_DECOR).toEqual({ frame: 'panel', pattern: 'none', picture: 'natural' });
    expect(parseSettings({}).cardStyles.character.decor).toEqual(DEFAULT_DECOR);
  });

  it('falls back on anything it does not recognise', () => {
    expect(parseDecor({ frame: 'gold', pattern: 7, picture: 'ink' })).toEqual({
      ...DEFAULT_DECOR,
      picture: 'ink',
    });
  });

  const every = CARD_FRAMES.flatMap((frame) =>
    CARD_PATTERNS.flatMap((pattern) => CARD_PICTURES.map((picture) => ({ frame, pattern, picture }))),
  );

  // §9, for everything this added: speed lines, screentone, brackets, the tint.
  it('paints only with theme tokens, whatever the combination', () => {
    for (const subject of subjects()) {
      for (const decor of every) {
        const out = render(subject, decor);
        for (const match of out.matchAll(/(?:fill|stroke|stop-color|flood-color)="([^"]+)"/g)) {
          const colour = match[1]!.toLowerCase();
          if (colour === 'none' || colour.startsWith('url(')) continue;
          expect(values, `${JSON.stringify(decor)}: ${colour}`).toContain(colour);
        }
      }
    }
  });

  it('declares every id it points at, whatever the combination', () => {
    for (const subject of subjects()) {
      for (const decor of every) {
        for (const preset of presetsForKind(cardKindOf(subject))) {
          const out = render(subject, decor, preset.id as 'card');
          const declared = new Set([...out.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
          for (const match of out.matchAll(/url\(#([^)]+)\)/g)) {
            expect(declared, `${JSON.stringify(decor)}: #${match[1]}`).toContain(match[1]);
          }
        }
      }
    }
  });

  it('is deterministic', () => {
    const decor = { frame: 'talisman', pattern: 'focus', picture: 'tinted' } as const;
    expect(render(character, decor)).toBe(render(character, decor));
  });
});

describe('the layers', () => {
  it('splits a card into ground, picture, title, chip, blocks and footer', () => {
    const doc = renderCardDocument({
      subject: character,
      options: defaultCardOptions('character'),
      tokens,
      measure: approximateMeasurer(),
      portrait: PORTRAIT,
      fonts,
      fontFaceCss: '',
    });
    const roles = doc.layers.map((layer) => layer.role);
    expect(roles[0]).toBe('ground');
    expect(roles).toContain('picture');
    expect(roles).toContain('title');
    expect(roles).toContain('chip');
    expect(roles).toContain('block');
    expect(roles[roles.length - 1]).toBe('footer');
    expect(new Set(doc.layers.map((layer) => layer.id)).size).toBe(doc.layers.length);
  });

  // ⚠️ The trim was once part of the ground, and the picture covered its top edge (28 Nov 2026).
  it('lays the frame trim over everything else, for every kind', () => {
    for (const subject of subjects()) {
      for (const frame of ['double', 'talisman'] as const) {
        const doc = renderCardDocument({
          subject,
          options: defaultCardOptions(cardKindOf(subject)),
          tokens,
          measure: approximateMeasurer(),
          portrait: PORTRAIT,
          fonts,
          fontFaceCss: '',
          decor: { ...DEFAULT_DECOR, frame },
        });
        expect(doc.layers[doc.layers.length - 1]!.role).toBe('trim');
      }
    }
  });

  // ⚠️ A layer rendered on its own still needs the panel clip it references.
  it('carries every definition into a single layer', () => {
    const doc = renderCardDocument({
      subject: character,
      options: defaultCardOptions('character'),
      tokens,
      measure: approximateMeasurer(),
      portrait: PORTRAIT,
      fonts,
      fontFaceCss: '',
    });
    for (const layer of doc.layers) {
      const out = documentSvg(doc, layer.id);
      const declared = new Set([...out.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
      for (const match of out.matchAll(/url\(#([^)]+)\)/g)) expect(declared).toContain(match[1]);
    }
  });
});

describe('the motion', () => {
  const layers = [
    { id: 'ground', role: 'ground' },
    { id: 'picture', role: 'picture' },
    { id: 'title', role: 'title' },
    { id: 'chip', role: 'chip' },
    { id: 'block-1', role: 'block' },
    { id: 'block-2', role: 'block' },
    { id: 'footer', role: 'footer' },
  ] as const;
  const motion = (patch: Partial<CardMotion> = {}): CardMotion => ({ ...DEFAULT_MOTION, ...patch });

  // The rule that matters: whatever the entrance, the held frame is the still card.
  it('comes to rest on exactly the still card, for every entrance', () => {
    for (const preset of MOTION_PRESETS) {
      for (const speed of ['slow', 'normal', 'quick'] as const) {
        const timeline = buildTimeline(layers, motion({ preset, speed }));
        for (const layer of layers) {
          expect(poseAt(timeline, layer.id, timeline.intro), `${preset}/${layer.id}`).toEqual(REST);
          expect(poseAt(timeline, layer.id, timeline.intro + timeline.hold - 0.01)).toEqual(REST);
        }
      }
    }
  });

  it('starts from nothing, so the card builds rather than flickers', () => {
    const timeline = buildTimeline(layers, motion());
    for (const layer of layers) expect(poseAt(timeline, layer.id, 0).opacity).toBe(0);
  });

  it('with no entrance, is the still card throughout', () => {
    const timeline = buildTimeline(layers, motion({ preset: 'none' }));
    expect(timeline.intro).toBe(0);
    for (const layer of layers) expect(poseAt(timeline, layer.id, 0)).toEqual(REST);
  });

  it('builds the blocks top to bottom, and the footer last', () => {
    const timeline = buildTimeline(layers, motion());
    const start = (id: string) => timeline.tracks.find((track) => track.layer === id)!.start;
    expect(start('block-1')).toBeLessThan(start('block-2'));
    expect(start('footer')).toBeGreaterThan(start('block-2'));
  });

  // A loop fades back to the bare background so its last frame meets its first.
  it('closes a loop on the frame it opened with', () => {
    const timeline = buildTimeline(layers, motion({ loop: true }));
    for (const layer of layers) {
      expect(poseAt(timeline, layer.id, timeline.total).opacity).toBeCloseTo(0, 5);
    }
    expect(ambientLevel(timeline, timeline.total)).toBeCloseTo(0, 5);
  });

  it('does not repeat the seam frame when looping', () => {
    const once = buildTimeline(layers, motion());
    const looped = buildTimeline(layers, motion({ loop: true }));
    expect(frameTimes(once, 20).at(-1)).toBe(once.total);
    expect(frameTimes(looped, 20).at(-1)).toBeLessThan(looped.total);
  });

  it('is slower when asked, and quicker when asked', () => {
    const slow = buildTimeline(layers, motion({ speed: 'slow' })).intro;
    const normal = buildTimeline(layers, motion()).intro;
    const quick = buildTimeline(layers, motion({ speed: 'quick' })).intro;
    expect(slow).toBeGreaterThan(normal);
    expect(quick).toBeLessThan(normal);
  });

  // Every GIF frame is a picture someone uploads; keep the longest one sensible.
  it('stays short enough to post', () => {
    for (const preset of MOTION_PRESETS) {
      const timeline = buildTimeline(layers, motion({ preset, speed: 'slow', hold: HOLD_MAX, loop: true }));
      expect(timeline.total).toBeLessThan(12);
    }
  });

  it('clamps and defaults what it reads from settings', () => {
    expect(parseMotion(undefined)).toEqual(DEFAULT_MOTION);
    expect(parseMotion({ hold: 99 }).hold).toBe(HOLD_MAX);
    expect(parseMotion({ preset: 'explode' }).preset).toBe(DEFAULT_MOTION.preset);
    expect(parseSettings({}).cardStyles.mission.motion).toEqual(DEFAULT_MOTION);
  });
});

describe('the ambient effects', () => {
  it('throws the same embers for the same moment', () => {
    expect(embersAt(1.3, 1000, 1400)).toEqual(embersAt(1.3, 1000, 1400));
    expect(embersAt(1.3, 1000, 1400)).not.toEqual(embersAt(1.4, 1000, 1400));
  });

  it('keeps every ember visible-or-not and on the card', () => {
    for (const t of [0, 0.7, 2.2, 5.9]) {
      for (const spark of embersAt(t, 1000, 1400)) {
        expect(spark.alpha).toBeGreaterThanOrEqual(0);
        expect(spark.alpha).toBeLessThanOrEqual(1);
        expect(spark.y).toBeLessThanOrEqual(1400 * 1.02);
      }
    }
  });

  it('glints, then rests', () => {
    expect(shimmerAt(0)).toBe(0);
    expect(shimmerAt(2)).toBeNull();
  });
});
