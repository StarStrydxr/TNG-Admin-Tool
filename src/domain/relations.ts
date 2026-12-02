/**
 * The relations map, as data: who and what is connected to whom, and how (Dan, 2 Dec 2026 —
 * "an Obsidian like Nodemap with the nodes being the image of the character or mission,
 * showing links of different types").
 *
 * **Built from what the vault already holds; nothing new is stored.** Four sources:
 *
 * | Edge        | From                                                                        |
 * |-------------|-----------------------------------------------------------------------------|
 * | Relations   | A sheet's Relationships list. The name is matched to a vault character and  |
 * |             | the free-text relation sorted into a type by `relationType`.                |
 * | Went on     | A Mission log entry whose title is a saved mission's name.                  |
 * | Clan        | A sheet's Clan line matched to a clan record ("Masami" or "Masami Clan").   |
 * | Linked      | The cross-links on any record (`domain/links.ts`), typed by their note when |
 * |             | the note says a relation ("rival", "client"…), plain Linked otherwise.      |
 *
 * A Relationships name or a Mission log title that matches nothing becomes an **unresolved**
 * node — Obsidian's grey, unwritten note — so a sheet that mentions someone never entered
 * still shows the tie, and the map shows what is missing from the vault.
 *
 * ⚠️ **The rank filter applies** (CLAUDE.md §4a): a record the viewer's rank cannot see is not
 * a node, and nothing links to it. Characters carry no rank and are always shown.
 *
 * Pure (§3).
 */

import { characterDisplayName, type Character, type MissionOutcome } from './character';
import { entityDisplayName, entityGrade, type EntityKind, type SavedEntity } from './entities';
import type { GradeId } from './grades';
import { factionOf, type FactionKey } from './relation-factions';
import { canSee, type Role } from './roles';

export type RelationType =
  | 'family'
  | 'partner'
  | 'mentor'
  | 'ally'
  | 'rival'
  | 'enemy'
  | 'relation'
  | 'mission'
  | 'clan'
  | 'linked';

export const RELATION_TYPES: readonly RelationType[] = [
  'family',
  'partner',
  'mentor',
  'ally',
  'rival',
  'enemy',
  'relation',
  'mission',
  'clan',
  'linked',
];

export const RELATION_TYPE_LABELS: Record<RelationType, string> = {
  family: 'Family',
  partner: 'Partner',
  mentor: 'Mentor and student',
  ally: 'Ally or friend',
  rival: 'Rival',
  enemy: 'Enemy',
  relation: 'Other relation',
  mission: 'Went on',
  clan: 'Clan',
  linked: 'Linked record',
};

/**
 * Keywords per type, checked **in this order** — "girlfriend" is a partner before it is a
 * friend, "ex-wife" a partner before family. Whole words or word starts, so "grandmother"
 * and "step-brother" match and "brotherhood" would too (rare enough to accept).
 */
const KEYWORDS: readonly (readonly [RelationType, readonly string[]])[] = [
  ['partner', ['partner', 'lover', 'girlfriend', 'boyfriend', 'spouse', 'wife', 'husband', 'fianc', 'crush', 'romance', 'dating', 'beloved', 'ex']],
  ['family', ['mother', 'father', 'mom', 'mum', 'dad', 'parent', 'son', 'daughter', 'child', 'sister', 'brother', 'sibling', 'twin', 'cousin', 'uncle', 'aunt', 'niece', 'nephew', 'grand', 'family', 'kin', 'heir', 'adopt', 'step']],
  ['mentor', ['mentor', 'teacher', 'sensei', 'master', 'student', 'pupil', 'apprentice', 'protég', 'proteg', 'trainee', 'instructor', 'senpai', 'kohai', 'tutor', 'disciple']],
  ['enemy', ['enemy', 'nemesis', 'foe', 'hate', 'killer', 'murder', 'hunt', 'betray', 'vendetta', 'grudge']],
  ['rival', ['rival', 'competitor', 'adversary']],
  ['ally', ['ally', 'friend', 'comrade', 'teammate', 'team', 'colleague', 'classmate', 'squad', 'partner-in', 'companion', 'bodyguard', 'retainer', 'subordinate', 'superior', 'boss', 'employer']],
];

/** The type a free-text relation reads as. Anything unrecognised is plain `relation`. */
export function relationType(text: string): RelationType {
  const words = text.toLowerCase().split(/[^a-zé]+/).filter(Boolean);
  for (const [type, keys] of KEYWORDS) {
    if (words.some((word) => keys.some((key) => (key.length <= 3 ? word === key : word.startsWith(key))))) {
      return type;
    }
  }
  return 'relation';
}

export type NodeKind = 'pc' | 'npc' | EntityKind | 'unresolved';

export interface GraphNode {
  readonly id: string;
  readonly kind: NodeKind;
  readonly name: string;
  /** Stored image file name — a portrait or a record's picture — or '' for none. */
  readonly image: string;
  readonly grade: GradeId | null;
  /** The side as written — a sheet's Affiliation, a mission's Open To — for the detail panel. */
  readonly faction: string;
  /** The same, read into one of the known sides (`relation-factions.ts`), for marks and filters. */
  readonly side: FactionKey;
}

export interface GraphEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
  readonly type: RelationType;
  /** What the edge says when hovered: the relation as written, an outcome, a link note. */
  readonly label: string;
  /** False for a link that points one way only — a mentor tie, a link from one record. */
  readonly mutual: boolean;
}

export interface RelationGraph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
}

const key = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

const OUTCOME_WORDS: Record<MissionOutcome, string> = {
  success: 'succeeded',
  failure: 'failed',
  unresolved: 'unresolved',
};

function isCharacter(record: SavedEntity | Character): record is Character {
  return record.kind === 'pc' || record.kind === 'npc';
}

export function buildRelationGraph(
  records: readonly (SavedEntity | Character)[],
  viewer: Role,
): RelationGraph {
  const characters = records.filter(isCharacter);
  const entities = records.filter((record): record is SavedEntity => !isCharacter(record) && canSee(viewer, record.minRole));

  const nodes = new Map<string, GraphNode>();
  for (const character of characters) {
    nodes.set(character.id, {
      id: character.id,
      kind: character.kind,
      name: characterDisplayName(character),
      image: character.portrait,
      grade: character.grade,
      faction: character.faction,
      side: factionOf(character.faction),
    });
  }
  for (const entity of entities) {
    nodes.set(entity.id, {
      id: entity.id,
      kind: entity.kind,
      name: entityDisplayName(entity),
      image: entity.image,
      grade: entityGrade(entity),
      faction: entity.kind === 'mission' ? entity.faction : '',
      side: entity.kind === 'mission' ? factionOf(entity.faction) : 'none',
    });
  }

  const charactersByName = new Map(characters.map((c) => [key(characterDisplayName(c)), c.id]));
  const missionsByName = new Map(
    entities.filter((e) => e.kind === 'mission').map((e) => [key(entityDisplayName(e)), e.id]),
  );
  const clansByName = new Map<string, string>();
  for (const clan of entities.filter((e) => e.kind === 'clan')) {
    const name = key(entityDisplayName(clan));
    clansByName.set(name, clan.id);
    clansByName.set(name.replace(/ clan$/, ''), clan.id);
  }

  /** A node for a name nothing matched, shared by everyone who mentions it. */
  const unresolved = (name: string, kind: 'person' | 'mission'): string => {
    const id = `unresolved:${kind}:${key(name)}`;
    if (!nodes.has(id)) {
      nodes.set(id, { id, kind: 'unresolved', name: name.trim(), image: '', grade: null, faction: '', side: 'none' });
    }
    return id;
  };

  const edges = new Map<string, GraphEdge>();
  const add = (source: string, target: string, type: RelationType, label: string, directed: boolean) => {
    if (source === target) return;
    // One edge per pair and type. The same tie written on both sheets is one line, mutual.
    const [a, b] = source < target ? [source, target] : [target, source];
    const id = `${a}|${b}|${type}`;
    const existing = edges.get(id);
    if (existing) {
      const mutual = existing.mutual || existing.source !== source || !directed;
      const merged = existing.label === label || !label ? existing.label : [existing.label, label].filter(Boolean).join(' / ');
      edges.set(id, { ...existing, mutual, label: merged });
      return;
    }
    edges.set(id, { id, source, target, type, label, mutual: !directed });
  };

  for (const character of characters) {
    for (const tie of character.relationships) {
      if (!tie.name.trim()) continue;
      const target = charactersByName.get(key(tie.name)) ?? unresolved(tie.name, 'person');
      const type = relationType(tie.relation);
      add(character.id, target, type, tie.relation.trim(), type === 'mentor');
    }
    for (const entry of character.missionHistory) {
      if (!entry.title.trim()) continue;
      const target = missionsByName.get(key(entry.title)) ?? unresolved(entry.title, 'mission');
      const label = [OUTCOME_WORDS[entry.outcome], entry.mvp ? 'MVP' : ''].filter(Boolean).join(', ');
      add(character.id, target, 'mission', label, true);
    }
    const clan = clansByName.get(key(character.clan)) ?? clansByName.get(key(character.clan).replace(/ clan$/, ''));
    if (character.clan.trim() && clan) add(character.id, clan, 'clan', character.clan.trim(), true);
  }

  for (const entity of entities) {
    for (const link of entity.links) {
      // A link to a record this rank cannot see stays hidden with it.
      if (!nodes.has(link.id)) continue;
      const typed = relationType(link.note);
      add(entity.id, link.id, typed === 'relation' ? 'linked' : typed, link.note.trim(), true);
    }
  }

  return { nodes: [...nodes.values()], edges: [...edges.values()] };
}

/** How many edges touch each node — for sizing, and for "hide unlinked". */
export function degrees(graph: RelationGraph): ReadonlyMap<string, number> {
  const count = new Map<string, number>(graph.nodes.map((node) => [node.id, 0]));
  for (const edge of graph.edges) {
    count.set(edge.source, (count.get(edge.source) ?? 0) + 1);
    count.set(edge.target, (count.get(edge.target) ?? 0) + 1);
  }
  return count;
}

export interface GraphFilter {
  readonly kinds: ReadonlySet<NodeKind>;
  readonly types: ReadonlySet<RelationType>;
  /** Sides to show. Absent means every side — a filter written before factions still works. */
  readonly sides?: ReadonlySet<FactionKey>;
  /** Show records with no edge left after the other filters. Obsidian's "orphans". */
  readonly orphans: boolean;
}

/** The graph as the filters leave it: edges of hidden types and to hidden nodes go too. */
export function filterGraph(graph: RelationGraph, filter: GraphFilter): RelationGraph {
  const kept = graph.nodes.filter(
    (node) => filter.kinds.has(node.kind) && (filter.sides === undefined || filter.sides.has(node.side)),
  );
  const ids = new Set(kept.map((node) => node.id));
  const edges = graph.edges.filter(
    (edge) => filter.types.has(edge.type) && ids.has(edge.source) && ids.has(edge.target),
  );
  if (filter.orphans) return { nodes: kept, edges };
  const linked = new Set(edges.flatMap((edge) => [edge.source, edge.target]));
  return { nodes: kept.filter((node) => linked.has(node.id)), edges };
}

/** Each node's neighbours, for highlighting and the detail panel. */
export function neighbours(graph: RelationGraph): ReadonlyMap<string, readonly GraphEdge[]> {
  const out = new Map<string, GraphEdge[]>();
  for (const edge of graph.edges) {
    for (const end of [edge.source, edge.target]) {
      const list = out.get(end) ?? [];
      list.push(edge);
      out.set(end, list);
    }
  }
  return out;
}
