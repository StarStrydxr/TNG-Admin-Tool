import type { ReactNode } from 'react';

import type { FactionKey } from '../../domain/relation-factions';
import { RELATION_TYPES, RELATION_TYPE_LABELS, type NodeKind, type RelationType } from '../../domain/relations';
import { EDGE_STYLES } from './edgeStyles';
import { FACTION_RINGS, FactionEmblem } from './FactionMark';

/**
 * The legend is also the filter, as Obsidian's groups are: each line sample is a checkbox that
 * shows or hides that kind of tie, and kinds of record and sides are hidden the same way. Each
 * section folds on its own (Dan: "the ability to shrink the tags section"), and the whole panel
 * folds to a strip from the page.
 */

interface Count<T> {
  readonly key: T;
  readonly label: string;
  readonly count: number;
}

interface LegendProps {
  readonly types: ReadonlySet<RelationType>;
  readonly onTypes: (next: ReadonlySet<RelationType>) => void;
  /** Ties of each type in the whole graph, so an empty type says so rather than doing nothing. */
  readonly typeCounts: ReadonlyMap<RelationType, number>;
  readonly kinds: readonly Count<NodeKind>[];
  readonly shownKinds: ReadonlySet<NodeKind>;
  readonly onKinds: (next: ReadonlySet<NodeKind>) => void;
  readonly sides: readonly Count<FactionKey>[];
  readonly shownSides: ReadonlySet<FactionKey>;
  readonly onSides: (next: ReadonlySet<FactionKey>) => void;
  readonly orphans: boolean;
  readonly onOrphans: (on: boolean) => void;
  /** The Display settings, drawn as the last section. */
  readonly display: ReactNode;
}

function toggled<T>(set: ReadonlySet<T>, item: T, on: boolean): ReadonlySet<T> {
  const next = new Set(set);
  if (on) next.add(item);
  else next.delete(item);
  return next;
}

/** A section that folds. Native `<details>`, so it is a button to the keyboard and to a reader. */
function Section({ title, children, count }: { readonly title: string; readonly children: ReactNode; readonly count?: string }) {
  return (
    <details open className="group border-b border-void-800 pb-2 last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 py-1 text-xs text-ash-400 hover:text-ash-100 [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 10 10" className="h-2.5 w-2.5 transition-transform group-open:rotate-90" aria-hidden focusable="false">
          <path d="M3 1.5 7 5 3 8.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        {title}
        {count ? <span className="ml-auto tabular-nums text-ash-500">{count}</span> : null}
      </summary>
      <div className="pt-1">{children}</div>
    </details>
  );
}

function Check({ checked, onChange, children, count }: { readonly checked: boolean; readonly onChange: (on: boolean) => void; readonly children: ReactNode; readonly count?: number }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 py-0.5 text-sm">
      <input type="checkbox" className="h-3.5 w-3.5 shrink-0 accent-cursed-500" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {children}
      {count !== undefined ? <span className="ml-auto text-xs tabular-nums text-ash-500">{count}</span> : null}
    </label>
  );
}

function SideSwatch({ side }: { readonly side: FactionKey }) {
  if (side === 'none') return <span className="inline-block h-4 w-4 shrink-0" aria-hidden />;
  const ring = FACTION_RINGS[side];
  return (
    <svg viewBox="-10 -10 20 20" className="h-4 w-4 shrink-0 text-ash-100" aria-hidden focusable="false">
      <circle r="8.5" className={`fill-void-900 ${ring.stroke}`} strokeWidth="1.6" strokeDasharray={ring.dash || undefined} />
      <FactionEmblem side={side} size={10} />
    </svg>
  );
}

export function RelationsLegend(props: LegendProps) {
  const { types, onTypes, typeCounts, kinds, shownKinds, onKinds, sides, shownSides, onSides, orphans, onOrphans, display } = props;
  const shownOf = <T,>(all: readonly unknown[], shown: ReadonlySet<T>) => `${shown.size}/${all.length}`;

  return (
    <div className="flex flex-col gap-1">
      <Section title="Ties" count={`${types.size}/${RELATION_TYPES.length}`}>
        {RELATION_TYPES.map((type) => {
          const style = EDGE_STYLES[type];
          const count = typeCounts.get(type) ?? 0;
          return (
            <Check key={type} checked={types.has(type)} onChange={(on) => onTypes(toggled(types, type, on))} count={count}>
              <svg viewBox="0 0 36 10" className="h-2.5 w-9 shrink-0" aria-hidden focusable="false">
                <line x1="2" y1="5" x2="34" y2="5" className={style.stroke} strokeWidth={style.width} strokeDasharray={style.dash || undefined} strokeLinecap="round" />
              </svg>
              <span className={count === 0 ? 'text-ash-500' : 'text-ash-300'}>{RELATION_TYPE_LABELS[type]}</span>
            </Check>
          );
        })}
      </Section>

      <Section title="Factions" count={shownOf(sides, shownSides)}>
        {sides.map(({ key, label, count }) => (
          <Check key={key} checked={shownSides.has(key)} onChange={(on) => onSides(toggled(shownSides, key, on))} count={count}>
            <SideSwatch side={key} />
            <span className="text-ash-300">{label}</span>
          </Check>
        ))}
      </Section>

      <Section title="Records" count={shownOf(kinds, shownKinds)}>
        {kinds.map(({ key, label, count }) => (
          <Check key={key} checked={shownKinds.has(key)} onChange={(on) => onKinds(toggled(shownKinds, key, on))} count={count}>
            <span className="text-ash-300">{label}</span>
          </Check>
        ))}
        <div className="mt-1 border-t border-void-800 pt-1">
          <Check checked={orphans} onChange={onOrphans}>
            <span className="text-ash-300">Show records with no ties</span>
          </Check>
        </div>
      </Section>

      <Section title="Display">{display}</Section>
    </div>
  );
}
