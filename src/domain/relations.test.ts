import { describe, expect, it } from 'vitest';

import { createCharacter, type Character } from './character';
import { parseEntity } from './entities-parse';
import type { SavedEntity } from './entities';
import {
  RELATION_TYPES,
  buildRelationGraph,
  degrees,
  filterGraph,
  neighbours,
  relationType,
  type NodeKind,
} from './relations';

const NOW = '2026-12-02T00:00:00.000Z';

function person(id: string, name: string, patch: Partial<Character> = {}): Character {
  return { ...createCharacter({ id, kind: 'pc', name, grade: 'grade-2', now: NOW }), ...patch };
}

function entity(raw: Record<string, unknown>): SavedEntity {
  const parsed = parseEntity(raw, String(raw['id']));
  if (!parsed) throw new Error('fixture did not parse');
  return parsed;
}

const walker = person('walker', 'Walker Masami', {
  faction: 'Sorcerers',
  clan: 'Masami',
  portrait: 'walker.jpg',
  relationships: [
    { id: 'r1', name: 'Aoi Kurose', relation: 'Rival', notes: '' },
    { id: 'r2', name: 'Hana Masami', relation: 'older sister', notes: '' },
    { id: 'r3', name: 'Somebody Unwritten', relation: 'Owes him money', notes: '' },
  ],
  missionHistory: [
    { id: 'm1', title: 'The Sendai Recovery', date: '', outcome: 'success', mvp: true, cr: '', notes: '' },
    { id: 'm2', title: 'A mission nobody saved', date: '', outcome: 'failure', mvp: false, cr: '', notes: '' },
  ],
});
const aoi = person('aoi', 'Aoi Kurose', {
  faction: 'sorcerer',
  relationships: [{ id: 'r4', name: 'walker masami', relation: 'rival, grudgingly', notes: '' }],
});
const hana = person('hana', 'Hana Masami', { kind: 'npc', faction: 'SORCERERS' });
const sendai = entity({ kind: 'mission', id: 'sendai', name: 'The Sendai Recovery', image: 'sendai.jpg', links: [{ id: 'hana', kind: 'npc', label: 'Hana', note: 'client' }] });
const secret = entity({ kind: 'mission', id: 'secret', name: 'Owner Eyes Only', minRole: 'owner', links: [{ id: 'walker', kind: 'pc', label: 'Walker', note: '' }] });
const clan = entity({ kind: 'clan', id: 'masami-clan', name: 'Masami Clan' });

const RECORDS = [walker, aoi, hana, sendai, secret, clan];

describe('reading a relation', () => {
  it.each([
    ['older sister', 'family'],
    ['Step-brother', 'family'],
    ['grandmother', 'family'],
    ['girlfriend', 'partner'],
    ['ex-wife', 'partner'],
    ['Sensei', 'mentor'],
    ['his student', 'mentor'],
    ['best friend', 'ally'],
    ['teammate', 'ally'],
    ['Rival', 'rival'],
    ['sworn enemy', 'enemy'],
    ['Owes him money', 'relation'],
    ['', 'relation'],
  ])('reads "%s" as %s', (text, type) => {
    expect(relationType(text)).toBe(type);
  });

  it('labels every type', () => {
    expect(RELATION_TYPES).toHaveLength(10);
  });
});

describe('the relations graph', () => {
  const graph = buildRelationGraph(RECORDS, 'admin');
  const edge = (a: string, b: string) =>
    graph.edges.find((e) => (e.source === a && e.target === b) || (e.source === b && e.target === a));

  it('makes a node of every character and every visible record, with its picture', () => {
    const byId = new Map(graph.nodes.map((node) => [node.id, node]));
    expect(byId.get('walker')?.image).toBe('walker.jpg');
    expect(byId.get('sendai')?.image).toBe('sendai.jpg');
    expect(byId.has('masami-clan')).toBe(true);
  });

  // §4a: a record above the viewer's rank is not a node, and its links go with it.
  it('leaves out what the viewing rank cannot see', () => {
    expect(graph.nodes.some((node) => node.id === 'secret')).toBe(false);
    expect(graph.edges.some((e) => e.source === 'secret' || e.target === 'secret')).toBe(false);
    expect(buildRelationGraph(RECORDS, 'owner').nodes.some((node) => node.id === 'secret')).toBe(true);
  });

  it('matches a relationship by name, whatever the case, and types it', () => {
    expect(edge('walker', 'hana')?.type).toBe('family');
    expect(edge('walker', 'aoi')?.type).toBe('rival');
  });

  it('draws a tie written on both sheets once, as mutual', () => {
    const rivals = graph.edges.filter((e) => e.type === 'rival');
    expect(rivals).toHaveLength(1);
    expect(rivals[0]?.mutual).toBe(true);
    expect(rivals[0]?.label).toBe('Rival / rival, grudgingly');
  });

  it('joins a character to a mission they logged, with how it went', () => {
    const went = edge('walker', 'sendai');
    expect(went?.type).toBe('mission');
    expect(went?.label).toBe('succeeded, MVP');
  });

  it('makes an unresolved node for a name the vault does not hold', () => {
    const ghosts = graph.nodes.filter((node) => node.kind === 'unresolved').map((node) => node.name);
    expect(ghosts.sort()).toEqual(['A mission nobody saved', 'Somebody Unwritten']);
  });

  it('joins a character to their clan record, with or without "Clan"', () => {
    expect(edge('walker', 'masami-clan')?.type).toBe('clan');
  });

  it('carries a record\'s own links, typed by their note where it says one', () => {
    expect(edge('sendai', 'hana')?.type).toBe('linked');
  });

  it('counts and lists each node\'s ties', () => {
    expect(degrees(graph).get('walker')).toBe(6);
    expect(neighbours(graph).get('aoi')).toHaveLength(1);
  });
});

describe('filtering the graph', () => {
  const graph = buildRelationGraph(RECORDS, 'admin');
  const every = new Set(graph.nodes.map((node) => node.kind));

  it('drops a hidden type\'s edges, and records left with none', () => {
    const onlyFamily = filterGraph(graph, { kinds: every, types: new Set(['family']), orphans: false });
    expect(onlyFamily.edges.map((e) => e.type)).toEqual(['family']);
    expect(onlyFamily.nodes.map((n) => n.id).sort()).toEqual(['hana', 'walker']);
  });

  it('keeps unlinked records when asked to', () => {
    const lonely = filterGraph(graph, { kinds: every, types: new Set(), orphans: true });
    expect(lonely.nodes).toHaveLength(graph.nodes.length);
    expect(lonely.edges).toEqual([]);
  });

  it('shows only the sides asked for, and every side when none are named', () => {
    const sorcerers = filterGraph(graph, { kinds: every, types: new Set(RELATION_TYPES), sides: new Set(['sorcerers']), orphans: true });
    expect(sorcerers.nodes.map((n) => n.id).sort()).toEqual(['aoi', 'hana', 'walker']);
    expect(filterGraph(graph, { kinds: every, types: new Set(RELATION_TYPES), orphans: true }).nodes).toHaveLength(graph.nodes.length);
  });

  it('reads each node\'s side, and gives records without one None', () => {
    const side = new Map(graph.nodes.map((n) => [n.id, n.side]));
    expect(side.get('walker')).toBe('sorcerers');
    expect(side.get('masami-clan')).toBe('none');
  });

  it('drops a hidden kind\'s nodes and every edge to them', () => {
    const kinds = new Set<NodeKind>([...every].filter((kind) => kind !== 'unresolved'));
    const shown = filterGraph(graph, { kinds, types: new Set(RELATION_TYPES), orphans: true });
    expect(shown.nodes.some((n) => n.kind === 'unresolved')).toBe(false);
    expect(shown.edges.every((e) => !e.source.startsWith('unresolved') && !e.target.startsWith('unresolved'))).toBe(true);
  });
});
