/**
 * One door into the card layouts and the full sheet.
 *
 * The dispatch lives here rather than in the hook so that a fourth kind is a case in one
 * switch rather than a change in `useCard`, the panel and whatever else has learned the list.
 *
 * Pure (CLAUDE.md §3).
 */

import { presetById, type CardOptions, type Measurer } from './card';
import type { CardDecor } from './card-decor';
import { documentSvg, type CardDocument } from './card-document';
import type { CardKind, ResolvedCardFonts } from './card-style';
import { characterCard } from './card-character';
import { clanCard } from './card-clan';
import { cursedToolCard } from './card-cursed-tool';
import { missionCard } from './card-mission';
import { characterDisplayName, type Character } from './character';
import { entityDisplayName, type Clan, type CursedTool, type Mission } from './entities';
import { isCharacter } from './sheet';
import { CHARACTER_SECTIONS, characterSheet } from './sheet-character';
import { CURSED_TOOL_SECTIONS, cursedToolSheet, type SectionChoice } from './sheet-content';
import { sheetDocument } from './sheet-layout';
import { DEFAULT_SHEET, sheetFonts, type SheetSettings } from './sheet-style';
import type { TemplateKeys } from './card-template';

/** Anything a graphic can be made of. */
export type CardSubject = Character | Clan | Mission | CursedTool;

export function cardKindOf(subject: CardSubject): CardKind {
  if (isCharacter(subject)) return 'character';
  return subject.kind;
}

/**
 * What a record offers a card template to match on (`card-template.ts`): its clan, and its
 * faction then its affiliation, in that order. A clan record is matched on its own name; a
 * mission on who it is for; a cursed tool has neither, and is only ever styled by hand.
 */
export function templateKeys(subject: CardSubject): TemplateKeys {
  if (isCharacter(subject)) return { clans: [subject.clan], factions: [subject.faction, subject.affiliation] };
  if (subject.kind === 'clan') return { clans: [subject.name], factions: [] };
  if (subject.kind === 'mission') return { clans: [], factions: [subject.faction] };
  return { clans: [], factions: [] };
}

/** The sections a kind's full sheet offers to switch off, or none for a kind without a sheet. */
export function sheetSectionsFor(kind: CardKind): readonly SectionChoice[] {
  if (kind === 'character') return CHARACTER_SECTIONS;
  if (kind === 'cursed-tool') return CURSED_TOOL_SECTIONS;
  return [];
}

/**
 * The faces a graphic is drawn in — and so the faces it must be measured in. The same as the
 * kind's own, except on a sheet whose style brings its own (Dossier, Terminal).
 */
export function drawingFonts(
  options: CardOptions,
  sheet: SheetSettings,
  fonts: ResolvedCardFonts,
): ResolvedCardFonts {
  return options.presetId === 'sheet' ? sheetFonts(sheet.style, fonts) : fonts;
}

export function cardSubjectName(subject: CardSubject): string {
  return isCharacter(subject) ? characterDisplayName(subject) : entityDisplayName(subject);
}

/** The folder a card is filed under, mirroring the record's own. Characters have none. */
export function cardSubjectFolder(subject: CardSubject): string {
  return isCharacter(subject) ? '' : subject.folder;
}

export interface RenderCardInput {
  readonly subject: CardSubject;
  readonly options: CardOptions;
  readonly tokens: Readonly<Record<string, string>>;
  readonly measure: Measurer;
  readonly portrait: string;
  readonly fonts: ResolvedCardFonts;
  readonly fontFaceCss: string;
  readonly decor?: CardDecor;
  /** The full sheet's style. Absent means the default. Only read for the Sheet shape. */
  readonly sheet?: SheetSettings;
}

/** The card as layers — what the animator works from. */
export function renderCardDocument(input: RenderCardInput): CardDocument {
  const { subject, sheet = DEFAULT_SHEET, ...rest } = input;

  if (input.options.presetId === 'sheet') {
    const content = isCharacter(subject)
      ? characterSheet(subject)
      : subject.kind === 'cursed-tool'
        ? cursedToolSheet(subject)
        : null;
    if (content) {
      return sheetDocument({
        ...rest,
        content,
        style: sheet.style,
        fonts: drawingFonts(input.options, sheet, input.fonts),
      });
    }
  }

  if (isCharacter(subject)) return characterCard({ character: subject, ...rest });
  if (subject.kind === 'clan') return clanCard({ clan: subject, ...rest });
  if (subject.kind === 'cursed-tool') return cursedToolCard({ tool: subject, ...rest });
  return missionCard({ mission: subject, ...rest });
}

/** The card as one SVG — what the preview shows and the still exports write. */
export function renderCard(input: RenderCardInput): string {
  return documentSvg(renderCardDocument(input));
}

/**
 * The file a card is written as: `walker-masami-card`, `masami-clan-backdrop`.
 *
 * The preset is in the name because the same record exports as several shapes, and three files
 * called `walker-masami.png` would overwrite each other one at a time. A sheet carries its style
 * too (`walker-masami-sheet-dossier`), for the same reason.
 */
export function cardFileStem(subject: CardSubject, options: CardOptions, sheet?: SheetSettings): string {
  const slug = cardSubjectName(subject)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const preset = presetById(options.presetId).id;
  const style = preset === 'sheet' ? `-${(sheet ?? DEFAULT_SHEET).style}` : '';
  return `${slug || cardKindOf(subject)}-${preset}${style}`;
}
