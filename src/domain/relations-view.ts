/**
 * How the relations map is drawn — the Display choices under its legend, kept in
 * `config.json` so the map opens the way it was left (Dan, 2 Dec 2026: "customization to the
 * nodes, such as faction representation").
 *
 * The filters (which tie types, kinds and sides show) are deliberately not kept: they are a
 * question asked of the map in the moment, and a map that opened half-hidden next week would
 * look like missing data.
 *
 * Pure (§3).
 */

export type LabelMode = 'always' | 'hover' | 'never';
export type LabelSize = 'small' | 'medium' | 'large';
/** How a node shows its side: an emblem badge, a patterned ring, both, or neither. */
export type FactionMark = 'badge' | 'ring' | 'both' | 'off';

export interface RelationsView {
  /** Node size, as a multiple of the default. */
  readonly nodeScale: number;
  readonly pictures: boolean;
  readonly labels: LabelMode;
  readonly labelSize: LabelSize;
  readonly factionMark: FactionMark;
  /** Pull each side's nodes together round its own point. */
  readonly clusterByFaction: boolean;
  /** The legend folded down to a strip. */
  readonly legendFolded: boolean;
}

export const DEFAULT_RELATIONS_VIEW: RelationsView = {
  nodeScale: 1,
  pictures: true,
  labels: 'always',
  labelSize: 'medium',
  factionMark: 'badge',
  clusterByFaction: false,
  legendFolded: false,
};

export const NODE_SCALE_MIN = 0.6;
export const NODE_SCALE_MAX = 1.8;

export const LABEL_MODES: readonly LabelMode[] = ['always', 'hover', 'never'];
export const LABEL_MODE_LABELS: Record<LabelMode, string> = {
  always: 'Always',
  hover: 'When pointed at',
  never: 'Never',
};

export const LABEL_SIZES: readonly LabelSize[] = ['small', 'medium', 'large'];
export const LABEL_SIZE_LABELS: Record<LabelSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' };
/** Label size in map units, before zoom. */
export const LABEL_SIZE_PX: Record<LabelSize, number> = { small: 9, medium: 11, large: 14 };

export const FACTION_MARKS: readonly FactionMark[] = ['badge', 'ring', 'both', 'off'];
export const FACTION_MARK_LABELS: Record<FactionMark, string> = {
  badge: 'Emblem badge',
  ring: 'Patterned ring',
  both: 'Badge and ring',
  off: 'Not shown',
};

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Additive: a config.json from before this existed gets the defaults. */
export function parseRelationsView(value: unknown): RelationsView {
  const raw = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const d = DEFAULT_RELATIONS_VIEW;
  const scale = typeof raw['nodeScale'] === 'number' && Number.isFinite(raw['nodeScale']) ? raw['nodeScale'] : d.nodeScale;
  return {
    nodeScale: Math.min(NODE_SCALE_MAX, Math.max(NODE_SCALE_MIN, scale)),
    pictures: typeof raw['pictures'] === 'boolean' ? raw['pictures'] : d.pictures,
    labels: oneOf(raw['labels'], LABEL_MODES, d.labels),
    labelSize: oneOf(raw['labelSize'], LABEL_SIZES, d.labelSize),
    factionMark: oneOf(raw['factionMark'], FACTION_MARKS, d.factionMark),
    clusterByFaction: raw['clusterByFaction'] === true,
    legendFolded: raw['legendFolded'] === true,
  };
}
