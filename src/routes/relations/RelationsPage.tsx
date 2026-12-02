import { useCallback, useEffect, useMemo, useState } from 'react';

import { DisplaySection } from '../../components/relations/DisplaySection';
import { NodeDetails } from '../../components/relations/NodeDetails';
import { NodeMap } from '../../components/relations/NodeMap';
import { RelationsLegend } from '../../components/relations/RelationsLegend';
import type { Character } from '../../domain/character';
import type { SavedEntity } from '../../domain/entities';
import { LINK_KIND_LABELS } from '../../domain/links';
import { FACTION_KEYS, FACTION_KEY_LABELS, factionAnchors, type FactionKey } from '../../domain/relation-factions';
import {
  RELATION_TYPES,
  buildRelationGraph,
  filterGraph,
  neighbours,
  type GraphNode,
  type NodeKind,
  type RelationType,
} from '../../domain/relations';
import { useSettings } from '../../hooks/useSettings';
import { readImage } from '../../services/images';
import { listAllRecords } from '../../services/storage';

/**
 * The Relations page: the vault drawn as a map (`domain/relations.ts` says where every tie
 * comes from). The map in the middle, its legend-as-filter on the left, the selected record
 * and its ties on the right.
 *
 * Read when the page opens and on Refresh, not live — editing a sheet elsewhere and coming
 * back shows the change, which is how every other page here treats the files on disk.
 */

const kindLabel = (node: GraphNode) =>
  node.kind === 'unresolved' ? 'Not in the vault' : LINK_KIND_LABELS[node.kind];

/** The order kinds are listed in the legend: people, then postings, then everything else. */
const KIND_ORDER: readonly NodeKind[] = ['pc', 'npc', 'unresolved', 'mission', 'clan', 'bounty', 'curse', 'cursed-object', 'cursed-tool', 'technique', 'shikigami', 'lore', 'trait', 'defect'];

function reducedMotion(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset['reducedMotion'] === 'true';
}

export function RelationsPage() {
  const { settings, setRelationsView } = useSettings();
  const display = settings.relationsView;
  const [records, setRecords] = useState<readonly (SavedEntity | Character)[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [types, setTypes] = useState<ReadonlySet<RelationType>>(new Set(RELATION_TYPES));
  const [hiddenKinds, setHiddenKinds] = useState<ReadonlySet<NodeKind>>(new Set());
  const [hiddenSides, setHiddenSides] = useState<ReadonlySet<FactionKey>>(new Set());
  const [orphans, setOrphans] = useState(false);
  const [images, setImages] = useState<ReadonlyMap<string, string>>(new Map());

  const load = useCallback(() => {
    setError(null);
    listAllRecords()
      .then(setRecords)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)));
  }, []);
  useEffect(load, [load]);

  const graph = useMemo(() => buildRelationGraph(records ?? [], settings.role), [records, settings.role]);

  const kinds = useMemo(() => {
    const counts = new Map<NodeKind, number>();
    for (const node of graph.nodes) counts.set(node.kind, (counts.get(node.kind) ?? 0) + 1);
    return KIND_ORDER.filter((kind) => counts.has(kind)).map((kind) => ({
      key: kind,
      label: kind === 'unresolved' ? 'Not in the vault' : LINK_KIND_LABELS[kind],
      count: counts.get(kind) ?? 0,
    }));
  }, [graph]);
  const shownKinds = useMemo(
    () => new Set(kinds.map((entry) => entry.key).filter((kind) => !hiddenKinds.has(kind))),
    [kinds, hiddenKinds],
  );

  // Sides, as the records name them — only those present, in the sheets' own order.
  const sides = useMemo(() => {
    const counts = new Map<FactionKey, number>();
    for (const node of graph.nodes) counts.set(node.side, (counts.get(node.side) ?? 0) + 1);
    return FACTION_KEYS.filter((key) => counts.has(key)).map((key) => ({ key, label: FACTION_KEY_LABELS[key], count: counts.get(key) ?? 0 }));
  }, [graph]);
  const shownSides = useMemo(
    () => new Set(sides.map((entry) => entry.key).filter((key) => !hiddenSides.has(key))),
    [sides, hiddenSides],
  );

  const typeCounts = useMemo(() => {
    const counts = new Map<RelationType, number>();
    for (const edge of graph.edges) counts.set(edge.type, (counts.get(edge.type) ?? 0) + 1);
    return counts;
  }, [graph]);

  const shown = useMemo(
    () => filterGraph(graph, { kinds: shownKinds, types, sides: shownSides, orphans }),
    [graph, shownKinds, types, shownSides, orphans],
  );
  const anchors = useMemo(
    () => (display.clusterByFaction ? factionAnchors(shown.nodes.map((node) => ({ id: node.id, faction: node.side }))) : null),
    [display.clusterByFaction, shown],
  );
  const ties = useMemo(() => neighbours(shown), [shown]);
  const nodes = useMemo(() => new Map(shown.nodes.map((node) => [node.id, node])), [shown]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return new Set(shown.nodes.filter((node) => node.name.toLowerCase().includes(q)).map((node) => node.id));
  }, [query, shown]);

  // Pictures for whatever is on the map, read once each (the image service caches them).
  useEffect(() => {
    let cancelled = false;
    for (const node of shown.nodes) {
      if (!node.image || images.has(node.id)) continue;
      void readImage(node.image).then((url) => {
        if (!cancelled && url) setImages((current) => new Map(current).set(node.id, url));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [shown, images]);

  const selected = selectedId ? nodes.get(selectedId) ?? null : null;
  const still = reducedMotion();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[14rem] flex-1 flex-col gap-1">
          <span className="text-xs text-ash-400">Find</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              const first = matches ? [...matches][0] : undefined;
              if (event.key === 'Enter' && first) setSelectedId(first);
            }}
            placeholder="A name — everything else fades; Enter selects the first"
            className="w-full rounded-md border border-void-700 bg-void-850 px-2.5 py-1.5 text-sm text-ash-100 outline-none placeholder:text-ash-500 focus:border-cursed-500"
          />
        </label>
        <button type="button" onClick={load} className="rounded-md border border-void-600 px-3 py-1.5 text-sm text-ash-300 transition-colors hover:bg-void-800 hover:text-ash-100">
          Refresh
        </button>
      </div>

      {error ? <p className="text-sm text-blood-500">The vault could not be read: {error}</p> : null}

      <div
        className={[
          'grid h-[min(72vh,52rem)] min-h-[28rem] gap-3',
          display.legendFolded ? 'grid-cols-[2.5rem_minmax(0,1fr)_16rem]' : 'grid-cols-[13.5rem_minmax(0,1fr)_16rem]',
        ].join(' ')}
      >
        {/* Folds to a strip, so the map can have the room (Dan: "shrink the tags section"). */}
        <aside
          id="relations-legend"
          className={['rounded-lg border border-void-800 bg-void-900', display.legendFolded ? 'flex flex-col items-center py-2' : 'overflow-y-auto p-3 pt-2'].join(' ')}
        >
          <button
            type="button"
            onClick={() => setRelationsView({ legendFolded: !display.legendFolded })}
            aria-expanded={!display.legendFolded}
            aria-controls="relations-legend"
            title={display.legendFolded ? 'Show the legend and filters' : 'Fold the legend away'}
            className={[
              'flex items-center gap-1.5 rounded-md text-xs text-ash-400 transition-colors hover:bg-void-800 hover:text-ash-100',
              display.legendFolded ? 'h-8 w-8 justify-center' : 'mb-1 w-full px-1.5 py-1',
            ].join(' ')}
          >
            <svg viewBox="0 0 16 16" className={['h-3.5 w-3.5 shrink-0', display.legendFolded ? 'rotate-180' : ''].join(' ')} aria-hidden focusable="false">
              <path d="M8.5 3.5 4 8l4.5 4.5M12.5 3.5 8 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {display.legendFolded ? <span className="sr-only">Show the legend and filters</span> : 'Fold away'}
          </button>
          {display.legendFolded ? (
            <span className="mt-3 text-xs text-ash-500 [writing-mode:vertical-rl]">Legend and filters</span>
          ) : (
            <RelationsLegend
              types={types}
              onTypes={setTypes}
              typeCounts={typeCounts}
              kinds={kinds}
              shownKinds={shownKinds}
              onKinds={(next) => setHiddenKinds(new Set(kinds.map((entry) => entry.key).filter((kind) => !next.has(kind))))}
              sides={sides}
              shownSides={shownSides}
              onSides={(next) => setHiddenSides(new Set(sides.map((entry) => entry.key).filter((key) => !next.has(key))))}
              orphans={orphans}
              onOrphans={setOrphans}
              display={<DisplaySection view={display} onChange={setRelationsView} />}
            />
          )}
        </aside>

        <div className="relative overflow-hidden rounded-lg border border-void-800 bg-void-950">
          {records === null && !error ? (
            <p className="absolute inset-0 grid place-items-center text-sm text-ash-500">Reading the vault…</p>
          ) : (
            <NodeMap
              graph={shown}
              images={images}
              selectedId={selected ? selected.id : null}
              onSelect={setSelectedId}
              matches={matches}
              still={still}
              kindLabel={kindLabel}
              view={display}
              anchors={anchors}
            />
          )}
          <p className="pointer-events-none absolute bottom-2 left-3 text-xs text-ash-500">
            Drag to move, wheel or + and − to zoom, point at a record to light up its ties.
          </p>
        </div>

        <aside className="overflow-y-auto rounded-lg border border-void-800 bg-void-900 p-3">
          {selected ? (
            <NodeDetails
              node={selected}
              image={images.get(selected.id)}
              edges={ties.get(selected.id) ?? []}
              nodes={nodes}
              kindLabel={kindLabel}
              onSelect={setSelectedId}
            />
          ) : (
            <div className="text-sm leading-relaxed text-ash-500">
              <p className="text-ash-300">Pick a record to see its ties.</p>
              <p className="mt-2">
                Ties come from what the vault already says: each sheet&apos;s Relationships, its
                Mission log, its Clan line, and the links on any record. A name the vault does not
                hold shows faint, as a placeholder to fill in.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
