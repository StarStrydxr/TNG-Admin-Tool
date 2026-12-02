/**
 * Factions on the relations map: which side a node is on, read from free text.
 *
 * A sheet's Affiliation and a mission's Open To are free text (CLAUDE.md §4 — factions are the
 * server's content), so "Sorcerer", "sorcerers" and "SORCERERS" all have to land on the same
 * side, and anything else is kept apart as Other rather than guessed at. Records that carry no
 * side at all — clans, curses, lore, unresolved names — are None.
 *
 * Pure (§3).
 */

import type { Point } from './graph-layout';

export type FactionKey =
  | 'sorcerers'
  | 'curse-users'
  | 'curses'
  | 'un-pact'
  | 'deltaforce'
  | 'neutral'
  | 'other'
  | 'none';

export const FACTION_KEYS: readonly FactionKey[] = [
  'sorcerers',
  'curse-users',
  'curses',
  'un-pact',
  'deltaforce',
  'neutral',
  'other',
  'none',
];

export const FACTION_KEY_LABELS: Record<FactionKey, string> = {
  sorcerers: 'Sorcerers',
  'curse-users': 'Curse Users',
  curses: 'Curses',
  'un-pact': 'UN-PACT',
  deltaforce: 'Deltaforce',
  neutral: 'Neutral',
  other: 'Another side',
  none: 'No side',
};

const ALIASES: Readonly<Record<string, FactionKey>> = {
  sorcerer: 'sorcerers',
  sorcerers: 'sorcerers',
  'curse user': 'curse-users',
  'curse users': 'curse-users',
  'curse-user': 'curse-users',
  'curse-users': 'curse-users',
  curse: 'curses',
  curses: 'curses',
  'un-pact': 'un-pact',
  unpact: 'un-pact',
  'un pact': 'un-pact',
  deltaforce: 'deltaforce',
  'delta force': 'deltaforce',
  neutral: 'neutral',
};

/** The side a piece of free text names. Blank is None; anything unrecognised is Other. */
export function factionOf(text: string): FactionKey {
  const key = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!key) return 'none';
  return ALIASES[key] ?? 'other';
}

/**
 * Where each side gathers when the map is clustered by faction: the sides evenly round a
 * circle sized to the graph, No side in the middle. Every node of a side shares its point, and
 * the layout pulls toward it instead of toward the centre.
 */
export function factionAnchors(
  nodes: readonly { readonly id: string; readonly faction: FactionKey }[],
): ReadonlyMap<string, Point> {
  const present = FACTION_KEYS.filter((key) => key !== 'none' && nodes.some((node) => node.faction === key));
  const radius = Math.max(220, Math.sqrt(nodes.length) * 70);
  const spots = new Map<FactionKey, Point>([['none', { x: 0, y: 0 }]]);
  present.forEach((key, i) => {
    const angle = (i / present.length) * Math.PI * 2 - Math.PI / 2;
    spots.set(key, { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
  });
  return new Map(nodes.map((node) => [node.id, spots.get(node.faction) ?? { x: 0, y: 0 }]));
}
