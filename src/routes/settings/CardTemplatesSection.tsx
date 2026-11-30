import { useMemo, useState } from 'react';

import { SectionCard } from '../../components/SectionCard';
import {
  duplicateTemplate,
  nameKey,
  newTemplate,
  type CardTemplate,
} from '../../domain/card-template';
import { cardSeed } from '../../domain/card-style';
import { useClans } from '../../hooks/useClans';
import { useSettings } from '../../hooks/useSettings';
import { CardTemplateEditor } from './CardTemplateEditor';

const BUTTON =
  'rounded-md border border-void-700 px-3 py-1.5 text-xs text-ash-400 transition-colors ' +
  'hover:border-void-600 hover:text-ash-200';

function freshId(): string {
  return `tpl-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Date.now().toString(36)}`;
}

/** "UN-PACT, Jujutsu Academy · Masami" — what a template is drawn for, in a line. */
function matchesLine(template: CardTemplate): string {
  const parts = [template.factions.join(', '), template.clans.map((clan) => `${clan} clan`).join(', ')].filter(Boolean);
  return parts.length ? `For ${parts.join(' · ')}` : 'Not matched to anything — picked by hand only';
}

/**
 * Card templates: named styles for the server's factions and clans (TNG Staff, 29 Nov 2026).
 *
 * The shipped ones cover every known faction and the Masami; staff add their own, and any clan
 * in the vault without a template is offered one in a click. Edits save as you make them, like
 * every other setting.
 */
export function CardTemplatesSection() {
  const { settings, saveCardTemplate, deleteCardTemplate, setCardTemplatesAuto } = useSettings();
  const { clans } = useClans();
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const templates = settings.cardTemplates;
  const open = templates.find((template) => template.id === openId) ?? null;
  const clanNames = useMemo(() => clans.map((clan) => clan.name).filter(Boolean), [clans]);

  // Clans in the vault that no template names yet.
  const uncovered = useMemo(() => {
    const covered = new Set(templates.flatMap((template) => template.clans.map(nameKey)));
    return clanNames.filter((name) => !covered.has(nameKey(name)));
  }, [templates, clanNames]);

  function create(name: string, clansFor: readonly string[] = []) {
    const base = settings.cardStyles.character;
    const made = { ...newTemplate(freshId(), name, base, cardSeed(base, settings.theme.seed)), clans: clansFor };
    saveCardTemplate(made);
    setOpenId(made.id);
  }

  function remove(id: string) {
    if (confirming !== id) {
      setConfirming(id);
      return;
    }
    deleteCardTemplate(id);
    setConfirming(null);
    setOpenId(null);
  }

  return (
    <SectionCard
      title="Card templates"
      description="Styles for the server's factions and clans. A card for a record that names one is drawn in it — palette, faces, frame, motion and sheet style."
    >
      <label className="mb-4 flex items-start gap-2">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={settings.cardTemplatesAuto}
          onChange={(event) => setCardTemplatesAuto(event.target.checked)}
        />
        <span>
          <span className="text-sm text-ash-200">Match automatically</span>
          <span className="mt-0.5 block text-xs text-ash-500">
            A card picks the template its record&apos;s clan or faction names; a clan wins over a
            faction. Off, every card starts in its kind&apos;s own style and a template is picked by
            hand under the card.
          </span>
        </span>
      </label>

      <ul className="divide-y divide-void-800 rounded-md border border-void-800">
        {templates.map((template) => (
          <li key={template.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
            <span
              aria-hidden
              className="h-5 w-5 shrink-0 rounded-sm border"
              // A swatch of the template's own accent on its own panel colour. Data, not a literal.
              style={{ background: template.seed.surface, borderColor: template.seed.accent, boxShadow: `inset 0 0 0 4px ${template.seed.surface}, inset 0 0 0 10px ${template.seed.accent}` }}
            />
            <div className="min-w-0 flex-1">
              <p className={`text-sm ${template.enabled ? 'text-ash-100' : 'text-ash-500 line-through'}`}>
                {template.name}
                {template.builtIn ? <span className="ml-2 text-[11px] text-ash-500">shipped</span> : null}
              </p>
              <p className="truncate text-xs text-ash-500">{matchesLine(template)}</p>
            </div>
            <button
              type="button"
              className={BUTTON}
              aria-expanded={openId === template.id}
              onClick={() => setOpenId(openId === template.id ? null : template.id)}
            >
              {openId === template.id ? 'Close' : 'Edit'}
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={BUTTON} onClick={() => create('New template')}>
          New template
        </button>
        {uncovered.map((name) => (
          <button key={name} type="button" className={BUTTON} onClick={() => create(name, [name])}>
            + Template for {name}
          </button>
        ))}
      </div>
      {uncovered.length ? (
        <p className="mt-1.5 text-[11px] text-ash-500">
          Those clans are in your vault without a template. A new one starts from the character
          cards&apos; current style.
        </p>
      ) : null}

      {open ? (
        <div className="mt-5">
          <CardTemplateEditor
            template={open}
            clanNames={clanNames}
            onChange={saveCardTemplate}
            onDuplicate={() => {
              const copy = duplicateTemplate(open, freshId());
              saveCardTemplate(copy);
              setOpenId(copy.id);
            }}
            onDelete={() => remove(open.id)}
          />
          {confirming === open.id ? (
            <p className="mt-2 text-xs text-ash-300" role="status">
              Press Delete template again to delete {open.name}. Cards that picked it by hand go back
              to their kind&apos;s own style.
            </p>
          ) : null}
        </div>
      ) : null}
    </SectionCard>
  );
}
