/**
 * The styles a full sheet can be drawn in.
 *
 * TNG Staff, 29 Nov 2026: "an exportable image and animation gif for the entire character sheet
 * with a lot of different styles to choose from". A sheet style is a **recipe** — which header,
 * which section heading, what each section sits in, one column or two, and an ornament — so
 * eight looks are eight entries in a table rather than eight layouts. They stack with the kind's
 * existing frame, pattern, picture treatment, palette and motion, which multiplies the choice
 * without multiplying the code.
 *
 * Remembered per kind in `CardStyle.sheet`, like the rest of the dress.
 *
 * ⚠️ **Two styles change the face**, and only to a system face matched locally (§1): Dossier
 * letters its body in a typewriter face and Terminal letters everything in a monospace one. Both
 * fall back to a generic family on a machine without them, and the measurer is built from the
 * same stacks (`sheetFonts`), so the wrapping is measured in the face that is drawn.
 *
 * Pure (CLAUDE.md §3). No colours here — a recipe names token roles, never values.
 */

import type { ResolvedCardFonts } from './card-style';

export const SHEET_STYLES = [
  'registry',
  'dossier',
  'scroll',
  'manga',
  'terminal',
  'codex',
  'ofuda',
  'minimal',
] as const;
export type SheetStyleId = (typeof SHEET_STYLES)[number];

export const SHEET_STYLE_LABELS: Record<SheetStyleId, string> = {
  registry: 'Registry',
  dossier: 'Dossier',
  scroll: 'Scroll',
  manga: 'Manga',
  terminal: 'Terminal',
  codex: 'Codex',
  ofuda: 'Ofuda',
  minimal: 'Minimal',
};

export const SHEET_STYLE_NOTES: Record<SheetStyleId, string> = {
  registry: 'An official record: the picture across the top, filled section bars, two columns, a grade seal.',
  dossier: 'A classified file: photo clipped to the corner, typewritten, stamped CLASSIFIED.',
  scroll: 'A formal scroll: centred portrait, brushed headings, rods top and bottom.',
  manga: 'A manga page: a slanted title banner and every section in its own bordered panel.',
  terminal: 'A terminal readout in a monospace face, with HUD brackets and prompts.',
  codex: 'A codex page: photo beside the name, two columns, each section on an accent spine.',
  ofuda: 'A paper talisman: centred portrait, boxed sections, a seal strip down the edge.',
  minimal: 'The plain one: the card’s own look, carried down the whole sheet.',
};

export interface SheetSettings {
  readonly style: SheetStyleId;
}

export const DEFAULT_SHEET: SheetSettings = { style: 'registry' };

export function parseSheetSettings(value: unknown): SheetSettings {
  const raw = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const style = raw['style'];
  return {
    style:
      typeof style === 'string' && (SHEET_STYLES as readonly string[]).includes(style)
        ? (style as SheetStyleId)
        : DEFAULT_SHEET.style,
  };
}

/** How the name and picture are laid out at the top. */
export type SheetHeader = 'band' | 'side' | 'centre' | 'banner' | 'console';
/** How a section's heading is drawn. */
export type SheetHeading = 'rule' | 'bar' | 'brush' | 'slant' | 'prompt' | 'stamp' | 'spine' | 'tab';
/** What a section sits in. */
export type SheetContainer = 'none' | 'panel' | 'box' | 'heavy' | 'spine';
/** The style's signature, drawn as a layer of its own so it can be stamped in. */
export type SheetOrnament = 'none' | 'seal' | 'classified' | 'rods' | 'hud' | 'strip';

export interface SheetRecipe {
  readonly header: SheetHeader;
  readonly heading: SheetHeading;
  readonly container: SheetContainer;
  readonly columns: 1 | 2;
  readonly bullet: string;
  readonly ornament: SheetOrnament;
  /** Replaces the kind's chosen faces. Absent keeps them. */
  readonly face?: 'typewriter' | 'mono';
  /** Labels in capitals with tracking, or as written. */
  readonly labels: 'upper' | 'plain';
  /** Centre the headings and the footer, for the formal styles. */
  readonly centred?: boolean;
}

export const SHEET_RECIPES: Record<SheetStyleId, SheetRecipe> = {
  registry: {
    header: 'band',
    heading: 'bar',
    container: 'panel',
    columns: 2,
    bullet: '▸',
    ornament: 'seal',
    labels: 'upper',
  },
  dossier: {
    header: 'side',
    heading: 'stamp',
    container: 'none',
    columns: 1,
    bullet: '–',
    ornament: 'classified',
    face: 'typewriter',
    labels: 'upper',
  },
  scroll: {
    header: 'centre',
    heading: 'brush',
    container: 'none',
    columns: 1,
    bullet: '◇',
    ornament: 'rods',
    labels: 'plain',
    centred: true,
  },
  manga: {
    header: 'banner',
    heading: 'slant',
    container: 'heavy',
    columns: 2,
    bullet: '◆',
    ornament: 'none',
    labels: 'upper',
  },
  terminal: {
    header: 'console',
    heading: 'prompt',
    container: 'none',
    columns: 1,
    bullet: '>',
    ornament: 'hud',
    face: 'mono',
    labels: 'upper',
  },
  codex: {
    header: 'side',
    heading: 'spine',
    container: 'spine',
    columns: 2,
    bullet: '•',
    ornament: 'none',
    labels: 'plain',
  },
  ofuda: {
    header: 'centre',
    heading: 'tab',
    container: 'box',
    columns: 1,
    bullet: '・',
    ornament: 'strip',
    labels: 'plain',
    centred: true,
  },
  minimal: {
    header: 'band',
    heading: 'rule',
    container: 'none',
    columns: 1,
    bullet: '·',
    ornament: 'none',
    labels: 'upper',
  },
};

/** Typewriter and monospace stacks, Windows-first, matched locally and never fetched (§1). */
const TYPEWRITER = "'Courier New', Courier, 'Nimbus Mono PS', monospace";
const MONO = "'Cascadia Mono', Consolas, 'DejaVu Sans Mono', monospace";

/** The faces a sheet in this style is lettered in — and measured in. */
export function sheetFonts(style: SheetStyleId, fonts: ResolvedCardFonts): ResolvedCardFonts {
  const face = SHEET_RECIPES[style].face;
  if (face === 'mono') return { display: MONO, body: MONO };
  if (face === 'typewriter') return { display: fonts.display, body: TYPEWRITER };
  return fonts;
}
