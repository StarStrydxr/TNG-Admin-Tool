import type { RelationType } from '../../domain/relations';

/**
 * How each kind of tie is drawn.
 *
 * ⚠️ **Never colour alone** (CLAUDE.md §9 — and there are only so many tokens). Every type has
 * its own pair of colour *and* line pattern, so the legend still tells them apart in a theme
 * where two tokens sit close, and for anyone who does not see the difference. Three families:
 * blood for the personal (family, partner, enemy), the accent for the professional (ally,
 * rival, mentor), ash for the records (missions, clans, links).
 */
export interface EdgeStyle {
  /** A `stroke-*` token class. */
  readonly stroke: string;
  /** The same colour as a `bg-*` class, for the legend swatch's chevron. */
  readonly fill: string;
  readonly width: number;
  /** SVG `stroke-dasharray`; '' is solid. */
  readonly dash: string;
}

export const EDGE_STYLES: Record<RelationType, EdgeStyle> = {
  family: { stroke: 'stroke-blood-500', fill: 'fill-blood-500', width: 2.4, dash: '' },
  partner: { stroke: 'stroke-blood-500', fill: 'fill-blood-500', width: 2.4, dash: '1 5' },
  enemy: { stroke: 'stroke-blood-500', fill: 'fill-blood-500', width: 2, dash: '9 5' },
  ally: { stroke: 'stroke-cursed-400', fill: 'fill-cursed-400', width: 2, dash: '' },
  rival: { stroke: 'stroke-cursed-400', fill: 'fill-cursed-400', width: 2, dash: '9 5' },
  mentor: { stroke: 'stroke-cursed-400', fill: 'fill-cursed-400', width: 2.4, dash: '1 5' },
  relation: { stroke: 'stroke-ash-400', fill: 'fill-ash-400', width: 1.6, dash: '' },
  mission: { stroke: 'stroke-ash-300', fill: 'fill-ash-300', width: 1.6, dash: '7 3 1.5 3' },
  clan: { stroke: 'stroke-ash-500', fill: 'fill-ash-500', width: 3.4, dash: '' },
  linked: { stroke: 'stroke-ash-500', fill: 'fill-ash-500', width: 1.5, dash: '3 4' },
};
