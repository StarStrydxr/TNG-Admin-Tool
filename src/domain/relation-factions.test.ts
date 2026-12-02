import { describe, expect, it } from 'vitest';

import { createLayout, edgeIndices, positions, settle } from './graph-layout';
import { FACTION_KEYS, factionAnchors, factionOf } from './relation-factions';
import { DEFAULT_RELATIONS_VIEW, parseRelationsView } from './relations-view';
import { parseSettings } from './settings-parse';

describe('reading a side from free text', () => {
  it.each([
    ['Sorcerers', 'sorcerers'],
    ['sorcerer', 'sorcerers'],
    ['  CURSE USERS ', 'curse-users'],
    ['Curse', 'curses'],
    ['UN-PACT', 'un-pact'],
    ['Delta Force', 'deltaforce'],
    ['Neutral', 'neutral'],
    ['Jujutsu High', 'other'],
    ['', 'none'],
  ])('reads "%s" as %s', (text, key) => {
    expect(factionOf(text)).toBe(key);
  });

  it('covers every side the sheets offer, and two catch-alls', () => {
    expect(FACTION_KEYS).toHaveLength(8);
  });
});

describe('clustering by faction', () => {
  const nodes = [
    ...Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, faction: 'sorcerers' as const })),
    ...Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, faction: 'curses' as const })),
    { id: 'clan', faction: 'none' as const },
  ];

  it('gives every node of a side the same point, and No side the centre', () => {
    const anchors = factionAnchors(nodes);
    expect(anchors.get('s0')).toEqual(anchors.get('s5'));
    expect(anchors.get('s0')).not.toEqual(anchors.get('c0'));
    expect(anchors.get('clan')).toEqual({ x: 0, y: 0 });
  });

  it('settles each side nearer its own point than the other side\'s', () => {
    const anchors = factionAnchors(nodes);
    const state = createLayout(nodes.map((n) => n.id), undefined, undefined, anchors);
    settle(state, edgeIndices(state, []));
    const at = positions(state);
    const centre = (prefix: string) => {
      const own = [...at].filter(([id]) => id.startsWith(prefix)).map(([, p]) => p);
      return { x: own.reduce((a, p) => a + p.x, 0) / own.length, y: own.reduce((a, p) => a + p.y, 0) / own.length };
    };
    const s = centre('s');
    const c = centre('c');
    const sa = anchors.get('s0')!;
    expect(Math.hypot(s.x - sa.x, s.y - sa.y)).toBeLessThan(Math.hypot(c.x - sa.x, c.y - sa.y));
  });
});

describe('the map\'s display settings', () => {
  it('are absent from an older config and parse to the defaults', () => {
    expect(parseSettings({}).relationsView).toEqual(DEFAULT_RELATIONS_VIEW);
  });

  it('keep the node size inside its range and refuse unknown choices', () => {
    expect(parseRelationsView({ nodeScale: 9 }).nodeScale).toBe(1.8);
    expect(parseRelationsView({ nodeScale: 0.1 }).nodeScale).toBe(0.6);
    expect(parseRelationsView({ labels: 'sometimes', factionMark: 'glitter' })).toEqual(DEFAULT_RELATIONS_VIEW);
    expect(parseRelationsView({ factionMark: 'ring', legendFolded: true, clusterByFaction: true })).toMatchObject({
      factionMark: 'ring',
      legendFolded: true,
      clusterByFaction: true,
    });
  });
});
