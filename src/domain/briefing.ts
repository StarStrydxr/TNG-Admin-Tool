/**
 * Briefing films: what a mission's animated briefing says, in which style and at which size.
 *
 * Requested by TNG Staff on 28 Nov 2026, after Call of Duty: Modern Warfare's mission briefings
 * and loading screens: a short film per posting, in three styles —
 *
 * - **military**, for UN-PACT: a secure intel feed. Dimmed picture, a reticle closing on the
 *   target, and the loading-screen block typed out line by line under a ticking clock.
 * - **militia**, for whatever rebel group turns up: a photocopied dossier on a camcorder. A
 *   taped-up photo, a marker circle, a typewriter that never had its keys aligned.
 * - **formal**, for the Academy and the clans: a sealed order. Letterhead, a brush rule, every
 *   line set in place, and the issuer's seal pressed at the end.
 * - **deltaforce** (added 28 Nov 2026): an encrypted dispatch. The rank's sigil traced in light,
 *   the picture set inside its triangle, every line decrypting out of noise.
 *
 * Each faction has its own colour (`FACTION_ACCENTS`): UN-PACT the orange of its emblem,
 * Deltaforce the green of its sigils. A colour only replaces the palette's accent tokens
 * (`accentTokens` in `theme.ts`), so the painters still see nothing but tokens.
 *
 * All of this is original: no game's logo, font or footage. Only the grammar is borrowed.
 *
 * This module is pure (CLAUDE.md §3): it turns a mission and a few choices into a
 * `BriefingScript`. `briefing-timeline.ts` decides when each part appears, and
 * `services/briefing/` paints it.
 *
 * ⚠️ Same rule as every mission graphic (§9): a picture has no spoiler tags, so
 * `trueSituation`, `veil` and `support` never reach a script. `briefing.test.ts` checks it.
 */

import { entityDisplayName, type Mission } from './entities';
import { isHexColor } from './color';
import { gradeLabel } from './grades';
import { DELTA_RANKS, type DeltaRank } from './sigils';

export const BRIEFING_STYLES = ['military', 'deltaforce', 'militia', 'formal'] as const;
export type BriefingStyle = (typeof BRIEFING_STYLES)[number];

export const BRIEFING_STYLE_LABELS: Record<BriefingStyle, string> = {
  military: 'Military — UN-PACT',
  deltaforce: 'Deltaforce',
  militia: 'Militia — rebel groups',
  formal: 'Formal — the Academy and clans',
};

export const BRIEFING_STYLE_NOTES: Record<BriefingStyle, string> = {
  military:
    'A secure intel feed: the picture dimmed and scanned, a reticle closing on the target, and the details typed out under a running clock.',
  deltaforce:
    'An encrypted dispatch: the rank’s sigil traced in light, the picture set inside its triangle, and every line decrypting out of noise.',
  militia:
    'A photocopied dossier on a camcorder: the photo taped down and circled in marker, the details hammered out on a bad typewriter.',
  formal:
    'A sealed order: letterhead and a brush rule, each line set in place, and the issuer’s seal pressed at the end.',
};

/** Who signs it, unless somebody types otherwise. Remembered per style once changed. */
export const DEFAULT_ISSUERS: Record<BriefingStyle, string> = {
  military: 'UN-PACT',
  deltaforce: 'Deltaforce',
  militia: 'Resistance cell',
  formal: 'Jujutsu Academy',
};

/** Offered in the issuer box — anything else can be typed. */
export const ISSUER_SUGGESTIONS = ['UN-PACT', 'Deltaforce', 'Jujutsu Academy', 'Resistance cell'] as const;

/**
 * Each style's own colour, replacing the palette's accent; empty means the mission card's colours.
 * UN-PACT's is its emblem's orange (#FFC800, sampled from the emblem TNG Staff sent) and
 * Deltaforce's the green of its sigils (#00FF00, likewise). These are setting content, like a
 * theme preset's seed — changed in the panel, never written into a painter.
 */
export const FACTION_ACCENTS: Readonly<Record<BriefingStyle, string>> = {
  military: '#ffc800',
  deltaforce: '#00ff00',
  militia: '',
  formal: '',
};

/** The UN-PACT crest belongs to UN-PACT, so it only shows when UN-PACT is the issuer. */
export function isUnPact(issuer: string): boolean {
  return /\bun[\s-]?pact\b/i.test(issuer);
}

export const BRIEFING_SHAPES = ['wide', 'tall'] as const;
export type BriefingShape = (typeof BRIEFING_SHAPES)[number];

/** Wide plays large in a channel; tall matches the Brief poster. */
export const BRIEFING_SIZES: Record<BriefingShape, { readonly width: number; readonly height: number }> = {
  wide: { width: 1280, height: 720 },
  tall: { width: 1000, height: 1600 },
};

export const BRIEFING_SHAPE_LABELS: Record<BriefingShape, string> = {
  wide: 'Wide — 1280×720',
  tall: 'Tall — 1000×1600',
};

/** The choices remembered between sessions, stored with the mission card style. */
export interface BriefingSettings {
  readonly style: BriefingStyle;
  readonly shape: BriefingShape;
  /** Fade out and start again, rather than stopping on the finished briefing. */
  readonly loop: boolean;
  readonly issuers: Readonly<Record<BriefingStyle, string>>;
  /** Per style; empty for the card's own colours. See `FACTION_ACCENTS`. */
  readonly accents: Readonly<Record<BriefingStyle, string>>;
  /** Which Deltaforce sigil the Deltaforce film carries. */
  readonly rank: DeltaRank;
  /** Whether the military film shows the UN-PACT crest (when UN-PACT is the issuer). */
  readonly crest: boolean;
}

export const DEFAULT_BRIEFING: BriefingSettings = {
  style: 'military',
  shape: 'wide',
  loop: false,
  issuers: DEFAULT_ISSUERS,
  accents: FACTION_ACCENTS,
  rank: 'assailant',
  crest: true,
};

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function parseBriefingSettings(value: unknown): BriefingSettings {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const issuers = raw['issuers'] && typeof raw['issuers'] === 'object'
    ? (raw['issuers'] as Record<string, unknown>)
    : {};
  const accents = raw['accents'] && typeof raw['accents'] === 'object'
    ? (raw['accents'] as Record<string, unknown>)
    : {};
  const issuer = (style: BriefingStyle) =>
    typeof issuers[style] === 'string' && (issuers[style] as string).trim()
      ? (issuers[style] as string).slice(0, 60)
      : DEFAULT_ISSUERS[style];
  // An accent is a hex colour or deliberately empty; anything else is the faction's default.
  const accent = (style: BriefingStyle) => {
    const value = accents[style];
    return typeof value === 'string' && (value === '' || isHexColor(value)) ? value.toLowerCase() : FACTION_ACCENTS[style];
  };
  const perStyle = <T,>(pick: (style: BriefingStyle) => T) =>
    Object.fromEntries(BRIEFING_STYLES.map((style) => [style, pick(style)])) as Record<BriefingStyle, T>;
  return {
    style: oneOf(raw['style'], BRIEFING_STYLES, DEFAULT_BRIEFING.style),
    shape: oneOf(raw['shape'], BRIEFING_SHAPES, DEFAULT_BRIEFING.shape),
    loop: typeof raw['loop'] === 'boolean' ? raw['loop'] : DEFAULT_BRIEFING.loop,
    issuers: perStyle(issuer),
    accents: perStyle(accent),
    rank: oneOf(raw['rank'], DELTA_RANKS, DEFAULT_BRIEFING.rank),
    crest: typeof raw['crest'] === 'boolean' ? raw['crest'] : DEFAULT_BRIEFING.crest,
  };
}

/** Which parts of the posting the film carries. The header and the facts always come. */
export interface BriefingSections {
  readonly summary: boolean;
  readonly objectives: boolean;
  readonly rewards: boolean;
  readonly complications: boolean;
  readonly hosts: boolean;
}

export const DEFAULT_SECTIONS: BriefingSections = {
  summary: true,
  objectives: true,
  rewards: true,
  complications: false,
  hosts: true,
};

export const SECTION_LABELS: Record<keyof BriefingSections, string> = {
  summary: 'Briefing text',
  objectives: 'Objectives',
  rewards: 'Rewards',
  complications: 'Complications',
  hosts: 'Hosts',
};

/** Typed in the panel for this one film; empty means the default. */
export interface BriefingOverrides {
  readonly title: string;
  readonly dateline: string;
}

export interface BriefingFact {
  readonly label: string;
  readonly value: string;
}

export interface BriefingScript {
  readonly style: BriefingStyle;
  readonly shape: BriefingShape;
  readonly width: number;
  readonly height: number;
  readonly issuer: string;
  readonly title: string;
  /** "Grade 3 · Extermination". */
  readonly kicker: string;
  /** The grade on its own, for a stamp. */
  readonly grade: string;
  /**
   * The opening line of the loading-screen block. When it is the default, `clockStart` is set and
   * the painter ticks the seconds on; a typed dateline is shown exactly as typed.
   */
  readonly dateline: string;
  readonly clockStart: number | null;
  /** Military only: a plausible grid reference, made up from the mission's id. */
  readonly coordinates: string;
  readonly facts: readonly BriefingFact[];
  readonly summary: string;
  readonly objectives: readonly string[];
  readonly rewards: readonly string[];
  readonly complications: readonly string[];
  readonly hosts: readonly string[];
  /** The Deltaforce sigil to trace. */
  readonly rank: DeltaRank;
  /** The military film shows the UN-PACT crest: switched on, and UN-PACT is the issuer. */
  readonly crest: boolean;
  /** For anything decorative that must look random and come out the same every time. */
  readonly seed: number;
}

/** "the-shibuya-line-briefing-military-wide" — beside the mission's cards, never over one. */
export function filmFileStem(mission: Mission, style: BriefingStyle, shape: BriefingShape): string {
  const slug = entityDisplayName(mission)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return `${slug || 'mission'}-briefing-${style}-${shape}`;
}

/** FNV-1a: a small, stable hash, so every decorative "random" choice is the same each export. */
export function hashText(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Long enough to read, short enough to type in a few seconds. Cut at a word, with an ellipsis. */
export function clip(text: string, limit: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= limit) return flat;
  const cut = flat.slice(0, limit - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:—-]+$/, '')}…`;
}

const clean = (items: readonly string[], limit: number, each: number) =>
  items.map((item) => clip(item, each)).filter(Boolean).slice(0, limit);

/** hh:mm:ss from seconds after midnight, wrapping at a day. */
export function clockText(seconds: number): string {
  const whole = ((Math.floor(seconds) % 86400) + 86400) % 86400;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(whole / 3600))}:${pad(Math.floor(whole / 60) % 60)}:${pad(whole % 60)}`;
}

function defaultDateline(style: BriefingStyle, seed: number): string {
  if (style === 'military') return `DAY ${1 + (seed % 7)} —`;
  if (style === 'militia') return 'REC';
  if (style === 'deltaforce') return `DISPATCH ${((seed >>> 4) & 0xffff).toString(16).toUpperCase().padStart(4, '0')} —`;
  return 'Issued under seal';
}

/** Somewhere in Japan, where the setting is — plausible, and the same for the same mission. */
function coordinatesFor(seed: number): string {
  const lat = 31 + ((seed >>> 3) % 120000) / 10000;
  const lon = 130 + ((seed >>> 9) % 150000) / 10000;
  return `${lat.toFixed(4)}° N  ${lon.toFixed(4)}° E`;
}

export function briefingScript(
  mission: Mission,
  settings: BriefingSettings,
  overrides: BriefingOverrides,
  sections: BriefingSections,
): BriefingScript {
  const { style, shape } = settings;
  const seed = hashText(`${mission.id}:${style}`);
  const grade = gradeLabel(mission.grade);
  const typedDateline = overrides.dateline.trim();
  const issuer = settings.issuers[style].trim() || DEFAULT_ISSUERS[style];
  const ticking = !typedDateline && style !== 'formal';

  const facts: BriefingFact[] = [
    { label: 'Location', value: clip(mission.location, 70) },
    { label: 'Recommended', value: clip(mission.recommendedGrade, 40) },
    { label: 'Slots', value: clip(mission.slots, 12) },
    { label: 'Client', value: clip(mission.client, 60) },
  ].filter((fact) => fact.value);

  return {
    style,
    shape,
    ...BRIEFING_SIZES[shape],
    issuer,
    title: clip(overrides.title.trim() || entityDisplayName(mission), 90),
    kicker: [grade, mission.missionType.trim()].filter(Boolean).join(' · '),
    grade,
    dateline: typedDateline || defaultDateline(style, seed),
    // Between 04:00 and 23:00, so a briefing never reads as the middle of the night by accident.
    clockStart: ticking ? 4 * 3600 + (seed % (19 * 3600)) : null,
    coordinates: coordinatesFor(seed),
    facts,
    summary: sections.summary ? clip(mission.briefing, 200) : '',
    objectives: sections.objectives ? clean(mission.objectives, 5, 90) : [],
    rewards: sections.rewards ? clean(mission.rewards, 4, 40) : [],
    complications: sections.complications ? clean(mission.complications, 3, 90) : [],
    hosts: sections.hosts ? clean(mission.hosts, 3, 30) : [],
    rank: settings.rank,
    crest: style === 'military' && settings.crest && isUnPact(issuer),
    seed,
  };
}
