import type { ReactNode } from 'react';

import { ROLE_LABELS } from '../../domain/roles';
import { useSettings } from '../../hooks/useSettings';
import type { ModuleDefinition } from '../../routes/modules';
import { ErrorBoundary } from '../ErrorBoundary';

/**
 * What every interface shares, so that seven layouts do not mean seven copies of the rules.
 *
 * Three things each shell must do however it looks, and these are how:
 *
 * - **Say which rank is on screen**, in words that begin "Viewing as" (CLAUDE.md §4a) — never
 *   "signed in", "clearance granted" or anything else that reads like a login. `useViewingAs`.
 * - **Catch a crashed page**, keyed on the module so moving away clears it (§9). `PageBody`.
 * - **Use tokens only** (§9). The faction shells look nothing alike, but every colour in them
 *   is one of the theme's, so any theme can wear any interface.
 */

/** The rank the records on screen are filtered to, as a label. */
export function useViewingAs(): string {
  const { settings } = useSettings();
  return ROLE_LABELS[settings.role];
}

const RANK_TOOLTIP = 'A view filter, not a lock. Change it in Settings.';

interface ViewingAsProps {
  readonly onOpen: () => void;
  readonly className?: string;
  /** Drawn before the words — a faction's own mark, say. */
  readonly lead?: ReactNode;
  readonly labelClassName?: string;
  readonly rankClassName?: string;
}

/**
 * "Viewing as …" as a button, since the next thing anyone wants after reading it is to change
 * it. Each shell dresses it; none may change the words.
 */
export function ViewingAs({ onOpen, className = '', lead, labelClassName = '', rankClassName = '' }: ViewingAsProps) {
  const rank = useViewingAs();
  return (
    <button type="button" onClick={onOpen} title={RANK_TOOLTIP} className={className}>
      {lead}
      <span className={labelClassName}>Viewing as</span> <span className={rankClassName}>{rank}</span>
    </button>
  );
}

interface PageBodyProps {
  readonly active: ModuleDefinition;
  readonly children: ReactNode;
  readonly className?: string;
}

export function PageBody({ active, children, className = '' }: PageBodyProps) {
  return (
    <div className={className}>
      <ErrorBoundary key={active.id} what={active.label}>
        {children}
      </ErrorBoundary>
    </div>
  );
}

/** The module ids as a path segment, for the shells that print one (Deltaforce's prompt). */
export function slugOf(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
