import { useId, useMemo } from 'react';

import crestUrl from '../../assets/factions/un-pact-crest.png';
import type { FactionKey } from '../../domain/relation-factions';
import { sigilSvg } from '../../domain/sigils';
import { JujutsuIcon } from '../brand/JujutsuIcon';

/**
 * A side on the relations map, two ways: an **emblem** in a small badge on the node, and a
 * **ring** round it. Either, both, or neither, from the map's Display settings.
 *
 * The emblems are marks the app already draws — the sorcerer, curse-user and curse figures
 * from the icon set, the UN-PACT crest TNG Staff sent, Deltaforce's Vessel sigil — so a side
 * looks the same here as on its cards and briefings. The rings differ by pattern as well as
 * by token colour (§9), so they still tell apart where two tokens sit close.
 */

export interface RingStyle {
  readonly stroke: string;
  readonly dash: string;
}

export const FACTION_RINGS: Record<Exclude<FactionKey, 'none'>, RingStyle> = {
  sorcerers: { stroke: 'stroke-cursed-400', dash: '' },
  'curse-users': { stroke: 'stroke-blood-500', dash: '6 3' },
  curses: { stroke: 'stroke-blood-500', dash: '1.5 3.5' },
  'un-pact': { stroke: 'stroke-ash-100', dash: '9 2.5 2 2.5' },
  deltaforce: { stroke: 'stroke-cursed-400', dash: '1.5 3.5' },
  neutral: { stroke: 'stroke-ash-400', dash: '' },
  other: { stroke: 'stroke-ash-500', dash: '4 4' },
};

interface EmblemProps {
  readonly side: FactionKey;
  /** Drawn in a box this many units square, centred on 0,0. */
  readonly size: number;
}

/** The emblem alone, in `currentColor`. Nothing for No side. */
export function FactionEmblem({ side, size }: EmblemProps) {
  const maskId = useId();
  // The sigil's strokes are hairlines at its native 512; thickened so it reads at badge size.
  const sigil = useMemo(
    () =>
      side === 'deltaforce'
        ? sigilSvg('vessel')
            .replace(/stroke-width="([\d.]+)"/g, (_, w: string) => `stroke-width="${(Number(w) * 4).toFixed(1)}"`)
            .replace('<svg ', `<svg x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" `)
        : '',
    [side, size],
  );
  const half = size / 2;

  switch (side) {
    case 'sorcerers':
    case 'curse-users':
    case 'curses':
      return (
        <g transform={`translate(${-half} ${-half})`}>
          <JujutsuIcon id={side === 'sorcerers' ? 'sorcerer' : side === 'curse-users' ? 'curse-user' : 'curse'} size={size} />
        </g>
      );
    case 'un-pact':
      // The crest is a shape cut from a PNG; masked onto a rectangle it takes the current colour.
      return (
        <g>
          <mask id={maskId} style={{ maskType: 'alpha' }}>
            <image href={crestUrl} x={-half} y={-half} width={size} height={size} />
          </mask>
          <rect x={-half} y={-half} width={size} height={size} fill="currentColor" mask={`url(#${maskId})`} />
        </g>
      );
    case 'deltaforce':
      return <g dangerouslySetInnerHTML={{ __html: sigil }} />;
    case 'neutral':
      return (
        <g fill="none" stroke="currentColor" strokeWidth={size * 0.13}>
          <circle r={half * 0.62} />
          <path d={`M${-half * 0.95} 0H${half * 0.95}`} strokeLinecap="round" />
        </g>
      );
    case 'other':
      return <path d={`M0 ${-half * 0.8}L${half * 0.8} 0L0 ${half * 0.8}L${-half * 0.8} 0Z`} fill="currentColor" />;
    case 'none':
      return null;
  }
}
