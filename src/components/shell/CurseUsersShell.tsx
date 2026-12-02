import {
  FOOTER_MODULES,
  MAIN_MODULES,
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
 * The Curse Users interface: a black-market ledger, the kind nobody admits to keeping.
 *
 * - **The index is on the right**, the way a ledger's thumb index sits on the fore-edge, with
 *   its spine stitched in red thread. Every page is an entry with a leader of dots out to its
 *   folio. The open entry is marked with a thumbprint of red, as if signed.
 * - **The page is an entry**: its folio and name across the top, struck under with a red rule.
 *
 * Folios are the page's place in the index, so they stay put whatever is open. Tokens only (§9).
 */

/** "f. 03" — every page's place in the ledger, counted down the index. */
function folioOf(id: ModuleId): string {
  const at = MAIN_MODULES.findIndex((module) => module.id === id);
  return at < 0 ? 'f. —' : `f. ${String(at + 1).padStart(2, '0')}`;
}

interface EntryProps {
  readonly module: ModuleDefinition;
  readonly active: boolean;
  readonly onSelect: (id: ModuleId) => void;
}

function Entry({ module, active, onSelect }: EntryProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(module.id)}
      aria-current={active ? 'page' : undefined}
      className={[
        'flex w-full items-baseline gap-2 py-1 pl-3 pr-2 text-left text-sm transition-colors',
        active ? 'bg-void-800 text-ash-100' : 'text-ash-400 hover:bg-void-850 hover:text-ash-100',
      ].join(' ')}
    >
      <span
        aria-hidden
        className={[
          'h-2 w-2 shrink-0 self-center rounded-full',
          active ? 'bg-blood-500' : 'bg-transparent',
        ].join(' ')}
      />
      <span className="min-w-0 truncate">{module.label}</span>
      <span aria-hidden className="cu-leader h-3 min-w-4 flex-1" />
      <span aria-hidden className="shrink-0 font-mono text-xs text-ash-500">{folioOf(module.id)}</span>
    </button>
  );
}

export function CurseUsersShell({ activeId, active, onSelect, children }: ShellProps) {
  const mark = markFor(active.id);

  return (
    <div className="flex h-full flex-row-reverse">
      <nav aria-label="Modules" className="relative flex w-64 shrink-0 flex-col bg-void-900">
        <div aria-hidden className="cu-stitch absolute inset-y-0 left-1.5" />
        <div className="border-b border-void-700 py-4 pl-6 pr-4">
          <div className="font-display text-lg leading-tight text-ash-100">The Next Generation</div>
          <div className="mt-0.5 text-xs italic text-ash-500">Kept off the books</div>
        </div>

        <div className="flex-1 overflow-y-auto py-2 pl-3 pr-2">
          {MODULE_GROUPS.map((group) => (
            <div key={group.id} className="mb-2">
              <p className="px-3 pb-1 pt-2 font-display text-xs text-ash-500">{group.label}</p>
              <ul aria-label={group.label}>
                {modulesIn(group.id).map((module) => (
                  <li key={module.id}>
                    <Entry module={module} active={module.id === activeId} onSelect={onSelect} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <ul className="border-t border-void-800 py-2 pl-3 pr-2">
          {FOOTER_MODULES.map((module) => (
            <li key={module.id}>
              <Entry module={module} active={module.id === activeId} onSelect={onSelect} />
            </li>
          ))}
        </ul>
        <div className="pl-2">
          <ShellStatus />
        </div>
      </nav>

      <main className="flex-1 overflow-y-auto border-r border-void-700">
        <header className="flex items-end gap-5 px-8 pt-7">
          <JujutsuIcon id={mark.icon} className="mb-1 h-8 w-8 shrink-0 text-ash-400" />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs text-ash-500">Entry {folioOf(active.id)}</p>
            <h1 className="font-display text-3xl leading-tight text-ash-100">{active.label}</h1>
            <p className="mt-1 text-sm italic text-ash-500">{active.blurb}</p>
          </div>
          <ViewingAs
            onOpen={() => onSelect('settings')}
            className="shrink-0 -rotate-1 border border-dashed border-blood-500 px-3 py-1.5 text-left transition-opacity hover:opacity-80"
            labelClassName="block text-xs leading-tight text-ash-400"
            rankClassName="block font-display text-base leading-tight text-ash-100"
          />
        </header>
        <div aria-hidden className="mx-8 mt-4 h-0.5 bg-blood-500" />
        <PageBody active={active} className="px-8 py-7">
          {children}
        </PageBody>
      </main>
    </div>
  );
}
