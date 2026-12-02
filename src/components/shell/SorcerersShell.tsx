import { kanjiOf } from '../../domain/shell';
import {
  FOOTER_MODULES,
  MODULE_GROUPS,
  markFor,
  modulesIn,
  type ModuleDefinition,
  type ModuleId,
} from '../../routes/modules';
import { JujutsuIcon } from '../brand/JujutsuIcon';
import { BrushRule, SealMark } from '../brand/SealMark';
import { ShellStatus } from '../ShellStatus';
import { PageBody, ViewingAs } from './common';
import type { ShellProps } from './props';

/**
 * The Sorcerers interface: the Academy's register, hung up in the corridor.
 *
 * - **Two ropes across the top**, one for records and one for generators, and every page a
 *   wooden tag hanging from one. The tag you are on is turned paper side out and hangs a little
 *   lower, as if it had just been pulled.
 * - **The page below is a notice**: its two kanji either side of its name, centred, under the
 *   Academy's seal. The page itself gets the full width, because nothing stands beside it.
 *
 * Tokens only (§9). Vermilion is the seal, the top edge of the pulled tag and the rank.
 */

interface TagProps {
  readonly module: ModuleDefinition;
  readonly active: boolean;
  /** Hung from a rope. Settings stands on its own beside the rank, and hangs from nothing. */
  readonly hung?: boolean;
  readonly onSelect: (id: ModuleId) => void;
}

function Tag({ module, active, hung = true, onSelect }: TagProps) {
  const mark = markFor(module.id);
  return (
    <button
      type="button"
      onClick={() => onSelect(module.id)}
      aria-current={active ? 'page' : undefined}
      className={[
        hung ? 'sr-string' : '',
        'relative flex items-center gap-1.5 border px-2 py-1 text-xs transition-transform',
        active
          ? 'translate-y-1 border-ash-100 border-t-2 border-t-blood-500 bg-ash-100 text-void-950'
          : 'border-void-600 bg-void-850 text-ash-300 hover:translate-y-0.5 hover:text-ash-100',
      ].join(' ')}
    >
      <JujutsuIcon id={mark.icon} className="h-3.5 w-3.5 shrink-0" />
      <span className="whitespace-nowrap">{module.label}</span>
    </button>
  );
}

export function SorcerersShell({ activeId, active, onSelect, children }: ShellProps) {
  const mark = markFor(active.id);
  const [first, second] = kanjiOf(mark);

  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 border-b border-void-700 bg-void-900">
        <div className="flex items-center gap-4 px-6 pt-3">
          <SealMark className="h-11 w-auto shrink-0 -rotate-2 text-blood-500" />
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg leading-tight text-ash-100">The Next Generation</div>
            <div className="text-xs text-ash-500">The Academy register</div>
          </div>
          <ViewingAs
            onOpen={() => onSelect('settings')}
            className="flex flex-col items-end border border-blood-500 px-3 py-1 text-right transition-opacity hover:opacity-80"
            labelClassName="text-xs leading-tight text-ash-400"
            rankClassName="font-display text-sm leading-tight text-ash-100"
          />
          <ul className="flex">
            {FOOTER_MODULES.map((module) => (
              <li key={module.id}>
                <Tag module={module} active={module.id === activeId} hung={false} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="Modules" className="px-6 pb-4 pt-1">
          {MODULE_GROUPS.map((group) => (
            <div key={group.id} className="mt-2 flex items-start gap-3">
              <p className="w-20 shrink-0 pt-1 text-right font-display text-xs text-ash-500">
                {group.label}
              </p>
              <div className="min-w-0 flex-1">
                <div aria-hidden className="sr-rope" />
                <ul aria-label={group.label} className="flex flex-wrap gap-x-2 gap-y-3 px-3 pt-2">
                  {modulesIn(group.id).map((module) => (
                    <li key={module.id}>
                      <Tag module={module} active={module.id === activeId} onSelect={onSelect} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </nav>
      </header>

      <main className="flex-1 overflow-y-auto">
        <header className="mx-auto max-w-6xl px-8 pt-6 text-center">
          <div className="flex items-center justify-center gap-5">
            <span aria-hidden lang="ja" title={mark.reading} className="font-display text-3xl text-ash-500">
              {first}
            </span>
            <h1 className="font-display text-3xl leading-tight text-ash-100">{active.label}</h1>
            <span aria-hidden lang="ja" title={mark.reading} className="font-display text-3xl text-ash-500">
              {second}
            </span>
          </div>
          <p className="mt-1 text-sm text-ash-500">{active.blurb}</p>
          <BrushRule className="mx-auto mt-4 h-1.5 w-2/3 text-void-600" />
        </header>
        <PageBody active={active} className="mx-auto max-w-6xl px-8 py-7">
          {children}
        </PageBody>
      </main>

      <footer className="shrink-0 bg-void-900">
        <ShellStatus />
      </footer>
    </div>
  );
}
