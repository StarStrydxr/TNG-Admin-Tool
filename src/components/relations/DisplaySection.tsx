import {
  FACTION_MARKS,
  FACTION_MARK_LABELS,
  LABEL_MODES,
  LABEL_MODE_LABELS,
  LABEL_SIZES,
  LABEL_SIZE_LABELS,
  NODE_SCALE_MAX,
  NODE_SCALE_MIN,
  type RelationsView,
} from '../../domain/relations-view';

/**
 * How the nodes are drawn — size, pictures, names and sides — kept between visits
 * (`domain/relations-view.ts`).
 */

interface DisplaySectionProps {
  readonly view: RelationsView;
  readonly onChange: (patch: Partial<RelationsView>) => void;
}

const SELECT =
  'w-full rounded-md border border-void-700 bg-void-850 px-2 py-1 text-sm text-ash-100 outline-none focus:border-cursed-500';

export function DisplaySection({ view, onChange }: DisplaySectionProps) {
  return (
    <div className="flex flex-col gap-2.5 text-sm">
      <label className="flex flex-col gap-1">
        <span className="flex justify-between text-xs text-ash-400">
          Node size <span className="tabular-nums text-ash-500">{Math.round(view.nodeScale * 100)}%</span>
        </span>
        <input
          type="range"
          min={NODE_SCALE_MIN}
          max={NODE_SCALE_MAX}
          step={0.1}
          value={view.nodeScale}
          onChange={(event) => onChange({ nodeScale: Number(event.target.value) })}
          className="accent-cursed-500"
        />
      </label>

      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" className="h-3.5 w-3.5 accent-cursed-500" checked={view.pictures} onChange={(event) => onChange({ pictures: event.target.checked })} />
        <span className="text-ash-300">Show pictures</span>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-ash-400">Names</span>
        <select className={SELECT} value={view.labels} onChange={(event) => onChange({ labels: event.target.value as RelationsView['labels'] })}>
          {LABEL_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {LABEL_MODE_LABELS[mode]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-ash-400">Name size</span>
        <select className={SELECT} value={view.labelSize} disabled={view.labels === 'never'} onChange={(event) => onChange({ labelSize: event.target.value as RelationsView['labelSize'] })}>
          {LABEL_SIZES.map((size) => (
            <option key={size} value={size}>
              {LABEL_SIZE_LABELS[size]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-ash-400">Faction shown as</span>
        <select className={SELECT} value={view.factionMark} onChange={(event) => onChange({ factionMark: event.target.value as RelationsView['factionMark'] })}>
          {FACTION_MARKS.map((mark) => (
            <option key={mark} value={mark}>
              {FACTION_MARK_LABELS[mark]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" className="h-3.5 w-3.5 accent-cursed-500" checked={view.clusterByFaction} onChange={(event) => onChange({ clusterByFaction: event.target.checked })} />
        <span className="text-ash-300">Group by faction</span>
      </label>
    </div>
  );
}
