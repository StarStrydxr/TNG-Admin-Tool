/**
 * The card templates the app ships with — one for each of the server's known factions, and one
 * for the Masami, the clan seeded into every vault.
 *
 * TNG Staff, 29 Nov 2026: "Card styles for known factions and clans, and enable customization of
 * those templates". Every one of these is editable in Settings and can be switched off; a
 * changed built-in can be reset to what is here. Staff add their own for any other clan or
 * group.
 *
 * ⚠️ **The palettes are data, like `THEME_PRESETS`.** Six hex seeds each, run through the same
 * `buildThemeTokens` as the app theme, so a card still paints with nothing but tokens and the
 * layouts never learn a colour (§9). The three Jujutsu sides reuse the app's own Sorcerer, Curse
 * User and Curse theme seeds; UN-PACT and Deltaforce take the accents `FACTION_ACCENTS` already
 * sampled from their emblems. `card-template.test.ts` holds every one to AAA body text, the bar
 * the theme presets meet.
 *
 * Pure (CLAUDE.md §3).
 */

import type { CardDecor } from './card-decor';
import { DEFAULT_MOTION, type CardMotion } from './card-motion';
import type { SheetStyleId } from './sheet-style';
import { presetById, type ThemeSeed } from './theme';

export interface TemplatePreset {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly factions: readonly string[];
  readonly clans: readonly string[];
  readonly seed: ThemeSeed;
  readonly display: string;
  readonly body: string;
  readonly decor: CardDecor;
  readonly motion: Partial<CardMotion>;
  readonly sheet: SheetStyleId;
}

/** A theme preset's seed by id — the three faction themes are defined once, in `theme.ts`. */
function themeSeed(id: string): ThemeSeed {
  const preset = presetById(id);
  if (!preset) throw new Error(`Theme preset ${id} is missing.`);
  return preset.seed;
}

export const TEMPLATE_PRESETS: readonly TemplatePreset[] = [
  {
    id: 'tpl-sorcerers',
    name: 'Jujutsu Sorcerers',
    note: 'The Academy: indigo and a cold blue, a double rule, a registry sheet.',
    factions: ['Sorcerers', 'Jujutsu Academy', 'Academy', 'Jujutsu High'],
    clans: [],
    seed: themeSeed('sorcerer'),
    display: 'serif',
    body: 'sans',
    decor: { frame: 'double', pattern: 'none', picture: 'natural' },
    motion: { preset: 'reveal', ambient: 'shimmer' },
    sheet: 'registry',
  },
  {
    id: 'tpl-curse-users',
    name: 'Curse Users',
    note: 'Bruise and sickly gold, talisman corners, hatching, a torn-signal entrance.',
    factions: ['Curse Users', 'Curse User'],
    clans: [],
    seed: themeSeed('curse-user'),
    display: 'sans',
    body: 'sans',
    decor: { frame: 'talisman', pattern: 'hatch', picture: 'ink' },
    motion: { preset: 'intercept', ambient: 'crackle' },
    sheet: 'dossier',
  },
  {
    id: 'tpl-curses',
    name: 'Curses',
    note: 'Bile green on near-black, focus lines, the picture tinted, a Domain Expansion.',
    factions: ['Curses', 'Curse', 'Cursed Spirits'],
    clans: [],
    seed: themeSeed('curse'),
    display: 'sans',
    body: 'sans',
    decor: { frame: 'panel', pattern: 'focus', picture: 'tinted' },
    motion: { preset: 'domain', ambient: 'ash' },
    sheet: 'manga',
  },
  {
    id: 'tpl-un-pact',
    name: 'UN-PACT',
    note: 'Military: gunmetal and the crest’s orange, screentone, scanlines, a terminal sheet.',
    factions: ['UN-PACT', 'UN PACT', 'UNPACT'],
    clans: [],
    seed: {
      background: '#0a0b08',
      surface: '#13150f',
      border: '#34372b',
      text: '#efeee6',
      accent: '#ffc800',
      danger: '#e0553a',
    },
    display: 'sans',
    body: 'mono',
    decor: { frame: 'talisman', pattern: 'screentone', picture: 'ink' },
    motion: { preset: 'intercept', ambient: 'scanlines' },
    sheet: 'terminal',
  },
  {
    id: 'tpl-deltaforce',
    name: 'Deltaforce',
    note: 'Encrypted: black and the sigils’ green, the picture tinted, a blade-cut entrance.',
    factions: ['Deltaforce', 'Delta Force'],
    clans: [],
    seed: {
      background: '#030603',
      surface: '#081008',
      border: '#1d3a1d',
      text: '#e2f5e2',
      accent: '#00ff00',
      danger: '#ff5a4d',
    },
    display: 'mono',
    body: 'mono',
    decor: { frame: 'talisman', pattern: 'none', picture: 'tinted' },
    motion: { preset: 'slash', ambient: 'crackle' },
    sheet: 'terminal',
  },
  {
    id: 'tpl-rebels',
    name: 'Rebel groups',
    note: 'A photocopied cell: rust on soot, hatching, the picture in ink, typed in.',
    factions: ['Rebels', 'Rebel group', 'Rebel groups', 'Militia', 'Resistance'],
    clans: [],
    seed: {
      background: '#100c09',
      surface: '#19130e',
      border: '#3b2d21',
      text: '#f1e7d9',
      accent: '#e0703a',
      danger: '#e5493d',
    },
    display: 'sans',
    body: 'sans',
    decor: { frame: 'double', pattern: 'hatch', picture: 'ink' },
    motion: { preset: 'dossier', ambient: 'none' },
    sheet: 'dossier',
  },
  {
    id: 'tpl-neutral',
    name: 'Neutral',
    note: 'No side taken: greys, a plain panel, a focus pull, the minimal sheet.',
    factions: ['Neutral', 'Unaffiliated', 'Independent'],
    clans: [],
    seed: {
      background: '#09090a',
      surface: '#121214',
      border: '#2d2d31',
      text: '#ededef',
      accent: '#b9bcc6',
      danger: '#d9524a',
    },
    display: 'sans',
    body: 'sans',
    decor: { frame: 'panel', pattern: 'none', picture: 'natural' },
    motion: { preset: 'focus', ambient: 'none' },
    sheet: 'minimal',
  },
  {
    id: 'tpl-masami',
    name: 'Masami Clan',
    note: 'Honour, Faith, Endurance: gold leaf on deep umber, a seal pressed, a scroll.',
    factions: [],
    clans: ['Masami'],
    seed: {
      background: '#0d0b07',
      surface: '#17130c',
      border: '#3c3321',
      text: '#f5efe1',
      accent: '#d9b54a',
      danger: '#cf4b3d',
    },
    display: 'serif',
    body: 'serif',
    decor: { frame: 'talisman', pattern: 'none', picture: 'natural' },
    motion: { preset: 'seal', ambient: 'embers' },
    sheet: 'scroll',
  },
];

export function motionFor(preset: TemplatePreset): CardMotion {
  return { ...DEFAULT_MOTION, ...preset.motion };
}
