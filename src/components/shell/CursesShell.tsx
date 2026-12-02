import { useId } from 'react';

import {
  FOOTER_MODULES,
  MODULE_GROUPS,
  markFor,
  modulesIn,
  type ModuleDefinition,
  type ModuleId,
} from '../../routes/modules';
import { JujutsuIcon } from '../brand/JujutsuIcon';
import { ShellStatus } from '../ShellStatus';
import { PageBody, ViewingAs } from './common';
import type { ShellProps } from './props';

/**
 * The Curses interface: nothing standing at the side, and something watching from below.
 *
 * - **A dock of eyes along the bottom.** Every page is a mark with an eye over it, shut; the
 *   page you are on has its eye open, and the others open as you point at them or tab to them.
 *   The dock is all icons, so every button carries its name for a screen reader and as a label
 *   that rises over it on hover and focus.
 * - **The page is held in a frame with teeth** top and bottom, and gets the whole width.
 * - **Softer corners** everywhere (`styles/interfaces.css`): this is the one interface that is
 *   not paper or steel.
 *
 * Tokens only (§9). Vermilion is the open eye's pupil and the rank.
 */

/** A row of teeth in `currentColor`, pointing up or down. */
function Teeth({ down = false }: { readonly down?: boolean }) {
  const id = useId();
  return (
    <svg aria-hidden focusable="false" className="block h-2.5 w-full text-void-900" preserveAspectRatio="none">
      <defs>
        <pattern id={id} width="20" height="10" patternUnits="userSpaceOnUse">
          <path d={down ? 'M0 0 L10 10 L20 0 Z' : 'M0 10 L10 0 L20 10 Z'} fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

interface EyeProps {
  readonly module: ModuleDefinition;
  readonly active: boolean;
  readonly onSelect: (id: ModuleId) => void;
}

function Eye({ module, active, onSelect }: EyeProps) {
  const mark = markFor(module.id);
  return (
    <button
      type="button"
      onClick={() => onSelect(module.id)}
      aria-current={active ? 'page' : undefined}
      aria-label={module.label}
      className="cs-eye-button group relative flex flex-col items-center gap-1 px-1 pt-1"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-full mb-1 whitespace-nowrap rounded-md bg-ash-100 px-2 py-0.5 text-xs text-void-950 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        {module.label}
      </span>
      <span
        aria-hidden
        data-open={active}
        className={['cs-eye relative block h-4 w-8', active ? 'bg-ash-100' : 'bg-ash-400'].join(' ')}
      >
        <span
          className={[
            'cs-pupil absolute left-1/2 top-0 h-full w-1.5 -translate-x-1/2 rounded-full',
            active ? 'bg-blood-500' : 'bg-void-950',
          ].join(' ')}
        />
      </span>
      <span
        className={[
          'grid h-10 w-10 place-items-center rounded-full border transition-colors',
          active
            ? 'border-ash-100 bg-ash-100 text-void-950'
            : 'border-void-600 bg-void-850 text-ash-400 group-hover:text-ash-100',
        ].join(' ')}
      >
        <JujutsuIcon id={mark.icon} className="h-5 w-5" />
      </span>
    </button>
  );
}

export function CursesShell({ activeId, active, onSelect, children }: ShellProps) {
  const mark = markFor(active.id);

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-4 px-6 py-3">
        {/* The version light alone; its sentence is its tooltip. */}
        <div className="[&>div]:border-t-0 [&>div]:py-0">
          <ShellStatus compact />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display text-lg leading-tight text-ash-100">The Next Generation</div>
          <div className="text-xs text-ash-500">What the dark keeps</div>
        </div>
        <ViewingAs
          onOpen={() => onSelect('settings')}
          className="rounded-full border border-blood-500 px-4 py-1.5 text-sm transition-opacity hover:opacity-80"
          labelClassName="text-ash-400"
          rankClassName="font-display text-ash-100"
        />
      </header>

      <div className="mx-4 flex min-h-0 flex-1 flex-col">
        <Teeth />
        <main className="flex-1 overflow-y-auto bg-void-900">
          <header className="flex items-center gap-4 px-8 pt-6">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-void-600 text-ash-300">
              <JujutsuIcon id={mark.icon} className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-3xl leading-tight text-ash-100">{active.label}</h1>
              <p className="mt-0.5 text-sm text-ash-500">{active.blurb}</p>
            </div>
          </header>
          <PageBody active={active} className="px-8 py-7">
            {children}
          </PageBody>
        </main>
        <Teeth down />
      </div>

      <footer className="flex shrink-0 items-end justify-center gap-6 px-6 pb-2 pt-3">
        <nav aria-label="Modules" className="flex items-end gap-4">
          {MODULE_GROUPS.map((group, index) => (
            <ul
              key={group.id}
              aria-label={group.label}
              className={['flex items-end', index > 0 ? 'border-l border-void-700 pl-4' : ''].join(' ')}
            >
              {modulesIn(group.id).map((module) => (
                <li key={module.id}>
                  <Eye module={module} active={module.id === activeId} onSelect={onSelect} />
                </li>
              ))}
            </ul>
          ))}
          <ul className="flex items-end border-l border-void-700 pl-4">
            {FOOTER_MODULES.map((module) => (
              <li key={module.id}>
                <Eye module={module} active={module.id === activeId} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </nav>
      </footer>
    </div>
  );
}
