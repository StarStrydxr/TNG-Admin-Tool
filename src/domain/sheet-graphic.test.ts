/**
 * The full sheet as a graphic (TNG Staff, 29 Nov 2026), for characters and cursed tools.
 *
 * Held to the same rules as every card — token colours only, every `url(#…)` declared, balanced
 * groups, deterministic — in every style, on both kinds, with every frame. And to its own: it
 * grows with its content but stops at `MAX_HEIGHT`, a switched-off section is gone, and the GM's
 * notes never reach a picture.
 */

import { describe, expect, it } from 'vitest';

import { approximateMeasurer, defaultCardOptions, presetsForKind, type CardOptions } from './card';
import { CARD_FRAMES, DEFAULT_DECOR, type CardDecor } from './card-decor';
import { cardFileStem, renderCardDocument, sheetSectionsFor, type CardSubject } from './card-render';
import { documentSvg } from './card-document';
import { createCharacter, type Character } from './character';
import { parseEntity } from './entities-parse';
import { parseSettings } from './settings-parse';
import { CHARACTER_SECTIONS } from './sheet-character';
import { MAX_HEIGHT } from './sheet-layout';
import { DEFAULT_SHEET, SHEET_STYLES, parseSheetSettings, sheetFonts, type SheetStyleId } from './sheet-style';
import { buildThemeTokens, defaultSeed } from './theme';

const tokens = buildThemeTokens(defaultSeed());
const values = new Set(Object.values(tokens).map((value) => value.toLowerCase()));
const fonts = { display: 'sans-serif', body: 'sans-serif' };
const PORTRAIT = 'data:image/png;base64,iVBORw0KGgo=';

const walker: Character = {
  ...createCharacter({ id: 'c', kind: 'pc', now: '2026-11-29T00:00:00.000Z', grade: 'grade-1' }),
  name: 'Walker Masami',
  nicknames: 'The Lantern of Nakano',
  faction: 'Sorcerers',
  clan: 'Masami',
  cursedRating: '340',
  appearance: 'Tall and lean, with a white streak through black hair.',
  background: 'Born in London to a Masami clan exile. '.repeat(6),
  innateTechnique: {
    name: 'Lantern Ward',
    description: 'Anything his lantern light touches is marked.',
    extensions: ['Moth Lamp'],
    maximum: 'Hundred Lanterns',
    domainExpansion: 'Night Market of a Hundred Lights',
  },
  traits: [{ id: 't', name: 'Masami Bonus', effect: '+2 Classes Speed, −2 Classes Strength', notes: '' }],
  relationships: [{ id: 'r', name: 'Aiko Masami', relation: 'Cousin', notes: '' }],
  notes: 'GM ONLY: he is the clan heir',
};

const tool = parseEntity(
  {
    kind: 'cursed-tool',
    id: 't',
    name: 'Akashi',
    grade: 'special-grade',
    form: 'Uchigatana',
    properties: ['Cuts cursed energy as if it were flesh.'],
    drawback: 'Each draw costs one memory.',
    provenance: 'Recovered from Awazugahara.',
    notes: 'GM ONLY: it killed its first owner',
  },
  't',
) as CardSubject;

function sheetOptions(patch: Partial<CardOptions> = {}): CardOptions {
  return { ...defaultCardOptions('character'), presetId: 'sheet', ...patch };
}

function render(subject: CardSubject, style: SheetStyleId, decor: CardDecor = DEFAULT_DECOR, patch: Partial<CardOptions> = {}) {
  return renderCardDocument({
    subject,
    options: sheetOptions(patch),
    tokens,
    measure: approximateMeasurer(),
    portrait: PORTRAIT,
    fonts,
    fontFaceCss: '',
    decor,
    sheet: { style },
  });
}

const subjects: readonly [string, CardSubject][] = [
  ['character', walker],
  ['cursed tool', tool],
];

describe('the sheet, in every style', () => {
  it('paints only with theme token values and declares every id it points at', () => {
    for (const [name, subject] of subjects) {
      for (const style of SHEET_STYLES) {
        for (const frame of CARD_FRAMES) {
          const out = documentSvg(render(subject, style, { ...DEFAULT_DECOR, frame, pattern: 'screentone', picture: 'tinted' }));
          for (const match of out.matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)) {
            const colour = match[1]!.toLowerCase();
            if (colour === 'none' || colour.startsWith('url(') || colour === 'transparent') continue;
            expect(values, `${name}/${style}/${frame}: ${colour}`).toContain(colour);
          }
          const declared = new Set([...out.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
          for (const match of out.matchAll(/url\(#([^)]+)\)/g)) {
            expect(declared, `${name}/${style}: #${match[1]}`).toContain(match[1]!);
          }
          expect((out.match(/<g[\s>]/g) ?? []).length).toBe((out.match(/<\/g>/g) ?? []).length);
        }
      }
    }
  });

  // A picture has no spoiler tags (§9).
  it('never shows the GM notes', () => {
    for (const [, subject] of subjects) {
      for (const style of SHEET_STYLES) expect(documentSvg(render(subject, style))).not.toContain('GM ONLY');
    }
  });

  it('carries what the sheet says', () => {
    for (const style of SHEET_STYLES) {
      const out = documentSvg(render(walker, style));
      for (const text of ['Walker Masami', 'Lantern Ward', 'Masami Bonus', 'Aiko Masami', 'G1[C3]']) {
        expect(out, `${style}: ${text}`).toContain(text);
      }
    }
  });

  it('is deterministic', () => {
    for (const style of SHEET_STYLES) expect(documentSvg(render(walker, style))).toBe(documentSvg(render(walker, style)));
  });

  it('builds as layers, the sections as blocks, so it animates like a card', () => {
    for (const style of SHEET_STYLES) {
      const roles = render(walker, style).layers.map((layer) => layer.role);
      expect(roles[0]).toBe('ground');
      expect(roles).toContain('title');
      expect(roles.filter((role) => role === 'block').length).toBeGreaterThan(5);
      expect(roles).toContain('footer');
    }
  });
});

describe('the sheet’s size', () => {
  it('grows with what is on it', () => {
    const empty = createCharacter({ id: 'e', kind: 'pc', now: '', grade: 'grade-3', name: 'Nobody' });
    for (const style of SHEET_STYLES) {
      expect(render(walker, style).height, style).toBeGreaterThan(render(empty, style).height);
    }
  });

  it('stops at the cap, leaving out whole sections rather than running past it', () => {
    const huge: Character = {
      ...walker,
      missionHistory: Array.from({ length: 200 }, (_, i) => ({ id: `m${i}`, title: `Mission ${i}`, date: '', outcome: 'success' as const, mvp: false, cr: '', notes: '' })),
      relationships: Array.from({ length: 200 }, (_, i) => ({ id: `r${i}`, name: `Person ${i}`, relation: 'Friend', notes: 'Long notes. '.repeat(20) })),
      traits: Array.from({ length: 200 }, (_, i) => ({ id: `t${i}`, name: `Trait ${i}`, effect: 'Effect. '.repeat(30), notes: '' })),
    };
    for (const style of SHEET_STYLES) {
      const doc = render(huge, style);
      expect(doc.height, style).toBeLessThanOrEqual(MAX_HEIGHT);
      for (const match of documentSvg(doc).matchAll(/\sy="(-?[\d.]+)"/g)) {
        expect(Number(match[1]), style).toBeLessThanOrEqual(doc.height);
      }
    }
  });

  it('is an even number of units tall, so a 1× raster has whole pixels', () => {
    for (const style of SHEET_STYLES) expect(render(walker, style).height % 2).toBe(0);
  });
});

describe('switching sections off', () => {
  it('leaves a hidden section out', () => {
    const out = documentSvg(render(walker, 'minimal', DEFAULT_DECOR, { hidden: ['relationships', 'technique'] }));
    expect(out).not.toContain('Aiko Masami');
    expect(out).not.toContain('Lantern Ward');
    expect(out).toContain('Masami Bonus');
  });

  it('can drop the picture and the facts row', () => {
    for (const style of SHEET_STYLES) {
      const out = documentSvg(render(walker, style, DEFAULT_DECOR, { hidden: ['portrait', 'facts'] }));
      expect(out, style).not.toContain('<image');
      expect(out, style).not.toContain('Sorcerers');
    }
  });

  it('offers a toggle for every section a sheet can draw', () => {
    expect(sheetSectionsFor('character')).toBe(CHARACTER_SECTIONS);
    expect(sheetSectionsFor('cursed-tool').map((s) => s.id)).toContain('properties');
    expect(sheetSectionsFor('clan')).toEqual([]);
  });
});

describe('sheet settings', () => {
  it('is offered to characters and cursed tools only', () => {
    expect(presetsForKind('character').map((p) => p.id)).toContain('sheet');
    expect(presetsForKind('cursed-tool').map((p) => p.id)).toContain('sheet');
    expect(presetsForKind('clan').map((p) => p.id)).not.toContain('sheet');
    expect(presetsForKind('mission').map((p) => p.id)).not.toContain('sheet');
  });

  it('defaults, and falls back on a style it does not know', () => {
    expect(parseSheetSettings(undefined)).toEqual(DEFAULT_SHEET);
    expect(parseSheetSettings({ style: 'vaporwave' })).toEqual(DEFAULT_SHEET);
    expect(parseSheetSettings({ style: 'manga' }).style).toBe('manga');
    expect(parseSettings({}).cardStyles.character.sheet).toEqual(DEFAULT_SHEET);
  });

  it('names the file by style, so two styles do not overwrite each other', () => {
    const options = sheetOptions();
    expect(cardFileStem(walker, options, { style: 'dossier' })).toBe('walker-masami-sheet-dossier');
    expect(cardFileStem(walker, options, { style: 'manga' })).toBe('walker-masami-sheet-manga');
  });

  it('measures in the face it draws in', () => {
    expect(sheetFonts('terminal', fonts).body).toContain('monospace');
    expect(sheetFonts('dossier', fonts).body).toContain('Courier');
    expect(sheetFonts('registry', fonts)).toBe(fonts);
  });
});

describe('pair values', () => {
  it('break after a hyphen rather than mid-word, and lose nothing when they fit', () => {
    const narrow = documentSvg(render({ ...walker, nationality: 'Japanese-British' }, 'registry'));
    expect(narrow).not.toContain('\u0001');
    const wide = documentSvg(render({ ...walker, nationality: 'Japanese-British' }, 'minimal'));
    expect(wide).toContain('Japanese-British');
  });
});
