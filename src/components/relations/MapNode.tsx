import { insigniaFor } from '../../domain/insignia';
import type { GraphNode } from '../../domain/relations';
import { LABEL_SIZE_PX, type RelationsView } from '../../domain/relations-view';
import { JujutsuIcon } from '../brand/JujutsuIcon';
import { FACTION_RINGS, FactionEmblem } from './FactionMark';

/**
 * One node on the relations map: its picture (or its kind's mark), its kind's shape — round
 * for people, a rounded tile for records — its side, and its name. Every choice in the map's
 * Display settings is applied here.
 */

interface MapNodeProps {
  readonly node: GraphNode;
  readonly x: number;
  readonly y: number;
  readonly image: string | undefined;
  readonly view: RelationsView;
  readonly selected: boolean;
  readonly faded: boolean;
  /** Lit as a neighbour of what is pointed at, which shows a label the settings would hide. */
  readonly lit: boolean;
  /** Zoomed out far enough that "Always" labels would only be noise. */
  readonly tiny: boolean;
  readonly ariaLabel: string;
  readonly onHover: (id: string | null) => void;
  readonly onSelect: (id: string) => void;
}

export function radiusOf(node: GraphNode, scale: number): number {
  const base = node.kind === 'unresolved' ? 14 : node.kind === 'pc' || node.kind === 'npc' ? 27 : 23;
  return base * scale;
}

export function MapNode({ node, x, y, image, view, selected, faded, lit, tiny, ariaLabel, onHover, onSelect }: MapNodeProps) {
  const r = radiusOf(node, view.nodeScale);
  const person = node.kind === 'pc' || node.kind === 'npc' || node.kind === 'unresolved';
  const url = view.pictures ? image : undefined;
  const ring = selected ? 'stroke-blood-500' : node.kind === 'pc' ? 'stroke-ash-100' : node.kind === 'mission' ? 'stroke-cursed-500' : 'stroke-ash-500';
  const side = node.side === 'none' ? null : node.side;
  const showRing = side && (view.factionMark === 'ring' || view.factionMark === 'both');
  const showBadge = side && (view.factionMark === 'badge' || view.factionMark === 'both');
  const labelPx = LABEL_SIZE_PX[view.labelSize];
  const showLabel =
    selected || lit || (view.labels === 'always' && !tiny);
  const badge = Math.max(9, r * 0.44);

  return (
    <g
      data-node={node.id}
      transform={`translate(${x} ${y})`}
      opacity={faded ? 0.2 : 1}
      className="cursor-pointer outline-none [&:focus-visible>.rel-focus]:opacity-100"
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-pressed={selected}
      onPointerEnter={() => onHover(node.id)}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(node.id)}
      onBlur={() => onHover(null)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(node.id);
        }
      }}
    >
      {/* The name as a tooltip too, for when labels are off. */}
      <title>{node.name}</title>
      <circle r={r + (showRing ? 12 : 7)} className="rel-focus fill-none stroke-cursed-400 opacity-0" strokeWidth={2} strokeDasharray="4 3" />
      {showRing && side ? (
        person ? (
          <circle r={r + 5} className={`fill-none ${FACTION_RINGS[side].stroke}`} strokeWidth={2.5} strokeDasharray={FACTION_RINGS[side].dash || undefined} />
        ) : (
          <rect x={-r - 5} y={-r - 5} width={(r + 5) * 2} height={(r + 5) * 2} rx={(r + 5) * 0.36} className={`fill-none ${FACTION_RINGS[side].stroke}`} strokeWidth={2.5} strokeDasharray={FACTION_RINGS[side].dash || undefined} />
        )
      ) : null}
      {person ? (
        <circle r={r} className={`fill-void-800 ${ring}`} strokeWidth={selected ? 4 : 2.5} strokeDasharray={node.kind === 'unresolved' ? '3 3' : undefined} />
      ) : (
        <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={r * 0.36} className={`fill-void-800 ${ring}`} strokeWidth={selected ? 4 : 2.5} />
      )}
      {url ? (
        <image
          href={url}
          x={-r + 2}
          y={-r + 2}
          width={(r - 2) * 2}
          height={(r - 2) * 2}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${person ? 'rel-circle' : 'rel-tile'})`}
        />
      ) : node.kind === 'unresolved' ? (
        <text y={r * 0.3} textAnchor="middle" className="fill-ash-500" fontSize={r * 0.9}>?</text>
      ) : (
        <g transform={`translate(${-r * 0.55} ${-r * 0.55})`} className="text-ash-400">
          <JujutsuIcon id={insigniaFor(node.kind).glyph} size={r * 1.1} />
        </g>
      )}
      {showBadge && side ? (
        <g transform={`translate(${r * 0.74} ${r * 0.74})`}>
          <circle r={badge} className="fill-void-900 stroke-void-600" strokeWidth={1.5} />
          <g className="text-ash-100">
            <FactionEmblem side={side} size={badge * 1.35} />
          </g>
        </g>
      ) : null}
      {showLabel && view.labels !== 'never' ? (
        <text
          y={r + labelPx + 3 + (showRing ? 5 : 0)}
          textAnchor="middle"
          className={`${node.kind === 'unresolved' ? 'fill-ash-500 italic' : 'fill-ash-100'} stroke-void-950`}
          fontSize={labelPx}
          style={{ paintOrder: 'stroke' }}
          strokeWidth={3}
        >
          {node.name.length > 26 ? `${node.name.slice(0, 25)}…` : node.name}
        </text>
      ) : null}
    </g>
  );
}
