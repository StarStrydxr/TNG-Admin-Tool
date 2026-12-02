import {
  FOOTER_MODULES,
  MODULE_GROUPS,
  modulesIn,
  type ModuleDefinition,
  type ModuleId,
} from '../../routes/modules';
import { SigilIcon } from '../brand/SigilIcon';
import { ShellStatus } from '../ShellStatus';
import { PageBody, ViewingAs, slugOf } from './common';
import type { ShellProps } from './props';

/**
 * The Deltaforce interface: an encrypted terminal.
 *
 * - **Pages are a directory tree** on the left — `records/`, `generators/`, and `settings` at
 *   the root — drawn with box-drawing rules, the open one marked with a cursor.
 * - **A prompt across the top** shows the path of the page you are on, as `cd` would leave it.
 * - **A status line along the bottom**, like a terminal multiplexer's: the rank, the version.
 * - **Monospace for the chrome only.** The pages inside keep the reader's chosen face — a
 *   generator's output in monospace would be harder to read, not more secret. Scanlines lie
 *   over the chrome for the same reason, never over the page.
 *
 * Tokens only (§9). The accent is the phosphor: the cursor, the prompt, the sigil.
 */

function pathOf(module: ModuleDefinition): string {
  const group = module.group ? `${module.group}/` : '';
  return `~/${group}${slugOf(module.label)}`;
}

interface LeafProps {
  readonly module: ModuleDefinition;
  readonly active: boolean;
  /** The rule drawn before the name: `├─ `, `└─ `, with `│  ` in front when nested. */
  readonly branch: string;
  readonly onSelect: (id: ModuleId) => void;
}

function Leaf({ module, active, branch, onSelect }: LeafProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(module.id)}
      aria-current={active ? 'page' : undefined}
      aria-label={module.label}
      className={[
        'flex w-full items-center whitespace-pre px-3 py-0.5 text-left text-sm transition-colors',
        active ? 'bg-void-800 text-ash-100' : 'text-ash-400 hover:bg-void-850 hover:text-ash-100',
      ].join(' ')}
    >
      <span aria-hidden className="text-ash-500">{branch}</span>
      <span aria-hidden className={active ? 'text-cursed-400' : 'text-transparent'}>
        {'>'}
      </span>
      <span aria-hidden className="truncate">
        {' '}
        {slugOf(module.label)}
      </span>
    </button>
  );
}

export function DeltaforceShell({ activeId, active, onSelect, children }: ShellProps) {
  return (
    <div className="flex h-full flex-col font-mono">
      <div className="df-scan relative flex shrink-0 items-center gap-1 border-b border-void-700 bg-void-950 px-4 py-2 text-sm">
        <span className="text-cursed-400">delta@tng</span>
        <span className="text-ash-500">:</span>
        <span className="truncate text-ash-100">{pathOf(active)}</span>
        <span className="text-ash-500">$</span>
        <span aria-hidden className="df-caret ml-0.5 inline-block h-4 w-2 bg-cursed-400" />
      </div>

      <div className="flex min-h-0 flex-1">
        <nav aria-label="Modules" className="df-scan relative flex w-60 shrink-0 flex-col border-r border-void-700 bg-void-950">
          <div className="flex items-center gap-3 border-b border-void-800 px-3 py-3">
            <SigilIcon rank="vessel" size={36} className="text-cursed-400" />
            <div className="min-w-0">
              <div className="text-sm tracking-[0.25em] text-ash-100">DELTAFORCE</div>
              <div className="text-xs text-ash-500">tng / encrypted index</div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-2">
            <p aria-hidden className="px-3 text-sm text-ash-500">~/</p>
            {MODULE_GROUPS.map((group) => {
              const pages = modulesIn(group.id);
              return (
                <div key={group.id}>
                  <p className="whitespace-pre px-3 text-sm text-ash-300">
                    <span aria-hidden className="text-ash-500">├─ </span>
                    {group.id}/
                  </p>
                  <ul aria-label={group.label}>
                    {pages.map((module, index) => (
                      <li key={module.id}>
                        <Leaf
                          module={module}
                          active={module.id === activeId}
                          branch={index === pages.length - 1 ? '│  └─' : '│  ├─'}
                          onSelect={onSelect}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            <ul>
              {FOOTER_MODULES.map((module) => (
                <li key={module.id}>
                  <Leaf module={module} active={module.id === activeId} branch="└─" onSelect={onSelect} />
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <main className="flex-1 overflow-y-auto font-sans">
          <header className="border-b border-void-800 px-8 pb-4 pt-6">
            <p className="font-mono text-xs text-ash-500">$ cat {pathOf(active)}/README</p>
            <h1 className="mt-1 font-mono text-2xl leading-tight text-ash-100">
              <span aria-hidden className="text-cursed-400"># </span>
              {active.label}
            </h1>
            <p className="mt-1 font-mono text-sm text-ash-500">
              <span aria-hidden>// </span>
              {active.blurb}
            </p>
          </header>
          <PageBody active={active} className="px-8 py-7">
            {children}
          </PageBody>
        </main>
      </div>

      <div className="df-scan relative flex shrink-0 items-center gap-0 border-t border-void-700 bg-void-900 text-xs">
        <ViewingAs
          onOpen={() => onSelect('settings')}
          lead={<span aria-hidden className="mr-2 inline-block h-2.5 w-2.5 bg-cursed-400" />}
          className="flex items-center border-r border-void-700 px-3 py-1 transition-opacity hover:opacity-80"
          labelClassName="text-ash-400"
          rankClassName="ml-1 text-ash-100"
        />
        <span className="px-3 text-ash-500">offline, local records only</span>
        <span className="flex-1" />
        <div className="[&>div]:border-t-0 [&>div]:px-3 [&>div]:py-1">
          <ShellStatus />
        </div>
      </div>
    </div>
  );
}
