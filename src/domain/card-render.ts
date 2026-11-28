/**
 * One door into the three card layouts.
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
import { missionCard } from './card-mission';
import { characterDisplayName, type Character } from './character';
import { entityDisplayName, type Clan, type Mission } from './entities';
import { isCharacter } from './sheet';

/** Anything a graphic can be made of. */
export type CardSubject = Character | Clan | Mission;

export function cardKindOf(subject: CardSubject): CardKind {
  if (isCharacter(subject)) return 'character';
  return subject.kind === 'clan' ? 'clan' : 'mission';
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
}

/** The card as layers — what the animator works from. */
export function renderCardDocument(input: RenderCardInput): CardDocument {
  const { subject, ...rest } = input;

  if (isCharacter(subject)) return characterCard({ character: subject, ...rest });
  if (subject.kind === 'clan') return clanCard({ clan: subject, ...rest });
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
 * called `walker-masami.png` would overwrite each other one at a time.
 */
export function cardFileStem(subject: CardSubject, options: CardOptions): string {
  const slug = cardSubjectName(subject)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || cardKindOf(subject)}-${presetById(options.presetId).id}`;
}
