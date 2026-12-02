import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { FOOTER_MODULES, MODULE_GROUPS, modulesIn, type ModuleId } from '../../routes/modules';
import { ShellStatus } from '../ShellStatus';
import { PageBody, ViewingAs } from './common';
import type { ShellProps } from './props';

/**
 * The Neutral interface: nothing standing, nothing taking a side.
 *
 * - **One plain bar.** The app's name, the page you are on, "Go to", the rank, Settings.
 * - **Every page lives behind "Go to"** (or Ctrl+K): a panel that drops from the bar with a
 *   filter box, both groups listed in columns. Typing narrows the list; Enter opens the first
 *   page left; Escape closes it and puts focus back on the button. It is a disclosure, not a
 *   menu — tab moves through it as through any other part of the page.
 * - **The page gets the whole window**, at a reading width, centred.
 *
 * The only interface with ordinary rounded corners (`styles/interfaces.css`). Tokens only (§9).
 */

function matches(label: string, filter: string): boolean {
  return label.toLowerCase().includes(filter.trim().toLowerCase());
}

export function NeutralShell({ activeId, active, onSelect, children }: ShellProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const groups = useMemo(
    () =>
      MODULE_GROUPS.map((group) => ({
        ...group,
        pages: modulesIn(group.id).filter((module) => matches(module.label, filter)),
      })),
    [filter],
  );
  const first = groups.flatMap((group) => group.pages)[0];

  const close = (refocus: boolean) => {
    setOpen(false);
    setFilter('');
    if (refocus) button.current?.focus();
  };

  const go = (id: ModuleId) => {
    onSelect(id);
    close(false);
  };

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  // Ctrl+K opens it from anywhere; Escape closes it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      } else if (event.key === 'Escape' && open) {
        close(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-4 border-b border-void-700 bg-void-900 px-6">
        <span className="text-sm font-semibold text-ash-100">The Next Generation</span>
        <span aria-hidden className="h-5 w-px bg-void-700" />
        <span className="min-w-0 truncate text-sm text-ash-400">{active.label}</span>
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => (open ? close(false) : setOpen(true))}
          className="ml-2 flex items-center gap-2 rounded-md border border-void-600 px-3 py-1.5 text-sm text-ash-100 transition-colors hover:bg-void-800"
        >
          Go to
          <kbd className="rounded-sm border border-void-600 px-1 font-sans text-xs text-ash-500">Ctrl K</kbd>
        </button>
        <span className="flex-1" />
        <ViewingAs
          onOpen={() => onSelect('settings')}
          className="rounded-md px-2 py-1 text-sm transition-colors hover:bg-void-800"
          labelClassName="text-ash-500"
          rankClassName="text-ash-100"
        />
        {FOOTER_MODULES.map((module) => (
          <button
            key={module.id}
            type="button"
            onClick={() => onSelect(module.id)}
            aria-current={module.id === activeId ? 'page' : undefined}
            className={[
              'rounded-md px-3 py-1.5 text-sm transition-colors',
              module.id === activeId ? 'bg-void-800 text-ash-100' : 'text-ash-400 hover:bg-void-800 hover:text-ash-100',
            ].join(' ')}
          >
            {module.label}
          </button>
        ))}
      </header>

      {/* A click anywhere below the panel closes it, as a click outside any drop-down does. */}
      {open ? (
        <div aria-hidden className="absolute inset-x-0 bottom-0 top-14 z-20 bg-void-950/60" onClick={() => close(false)} />
      ) : null}
      {open ? (
        <nav
          id={panelId}
          aria-label="Modules"
          className="absolute inset-x-0 top-14 z-30 border-b border-void-700 bg-void-900 px-6 pb-6 pt-4 shadow-lg"
        >
          <div className="mx-auto max-w-4xl">
            <input
              ref={field}
              type="search"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && first) go(first.id);
              }}
              placeholder="Type to filter pages, Enter to open the first"
              aria-label="Filter pages"
              className="w-full rounded-md border border-void-600 bg-void-850 px-3 py-2 text-sm text-ash-100 outline-none placeholder:text-ash-500 focus:border-cursed-500"
            />
            <div className="mt-4 grid grid-cols-2 gap-8">
              {groups.map((group) => (
                <div key={group.id}>
                  <p className="pb-1 text-xs font-semibold text-ash-500">{group.label}</p>
                  {group.pages.length === 0 ? (
                    <p className="py-1 text-sm text-ash-500">Nothing here matches.</p>
                  ) : (
                    <ul aria-label={group.label}>
                      {group.pages.map((module) => (
                        <li key={module.id}>
                          <button
                            type="button"
                            onClick={() => go(module.id)}
                            aria-current={module.id === activeId ? 'page' : undefined}
                            className={[
                              'flex w-full flex-col rounded-md px-3 py-1.5 text-left transition-colors hover:bg-void-800',
                              module.id === activeId ? 'bg-void-800' : '',
                            ].join(' ')}
                          >
                            <span className="text-sm text-ash-100">{module.label}</span>
                            <span className="text-xs text-ash-500">{module.blurb}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </nav>
      ) : null}

      <main className="flex-1 overflow-y-auto">
        <header className="mx-auto max-w-5xl px-8 pt-8">
          <h1 className="text-2xl font-semibold leading-tight text-ash-100">{active.label}</h1>
          <p className="mt-1 text-sm text-ash-500">{active.blurb}</p>
        </header>
        <PageBody active={active} className="mx-auto max-w-5xl px-8 py-6">
          {children}
        </PageBody>
      </main>

      <footer className="shrink-0 [&>div]:py-1.5">
        <ShellStatus />
      </footer>
    </div>
  );
}
