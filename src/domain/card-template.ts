/**
 * Card templates: named styles for a faction or a clan.
 *
 * TNG Staff, 29 Nov 2026: "Card styles for known factions and clans, and enable customization of
 * those templates". A template is everything a kind's `CardStyle` holds about looks — a palette,
 * two faces, a frame/pattern/picture, a motion and a sheet style — plus the factions and clans it
 * is for. A card for a record that names one of them is drawn in it.
 *
 * **Matching, in order** (`matchTemplate`): the record's clan first, because it is the more
 * specific of the two — a Masami sorcerer is drawn as a Masami before a Sorcerer — then its
 * faction, then its affiliation. Within each, the first enabled template in the list wins.
 * Names are compared loosely (`nameKey`): case, punctuation and a trailing "Clan" are ignored,
 * so "UN-PACT", "un pact" and "UNPACT" are one faction and "Masami Clan" is the Masami.
 *
 * ⚠️ **This is not the app theme changing on its own.** §9 rejected a palette that shifts as you
 * move between records, because the interface around you changing is disorienting. A template
 * changes the *graphic of a record*, which is what it is for, and the panel always says which
 * template is drawing a card and why, with a one-click way back to the kind's own style.
 * Settings can also turn automatic matching off altogether.
 *
 * Pure (CLAUDE.md §3).
 */

import type { CardStyle, CardFonts } from './card-style';
import { parseDecor, type CardDecor } from './card-decor';
import { parseMotion, type CardMotion } from './card-motion';
import { isHexColor } from './color';
import { TEMPLATE_PRESETS, motionFor, type TemplatePreset } from './card-template-presets';
import { parseSheetSettings, type SheetSettings } from './sheet-style';
import type { ThemeSeed } from './theme';

export interface CardTemplate {
  readonly id: string;
  readonly name: string;
  /** One line under the name, saying what it looks like. */
  readonly note: string;
  /** Shipped with the app. A built-in can be edited and reset, but not deleted — switch it off. */
  readonly builtIn: boolean;
  /** Off means it is never matched and not offered, without losing it. */
  readonly enabled: boolean;
  /** Faction names it is drawn for, matched loosely. */
  readonly factions: readonly string[];
  /** Clan names it is drawn for, matched loosely. A clan match beats a faction match. */
  readonly clans: readonly string[];
  readonly seed: ThemeSeed;
  readonly fonts: CardFonts;
  readonly decor: CardDecor;
  readonly motion: CardMotion;
  readonly sheet: SheetSettings;
}

/** What a card has chosen: match automatically, the kind's own style, or a template by id. */
export const TEMPLATE_AUTO = 'auto';
export const TEMPLATE_NONE = 'none';

export function fromPreset(preset: TemplatePreset): CardTemplate {
  return {
    id: preset.id,
    name: preset.name,
    note: preset.note,
    builtIn: true,
    enabled: true,
    factions: preset.factions,
    clans: preset.clans,
    seed: preset.seed,
    fonts: { display: preset.display, body: preset.body },
    decor: preset.decor,
    motion: motionFor(preset),
    sheet: { style: preset.sheet },
  };
}

export function builtInTemplates(): readonly CardTemplate[] {
  return TEMPLATE_PRESETS.map(fromPreset);
}

/** The shipped version of a built-in, for "Reset". Null for one of the user's own. */
export function shippedTemplate(id: string): CardTemplate | null {
  const preset = TEMPLATE_PRESETS.find((candidate) => candidate.id === id);
  return preset ? fromPreset(preset) : null;
}

/** A new template, starting from a kind's current style so "New" begins from what is on screen. */
export function newTemplate(id: string, name: string, from: CardStyle, seed: ThemeSeed): CardTemplate {
  return {
    id,
    name,
    note: '',
    builtIn: false,
    enabled: true,
    factions: [],
    clans: [],
    seed,
    fonts: from.fonts,
    decor: from.decor,
    motion: from.motion,
    sheet: from.sheet,
  };
}

/** The same template under a new id, as the user's own. */
export function duplicateTemplate(template: CardTemplate, id: string): CardTemplate {
  return { ...template, id, name: `${template.name} (copy)`, builtIn: false };
}

/** The kind's style as this template paints it. The briefing film stays the kind's own. */
export function templateStyle(template: CardTemplate, base: CardStyle): CardStyle {
  return {
    ...base,
    followTheme: false,
    seed: template.seed,
    fonts: template.fonts,
    decor: template.decor,
    motion: template.motion,
    sheet: template.sheet,
  };
}

/** Compared loosely: case, punctuation, a leading "The" and a trailing "Clan" do not count. */
export function nameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/^\s*the\s+/, '')
    .replace(/\s+clan\s*$/, '')
    .replace(/^\s*clan\s+/, '')
    .replace(/[^a-z0-9]+/g, '');
}

/** What a record offers to match on — see `templateKeys` in `card-render.ts`. */
export interface TemplateKeys {
  readonly clans: readonly string[];
  readonly factions: readonly string[];
}

export interface TemplateMatch {
  readonly template: CardTemplate;
  readonly via: 'clan' | 'faction';
  /** The record's own wording that matched, for the panel to quote. */
  readonly value: string;
}

export function matchTemplate(templates: readonly CardTemplate[], keys: TemplateKeys): TemplateMatch | null {
  const enabled = templates.filter((template) => template.enabled);
  const find = (values: readonly string[], field: 'clans' | 'factions', via: TemplateMatch['via']) => {
    for (const value of values) {
      const key = nameKey(value);
      if (!key) continue;
      const template = enabled.find((candidate) => candidate[field].some((name) => nameKey(name) === key));
      if (template) return { template, via, value: value.trim() };
    }
    return null;
  };
  return find(keys.clans, 'clans', 'clan') ?? find(keys.factions, 'factions', 'faction');
}

export interface ResolvedTemplate {
  readonly template: CardTemplate;
  /** How it was chosen: by hand, or matched from the record. */
  readonly match: TemplateMatch | null;
}

/**
 * The template a card is drawn in, or null for the kind's own style.
 *
 * `choice` is the card's own pick: `auto`, `none` or a template id. A template picked by hand is
 * used even when it is switched off — the user asked for it by name — but `auto` only ever
 * finds an enabled one, and finds nothing when automatic matching is off in Settings.
 */
export function resolveTemplate(
  templates: readonly CardTemplate[],
  choice: string,
  keys: TemplateKeys,
  automatic: boolean,
): ResolvedTemplate | null {
  if (choice === TEMPLATE_NONE) return null;
  if (choice !== TEMPLATE_AUTO) {
    const picked = templates.find((template) => template.id === choice);
    return picked ? { template: picked, match: null } : null;
  }
  if (!automatic) return null;
  const match = matchTemplate(templates, keys);
  return match ? { template: match.template, match } : null;
}

// ── Reading them back from config.json ───────────────────────────────────────────────────

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function names(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
    : [];
}

function seedOf(value: unknown, fallback: ThemeSeed): ThemeSeed {
  const raw = record(value);
  const colour = (key: keyof ThemeSeed) => {
    const candidate = raw[key];
    return typeof candidate === 'string' && isHexColor(candidate) ? candidate.trim().toLowerCase() : fallback[key];
  };
  return {
    background: colour('background'),
    surface: colour('surface'),
    border: colour('border'),
    text: colour('text'),
    accent: colour('accent'),
    danger: colour('danger'),
  };
}

function parseTemplate(value: unknown, fallback: CardTemplate): CardTemplate {
  const raw = record(value);
  const fonts = record(raw['fonts']);
  return {
    id: fallback.id,
    name: text(raw['name']).trim() || fallback.name,
    note: typeof raw['note'] === 'string' ? raw['note'] : fallback.note,
    builtIn: fallback.builtIn,
    enabled: typeof raw['enabled'] === 'boolean' ? raw['enabled'] : fallback.enabled,
    factions: Array.isArray(raw['factions']) ? names(raw['factions']) : fallback.factions,
    clans: Array.isArray(raw['clans']) ? names(raw['clans']) : fallback.clans,
    seed: seedOf(raw['seed'], fallback.seed),
    fonts: { display: text(fonts['display']) || fallback.fonts.display, body: text(fonts['body']) || fallback.fonts.body },
    decor: 'decor' in raw ? parseDecor(raw['decor']) : fallback.decor,
    motion: 'motion' in raw ? parseMotion(raw['motion']) : fallback.motion,
    sheet: 'sheet' in raw ? parseSheetSettings(raw['sheet']) : fallback.sheet,
  };
}

/**
 * Additive, like every settings field. A built-in the file does not mention is added as shipped,
 * so a template shipped later appears for everybody; one the file does mention keeps its edits.
 * The user's own keep their order after the built-ins. An entry with no id is dropped, and a
 * repeated id keeps the first.
 */
export function parseCardTemplates(value: unknown): readonly CardTemplate[] {
  const saved = Array.isArray(value) ? value.map(record) : [];
  const byId = new Map<string, Record<string, unknown>>();
  for (const entry of saved) {
    const id = text(entry['id']).trim();
    if (id && !byId.has(id)) byId.set(id, entry);
  }

  const shipped = builtInTemplates().map((template) => parseTemplate(byId.get(template.id), template));
  const shippedIds = new Set(shipped.map((template) => template.id));
  const own = [...byId.entries()]
    .filter(([id]) => !shippedIds.has(id))
    .map(([id, entry]) =>
      parseTemplate(entry, {
        ...shipped[shipped.length - 1]!,
        id,
        name: 'Untitled template',
        note: '',
        builtIn: false,
        factions: [],
        clans: [],
      }),
    );
  return [...shipped, ...own];
}
