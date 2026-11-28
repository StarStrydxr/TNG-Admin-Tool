import { useMemo } from 'react';

import { DELTA_RANK_LABELS, sigilSvg, type DeltaRank } from '../../domain/sigils';

interface SigilIconProps {
  readonly rank: DeltaRank;
  /** Pixels square. */
  readonly size?: number;
  readonly className?: string;
}

/**
 * A Deltaforce rank sigil, drawn from the same geometry as the briefing film, in `currentColor`.
 * The SVG is built from numbers in `domain/sigils.ts` alone, never from user text.
 */
export function SigilIcon({ rank, size = 28, className = '' }: SigilIconProps) {
  const markup = useMemo(() => sigilSvg(rank), [rank]);
  return (
    <span
      role="img"
      aria-label={`${DELTA_RANK_LABELS[rank]} sigil`}
      className={`inline-block shrink-0 ${className}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
