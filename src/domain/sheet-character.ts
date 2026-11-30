/**
 * A character's full sheet, as content — see `sheet-content.ts` for the shape and the rules.
 *
 * Follows the server's own OC template order (General, Appearance, Personal, Sorcerer Profile,
 * Bonus), with the stat block and the technique given the full width because they are what a
 * reader looks for first. Everything typed appears; anything blank is left out rather than
 * printed as an empty label, so a half-filled sheet still reads as finished.
 *
 * Pure (CLAUDE.md §3).
 */

import type { Pair } from './card-blocks';
import {
  RCT_LABELS,
  blackFlashTotal,
  characterDisplayName,
  missionLogLine,
  type Character,
} from './character';
import { formatStatShort, gradeAbbrev, gradeLabel } from './grades';
import {
  SHEET_FACTS,
  SHEET_PICTURE,
  labelled,
  prune,
  type SectionChoice,
  type SheetContent,
} from './sheet-content';
import { CE_RESERVES_LABELS, GRADED_STAT_IDS, GRADED_STAT_LABELS, effectiveReserves } from './stats';

export const CHARACTER_SECTIONS: readonly SectionChoice[] = [
  { id: SHEET_PICTURE, label: 'Picture' },
  { id: SHEET_FACTS, label: 'Grade, faction and clan' },
  { id: 'general', label: 'General' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'personal', label: 'Personal' },
  { id: 'personality', label: 'Personality' },
  { id: 'background', label: 'Backstory' },
  { id: 'stats', label: 'Stat block' },
  { id: 'technique', label: 'Innate technique' },
  { id: 'energy', label: 'Cursed energy' },
  { id: 'traits', label: 'Traits and defects' },
  { id: 'arts', label: 'Arts' },
  { id: 'growth', label: 'Awakenings and feats' },
  { id: 'tools', label: 'Cursed tools and arsenal' },
  { id: 'vows', label: 'Binding vows' },
  { id: 'relationships', label: 'Relationships' },
  { id: 'missions', label: 'Mission log' },
  { id: 'bonus', label: 'Theme song and face claim' },
];

function statPairs(character: Character): readonly Pair[] {
  const derived = effectiveReserves(character.stats);
  const pairs: Pair[] = [
    ...GRADED_STAT_IDS.map((id) => ({
      label: GRADED_STAT_LABELS[id],
      value: formatStatShort(character.stats.graded[id]),
    })),
    { label: 'CE Reserves', value: CE_RESERVES_LABELS[character.stats.ceReserves] },
  ];
  // Only when Efficiency outranks Output, so an ordinary sheet reads as it always did (§4).
  if (derived.steps > 0) {
    pairs.push({ label: 'Effective reserves', value: CE_RESERVES_LABELS[derived.band], valueTone: 'cursed-400' });
  }
  return pairs;
}

export function characterSheet(character: Character): SheetContent {
  const c = character;
  const technique = c.innateTechnique;
  const flashes = blackFlashTotal(c);

  return {
    title: characterDisplayName(c),
    subtitle: c.nicknames,
    grade: c.grade,
    gradeAbbrev: gradeAbbrev(c.grade),
    facts: [
      { label: 'Grade', value: gradeLabel(c.grade) },
      { label: 'Faction', value: c.faction },
      { label: 'Clan', value: c.clan },
      { label: 'Cursed Rating', value: c.cursedRating },
    ],
    sections: prune([
      {
        id: 'general',
        heading: 'General',
        items: [
          {
            kind: 'pairs',
            pairs: [
              { label: 'Gender', value: c.gender },
              { label: 'Race', value: c.race },
              { label: 'Subdivision', value: c.subdivision },
              { label: 'Age', value: c.age },
              { label: 'Date of birth', value: c.dateOfBirth },
              { label: 'Sexuality', value: c.sexuality },
              { label: 'Nationality', value: c.nationality },
              { label: 'Ethnicity', value: c.ethnicity },
              { label: 'Height', value: c.height },
              { label: 'Hair', value: c.hairColour },
              { label: 'Eyes', value: c.eyeColour },
            ],
          },
        ],
      },
      { id: 'appearance', heading: 'Appearance', items: [{ kind: 'prose', text: c.appearance, maxLines: 7 }] },
      {
        id: 'personal',
        heading: 'Personal',
        items: [
          labelled([
            ['Affiliation', c.affiliation],
            ['Occupation', c.occupation],
            ['Hobbies', c.hobbies],
            ['Likes', c.likes],
            ['Dislikes', c.dislikes],
          ]),
        ],
      },
      { id: 'personality', heading: 'Personality', items: [{ kind: 'prose', text: c.personality, maxLines: 7 }] },
      { id: 'background', heading: 'Backstory', span: true, items: [{ kind: 'prose', text: c.background, maxLines: 12 }] },
      { id: 'stats', heading: 'Stat block', span: true, items: [{ kind: 'pairs', pairs: statPairs(c), columns: 3 }] },
      {
        id: 'technique',
        heading: 'Innate technique',
        span: true,
        items: [
          { kind: 'named', name: technique.name, text: technique.description, maxLines: 8 },
          labelled([
            ...technique.extensions.map((extension, index): [string, string] => [
              technique.extensions.length > 1 ? `Extension ${index + 1}` : 'Extension',
              extension,
            ]),
            ['Maximum', technique.maximum],
            ['Domain Expansion', technique.domainExpansion],
          ]),
        ],
      },
      {
        id: 'energy',
        heading: 'Cursed energy',
        items: [
          labelled([
            ['Applications', c.ceApplications],
            ['Reverse Cursed Technique', c.reverseCursedTechnique === 'none' ? '' : RCT_LABELS[c.reverseCursedTechnique]],
            ['Simple Domain', c.simpleDomain ? 'Yes' : ''],
            ['Black Flashes', flashes > 0 ? String(flashes) : ''],
            ['Heavenly Restriction', c.heavenlyRestriction],
            ['Potential', c.potential],
            ['Mastery', c.mastery],
          ]),
        ],
      },
      {
        id: 'traits',
        heading: 'Traits and defects',
        items: [
          {
            kind: 'list',
            entries: [
              ...c.traits.map((trait) => ({ title: trait.name, detail: trait.effect })),
              ...c.defects.map((defect) => ({ title: `${defect.name} (defect)`, detail: defect.effect })),
            ],
          },
        ],
      },
      {
        id: 'arts',
        heading: 'Arts',
        items: [{ kind: 'list', entries: c.arts.map((art) => ({ title: art.name, detail: art.description })) }],
      },
      {
        id: 'growth',
        heading: 'Awakenings and feats',
        items: [
          {
            kind: 'list',
            entries: [
              ...c.awakenings.map((awakening) => ({ title: awakening.name, detail: awakening.notes })),
              ...c.feats.map((feat) => ({ title: feat, detail: '' })),
            ],
          },
        ],
      },
      {
        id: 'tools',
        heading: 'Cursed tools and arsenal',
        items: [
          {
            kind: 'list',
            entries: c.cursedTools.map((tool) => ({
              title: [tool.name, tool.grade].filter((part) => part.trim()).join(' — '),
              detail: tool.notes,
            })),
          },
          { kind: 'prose', text: c.arsenal, maxLines: 4 },
        ],
      },
      {
        id: 'vows',
        heading: 'Binding vows',
        items: [{ kind: 'list', entries: c.bindingVows.map((vow) => ({ title: '', detail: vow.summary })) }],
      },
      {
        id: 'relationships',
        heading: 'Relationships',
        items: [
          {
            kind: 'list',
            entries: c.relationships.map((relation) => ({
              title: [relation.name, relation.relation].filter((part) => part.trim()).join(' — '),
              detail: relation.notes,
            })),
          },
        ],
      },
      {
        id: 'missions',
        heading: 'Mission log',
        span: true,
        items: [{ kind: 'list', entries: c.missionHistory.map((entry) => ({ title: missionLogLine(entry), detail: '' })) }],
      },
      {
        id: 'bonus',
        heading: 'Theme song and face claim',
        items: [
          {
            kind: 'pairs',
            pairs: [
              { label: 'Theme song', value: c.themeSong },
              { label: 'Face claim', value: c.faceClaim },
            ],
            columns: 2,
          },
        ],
      },
    ]),
    footerLeft: c.affiliation || c.occupation,
    footerRight: c.cursedRating ? `CR ${c.cursedRating}` : '',
  };
}
