/**
 * Card templates for factions and clans (TNG Staff, 29 Nov 2026).
 *
 * Held to the theme presets' own bar (AAA body text), to matching the way a GM types a faction,
 * to a clan beating a faction, and to surviving config.json — edits kept, new built-ins added,
 * junk dropped.
 */

import { describe, expect, it } from 'vitest';

import { approximateMeasurer, defaultBlocks, defaultCardOptions, presetsForKind } from './card';
import { cardKindOf, renderCard, templateKeys, type CardSubject } from './card-render';
import { cardFontStacks, cardTokens, defaultCardStyle } from './card-style';
import { createCharacter } from './character';
import { parseEntity } from './entities-parse';
import {
  TEMPLATE_AUTO,
  TEMPLATE_NONE,
  builtInTemplates,
  duplicateTemplate,
  matchTemplate,
  nameKey,
  newTemplate,
  parseCardTemplates,
  resolveTemplate,
  shippedTemplate,
  templateStyle,
  type CardTemplate,
} from './card-template';
import { isFontChoice } from './fonts';
import { parseSettings } from './settings-parse';
import { checkThemeContrast, defaultSeed } from './theme';

const shipped = builtInTemplates();
const byId = (id: string) => shipped.find((template) => template.id === id)!;

describe('the shipped templates', () => {
  it('covers every known faction and the seeded clan', () => {
    const factions = shipped.flatMap((template) => template.factions).map(nameKey);
    for (const faction of ['Sorcerers', 'Curse Users', 'Curses', 'UN-PACT', 'Deltaforce', 'Neutral', 'Rebels']) {
      expect(factions, faction).toContain(nameKey(faction));
    }
    expect(byId('tpl-masami').clans).toContain('Masami');
  });

  // The same bar every theme preset meets: a template with a story is no excuse for one that
  // cannot be read.
  it('keeps body text at AAA on every one', () => {
    for (const template of shipped) {
      for (const check of checkThemeContrast(template.seed).filter((c) => c.label.startsWith('Body text'))) {
        expect(check.ratio, `${template.name}: ${check.label}`).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it('uses built-in faces, so nothing depends on what is installed', () => {
    for (const template of shipped) {
      expect(isFontChoice(template.fonts.display), template.name).toBe(true);
      expect(isFontChoice(template.fonts.body), template.name).toBe(true);
    }
  });

  it('has unique ids, all marked as shipped and switched on', () => {
    expect(new Set(shipped.map((t) => t.id)).size).toBe(shipped.length);
    for (const template of shipped) {
      expect(template.builtIn).toBe(true);
      expect(template.enabled).toBe(true);
    }
  });
});

describe('matching a record', () => {
  it('ignores case, punctuation and a trailing Clan', () => {
    expect(nameKey('UN-PACT')).toBe(nameKey('un pact'));
    expect(nameKey('Masami Clan')).toBe(nameKey('masami'));
    expect(nameKey('The Masami Clan')).toBe('masami');
    expect(nameKey('Clan Masami')).toBe('masami');
  });

  it('finds the faction', () => {
    expect(matchTemplate(shipped, { clans: [], factions: ['unpact'] })?.template.id).toBe('tpl-un-pact');
    expect(matchTemplate(shipped, { clans: [], factions: ['', 'Jujutsu Academy'] })?.template.id).toBe('tpl-sorcerers');
  });

  it('prefers the clan to the faction', () => {
    const match = matchTemplate(shipped, { clans: ['Masami Clan'], factions: ['Sorcerers'] });
    expect(match?.template.id).toBe('tpl-masami');
    expect(match?.via).toBe('clan');
    expect(match?.value).toBe('Masami Clan');
  });

  it('skips a template that is switched off', () => {
    const off = shipped.map((t) => (t.id === 'tpl-masami' ? { ...t, enabled: false } : t));
    expect(matchTemplate(off, { clans: ['Masami'], factions: ['Sorcerers'] })?.template.id).toBe('tpl-sorcerers');
  });

  it('finds nothing for a record with nothing to match', () => {
    expect(matchTemplate(shipped, { clans: ['Gojo'], factions: ['Somebody'] })).toBeNull();
  });
});

describe('choosing a card’s template', () => {
  const keys = { clans: [], factions: ['Deltaforce'] };

  it('matches on auto, and not when matching is off', () => {
    expect(resolveTemplate(shipped, TEMPLATE_AUTO, keys, true)?.template.id).toBe('tpl-deltaforce');
    expect(resolveTemplate(shipped, TEMPLATE_AUTO, keys, false)).toBeNull();
  });

  it('uses the kind’s own style when told to', () => {
    expect(resolveTemplate(shipped, TEMPLATE_NONE, keys, true)).toBeNull();
  });

  it('uses a template picked by hand, even one switched off', () => {
    const off = shipped.map((t) => ({ ...t, enabled: false }));
    const picked = resolveTemplate(off, 'tpl-masami', keys, true);
    expect(picked?.template.id).toBe('tpl-masami');
    expect(picked?.match).toBeNull();
  });

  it('falls back to the kind’s style for a template that has been deleted', () => {
    expect(resolveTemplate(shipped, 'gone', keys, true)).toBeNull();
  });

  it('paints with its own palette and keeps the kind’s briefing', () => {
    const base = defaultCardStyle();
    const style = templateStyle(byId('tpl-un-pact'), base);
    expect(style.followTheme).toBe(false);
    expect(style.seed.accent).toBe('#ffc800');
    expect(style.briefing).toBe(base.briefing);
    expect(style.sheet.style).toBe('terminal');
  });
});

describe('editing and saving them', () => {
  it('starts a new one from the style on screen, as the user’s own', () => {
    const made = newTemplate('mine', 'Gojo Clan', defaultCardStyle(), defaultSeed());
    expect(made.builtIn).toBe(false);
    expect(made.factions).toEqual([]);
    expect(duplicateTemplate(byId('tpl-curses'), 'copy').builtIn).toBe(false);
  });

  it('resets a built-in to what shipped', () => {
    expect(shippedTemplate('tpl-un-pact')).toEqual(byId('tpl-un-pact'));
    expect(shippedTemplate('mine')).toBeNull();
  });

  it('round-trips through config.json, edits and all', () => {
    const edited: CardTemplate[] = shipped.map((t) =>
      t.id === 'tpl-un-pact' ? { ...t, name: 'UN-PACT (2nd Fleet)', factions: ['UN-PACT', '2nd Fleet'] } : t,
    );
    edited.push(newTemplate('mine', 'Gojo Clan', defaultCardStyle(), defaultSeed()));
    const back = parseCardTemplates(JSON.parse(JSON.stringify(edited)));
    expect(back).toEqual(edited);
  });

  it('adds a built-in the file does not mention, and keeps the user’s own after them', () => {
    const back = parseCardTemplates([{ id: 'mine', name: 'Mine', clans: ['Gojo'] }]);
    expect(back.slice(0, shipped.length).map((t) => t.id)).toEqual(shipped.map((t) => t.id));
    expect(back.at(-1)?.id).toBe('mine');
    expect(back.at(-1)?.builtIn).toBe(false);
    expect(back.at(-1)?.clans).toEqual(['Gojo']);
  });

  it('drops junk and keeps a bad colour from breaking the palette', () => {
    const back = parseCardTemplates([null, 7, { name: 'no id' }, { id: 'tpl-curses', seed: { accent: 'red' } }]);
    expect(back).toHaveLength(shipped.length);
    expect(back.find((t) => t.id === 'tpl-curses')!.seed.accent).toBe(byId('tpl-curses').seed.accent);
  });

  it('is in settings, on by default', () => {
    const settings = parseSettings({});
    expect(settings.cardTemplates).toEqual(shipped);
    expect(settings.cardTemplatesAuto).toBe(true);
    expect(parseSettings({ cardTemplatesAuto: false }).cardTemplatesAuto).toBe(false);
  });
});

describe('a card drawn in a template', () => {
  const character = {
    ...createCharacter({ id: 'c', kind: 'pc', now: '', grade: 'grade-1', name: 'Walker Masami' }),
    faction: 'Sorcerers',
    clan: 'Masami Clan',
    affiliation: 'Jujutsu Academy',
  };
  const mission = parseEntity({ kind: 'mission', id: 'm', name: 'Depot', faction: 'UN-PACT', objectives: ['Hold'] }, 'm')!;
  const clan = parseEntity({ kind: 'clan', id: 'k', name: 'Masami Clan' }, 'k')!;
  const tool = parseEntity({ kind: 'cursed-tool', id: 't', name: 'Akashi', grade: 'grade-1' }, 't')!;

  it('offers the clan, faction and affiliation of each kind of record', () => {
    expect(templateKeys(character)).toEqual({ clans: ['Masami Clan'], factions: ['Sorcerers', 'Jujutsu Academy'] });
    expect(matchTemplate(shipped, templateKeys(character as CardSubject))?.template.id).toBe('tpl-masami');
    expect(matchTemplate(shipped, templateKeys(mission as CardSubject))?.template.id).toBe('tpl-un-pact');
    expect(matchTemplate(shipped, templateKeys(clan as CardSubject))?.template.id).toBe('tpl-masami');
    expect(templateKeys(tool as CardSubject)).toEqual({ clans: [], factions: [] });
  });

  // §9 again: the palette is data arriving through the tokens, never a literal in the output.
  it('paints only with the template’s own token values, on every kind and shape', () => {
    for (const template of shipped) {
      const style = templateStyle(template, defaultCardStyle());
      const tokens = cardTokens(style, defaultSeed());
      const values = new Set(Object.values(tokens).map((value) => value.toLowerCase()));
      for (const subject of [character, mission, clan, tool] as CardSubject[]) {
        const kind = cardKindOf(subject);
        for (const preset of presetsForKind(kind)) {
          const out = renderCard({
            subject,
            options: { ...defaultCardOptions(kind), presetId: preset.id, blocks: defaultBlocks(kind, preset.id) },
            tokens,
            measure: approximateMeasurer(),
            portrait: '',
            fonts: cardFontStacks(style.fonts),
            fontFaceCss: '',
            decor: style.decor,
            sheet: style.sheet,
          });
          for (const match of out.matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)) {
            const colour = match[1]!.toLowerCase();
            if (colour === 'none' || colour.startsWith('url(') || colour === 'transparent') continue;
            expect(values, `${template.name}/${kind}/${preset.id}: ${colour}`).toContain(colour);
          }
        }
      }
    }
  });
});
