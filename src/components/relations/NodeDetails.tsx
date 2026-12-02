import { gradeLabel } from '../../domain/grades';
import { RELATION_TYPES, RELATION_TYPE_LABELS, type GraphEdge, type GraphNode } from '../../domain/relations';
import { EDGE_STYLES } from './edgeStyles';

/**
 * The selected node, and every tie it has as a button to walk to the other end — the same
 * graph as the map, readable and usable from the keyboard.
 */

interface NodeDetailsProps {
  readonly node: GraphNode;
  readonly image: string | undefined;
  readonly edges: readonly GraphEdge[];
  readonly nodes: ReadonlyMap<string, GraphNode>;
  readonly kindLabel: (node: GraphNode) => string;
  readonly onSelect: (id: string) => void;
}

export function NodeDetails({ node, image, edges, nodes, kindLabel, onSelect }: NodeDetailsProps) {
  const person = node.kind === 'pc' || node.kind === 'npc' || node.kind === 'unresolved';
  const facts = [kindLabel(node), node.grade ? gradeLabel(node.grade) : '', node.faction].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div
          className={[
            'grid h-16 w-16 shrink-0 place-items-center overflow-hidden border-2 border-void-600 bg-void-800',
            person ? 'rounded-full' : 'rounded-lg',
          ].join(' ')}
        >
          {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <span className="text-xl text-ash-500">?</span>}
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-lg leading-tight text-ash-100">{node.name}</h2>
          <p className="text-xs text-ash-500">{facts.join(' / ')}</p>
        </div>
      </div>

      {node.kind === 'unresolved' ? (
        <p className="text-xs leading-relaxed text-ash-400">
          Not in the vault. A sheet names them, and nothing with that name has been saved yet —
          add them to the vault under the same name and the tie joins up on the next visit.
        </p>
      ) : null}

      {edges.length === 0 ? (
        <p className="text-sm text-ash-500">No ties with the current filters.</p>
      ) : (
        RELATION_TYPES.filter((type) => edges.some((edge) => edge.type === type)).map((type) => (
          <section key={type}>
            <h3 className="mb-1 flex items-center gap-2 text-xs text-ash-500">
              <svg viewBox="0 0 24 6" className="h-1.5 w-6" aria-hidden focusable="false">
                <line x1="1" y1="3" x2="23" y2="3" className={EDGE_STYLES[type].stroke} strokeWidth={EDGE_STYLES[type].width} strokeDasharray={EDGE_STYLES[type].dash || undefined} />
              </svg>
              {RELATION_TYPE_LABELS[type]}
            </h3>
            <ul className="flex flex-col">
              {edges
                .filter((edge) => edge.type === type)
                .map((edge) => {
                  const otherId = edge.source === node.id ? edge.target : edge.source;
                  const other = nodes.get(otherId);
                  if (!other) return null;
                  return (
                    <li key={edge.id}>
                      <button
                        type="button"
                        onClick={() => onSelect(otherId)}
                        className="flex w-full flex-col rounded-md px-2 py-1 text-left transition-colors hover:bg-void-800"
                      >
                        <span className={other.kind === 'unresolved' ? 'text-sm italic text-ash-400' : 'text-sm text-ash-100'}>{other.name}</span>
                        {edge.label ? <span className="text-xs text-ash-500">{edge.label}</span> : null}
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
