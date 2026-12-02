import { useEffect, useState } from 'react';

import {
  FOOTER_MODULES,
  MODULE_GROUPS,
  markFor,
  modulesIn,
  type ModuleGroupId,
} from '../../routes/modules';
import { JujutsuIcon } from '../brand/JujutsuIcon';
import { ShellStatus } from '../ShellStatus';
import { PageBody, ViewingAs } from './common';
import type { ShellProps } from './props';

/**
 * The UN-PACT interface: a command console.
 *
 * - **The crest bar** across the top: the crest (the emblem TNG Staff sent, filled with the
 *   accent as the briefing films fill it), the console's name, the local time, and the rank.
 * - **Two rows of tabs.** The first picks Records, Generators or Settings; the second lists
 *   that group's pages. Picking a group only changes the second row — nothing navigates until
 *   a page is picked — and the first row follows the page you are on.
 * - **The page sits in a bracketed display** over a faint grid.
 *
 * Tokens only (§9). The accent is the tab you are on and the brackets; vermilion is the rank.
 */

type Section = ModuleGroupId | 'footer';

function sectionOf(group: ModuleGroupId | undefined): Section {
  return group ?? 'footer';
}

/** The local time, to the minute. A console without a clock looks switched off. */
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  return (
    <time dateTime={now.toISOString()} className="font-mono text-sm tabular-nums text-ash-300">
      {time} <span className="text-xs text-ash-500">local</span>
    </time>
  );
}

const SECTIONS: readonly { readonly id: Section; readonly label: string }[] = [
  ...MODULE_GROUPS,
  { id: 'footer', label: 'Settings' },
];

export function UnPactShell({ activeId, active, onSelect, children }: ShellProps) {
  const mark = markFor(active.id);
  const activeSection = sectionOf(active.group);
  const [section, setSection] = useState<Section>(activeSection);

  // A page opened from somewhere else (the rank button, a link) brings its row with it.
  useEffect(() => setSection(activeSection), [activeSection]);

  const pages = section === 'footer' ? FOOTER_MODULES : modulesIn(section);

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-4 border-b border-void-700 bg-void-900 px-5 py-2">
        <span aria-hidden className="up-crest h-10 w-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="font-mono text-sm uppercase tracking-[0.2em] text-ash-100">UN-PACT</div>
          <div className="text-xs text-ash-500">The Next Generation command console</div>
        </div>
        <Clock />
        <ViewingAs
          onOpen={() => onSelect('settings')}
          className="flex items-stretch border border-blood-500 text-sm transition-opacity hover:opacity-80"
          labelClassName="bg-blood-500/15 px-2 py-1 font-mono text-xs uppercase tracking-wider text-ash-300"
          rankClassName="px-3 py-1 text-ash-100"
        />
      </header>

      <nav aria-label="Modules" className="shrink-0 border-b border-void-700 bg-void-900">
        <div className="flex gap-1 px-5 pt-2" role="group" aria-label="Sections">
          {SECTIONS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={section === entry.id}
              onClick={() => setSection(entry.id)}
              className={[
                'border border-b-0 px-4 py-1 font-mono text-xs uppercase tracking-wider transition-colors',
                section === entry.id
                  ? 'border-void-600 bg-void-800 text-ash-100'
                  : 'border-transparent text-ash-500 hover:text-ash-300',
              ].join(' ')}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-1 bg-void-800 px-5" aria-label={SECTIONS.find((s) => s.id === section)?.label}>
          {pages.map((module) => {
            const here = module.id === activeId;
            return (
              <li key={module.id}>
                <button
                  type="button"
                  onClick={() => onSelect(module.id)}
                  aria-current={here ? 'page' : undefined}
                  className={[
                    'flex items-center gap-2 border-b-2 px-3 py-2 text-sm transition-colors',
                    here
                      ? 'border-cursed-500 text-ash-100'
                      : 'border-transparent text-ash-400 hover:text-ash-100',
                  ].join(' ')}
                >
                  <JujutsuIcon id={markFor(module.id).icon} className="h-4 w-4" />
                  {module.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <main className="up-grid flex-1 overflow-y-auto p-5">
        <div className="relative min-h-full border border-void-700 bg-void-950">
          <span aria-hidden className="up-bracket left-0 top-0 -ml-px -mt-px border-l-2 border-t-2" />
          <span aria-hidden className="up-bracket right-0 top-0 -mr-px -mt-px border-r-2 border-t-2" />
          <span aria-hidden className="up-bracket bottom-0 left-0 -mb-px -ml-px border-b-2 border-l-2" />
          <span aria-hidden className="up-bracket bottom-0 right-0 -mb-px -mr-px border-b-2 border-r-2" />
          <header className="flex items-center gap-4 border-b border-void-800 px-7 pb-4 pt-5">
            <JujutsuIcon id={mark.icon} className="h-7 w-7 shrink-0 text-cursed-400" />
            <div className="min-w-0">
              <p className="font-mono text-xs uppercase tracking-wider text-ash-500">
                {SECTIONS.find((s) => s.id === activeSection)?.label} / {active.id}
              </p>
              <h1 className="text-2xl font-semibold leading-tight text-ash-100">{active.label}</h1>
              <p className="mt-0.5 text-sm text-ash-500">{active.blurb}</p>
            </div>
          </header>
          <PageBody active={active} className="px-7 py-6">
            {children}
          </PageBody>
        </div>
      </main>

      <footer className="shrink-0 bg-void-900 [&>div]:py-1.5">
        <ShellStatus />
      </footer>
    </div>
  );
}
