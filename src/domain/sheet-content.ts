/**
 * What goes on a full sheet, before anything is drawn.
 *
 * A sheet is a header (name, subtitle, grade, a row of facts) and a run of **sections**, each a
 * heading and some items: pairs, a paragraph, a list, a named technique. The content is worked
 * out here, once, from the record; `sheet-layout.ts` draws it in whichever style was picked. So
 * eight styles cannot disagree about what a sheet says — only about how it looks.
 *
 * ⚠️ **Nothing here calculates a stat** (§4). Stats print as typed; the one derived reading is
 * effective reserves, shown beside the stored band only when it differs, exactly as on the card.
 *
 * ⚠️ **`notes` never appears** on a character or a tool. Notes are the GM's own, and a picture
 * has no spoiler tags (§9). `sheet.test.ts` checks every style for it.
 *
 * Pure (CLAUDE.md §3).
 */

import type { Pair } from './card-blocks';
import { entityDisplayName, type CursedTool } from './entities';
import { gradeAbbrev, gradeLabel, type GradeId } from './grades';

export interface ListEntry {
  readonly title: string;
  readonly detail: string;
}

export type SheetItem =
  | { readonly kind: 'pairs'; readonly pairs: readonly Pair[]; readonly columns?: number }
  | { readonly kind: 'prose'; readonly text: string; readonly maxLines: number }
  | { readonly kind: 'list'; readonly entries: readonly ListEntry[] }
  | { readonly kind: 'named'; readonly name: string; readonly text: string; readonly maxLines: number };

export interface SheetSection {
  readonly id: string;
  readonly heading: string;
  readonly items: readonly SheetItem[];
  /** Runs the full width in a two-column style, rather than taking one column. */
  readonly span?: boolean;
}

export interface SheetContent {
  readonly title: string;
  readonly subtitle: string;
  readonly grade: GradeId;
  /** The short form for the chip and the seal. */
  readonly gradeAbbrev: string;
  /** A row of facts under the name — grade, faction, clan, or grade, form, requirement. */
  readonly facts: readonly Pair[];
  readonly sections: readonly SheetSection[];
  readonly footerLeft: string;
  readonly footerRight: string;
}

/** A section toggle: what the panel's checkbox is labelled. */
export interface SectionChoice {
  readonly id: string;
  readonly label: string;
}

/** Ids every sheet has, beside its sections: the picture and the facts row. */
export const SHEET_PICTURE = 'portrait';
export const SHEET_FACTS = 'facts';

/** Drop an item with nothing in it, and a section left with no items. */
export function prune(sections: readonly SheetSection[]): readonly SheetSection[] {
  return sections
    .map((section) => ({ ...section, items: section.items.filter(hasContent) }))
    .filter((section) => section.items.length > 0);
}

function hasContent(item: SheetItem): boolean {
  switch (item.kind) {
    case 'pairs':
      return item.pairs.some((pair) => pair.value.trim());
    case 'prose':
      return Boolean(item.text.trim());
    case 'list':
      return item.entries.some((entry) => entry.title.trim() || entry.detail.trim());
    case 'named':
      return Boolean(item.name.trim() || item.text.trim());
  }
}

/** The list form of a few labelled lines — for values too long to sit in a pair. */
export function labelled(entries: readonly (readonly [string, string])[]): SheetItem {
  return {
    kind: 'list',
    entries: entries
      .filter(([, detail]) => detail.trim())
      .map(([title, detail]) => ({ title, detail })),
  };
}

export const CURSED_TOOL_SECTIONS: readonly SectionChoice[] = [
  { id: SHEET_PICTURE, label: 'Picture' },
  { id: SHEET_FACTS, label: 'Grade, form and requirement' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'properties', label: 'Properties' },
  { id: 'drawback', label: 'Drawback' },
  { id: 'provenance', label: 'Provenance' },
];

export function cursedToolSheet(tool: CursedTool): SheetContent {
  return {
    title: entityDisplayName(tool),
    subtitle: tool.form,
    grade: tool.grade,
    gradeAbbrev: gradeAbbrev(tool.grade),
    facts: [
      { label: 'Grade', value: gradeLabel(tool.grade) },
      { label: 'Form', value: tool.form },
      { label: 'Requirement', value: tool.ceRequirement },
    ],
    sections: prune([
      { id: 'appearance', heading: 'Appearance', items: [{ kind: 'prose', text: tool.appearance, maxLines: 8 }] },
      {
        id: 'properties',
        heading: 'Properties',
        items: [{ kind: 'list', entries: tool.properties.map((detail) => ({ title: '', detail })) }],
      },
      { id: 'drawback', heading: 'Drawback', items: [{ kind: 'prose', text: tool.drawback, maxLines: 8 }] },
      { id: 'provenance', heading: 'Provenance', items: [{ kind: 'prose', text: tool.provenance, maxLines: 8 }] },
    ]),
    // The grade is already on the chip and the facts; the footer names what the thing is.
    footerLeft: 'Cursed tool',
    footerRight: '',
  };
}
