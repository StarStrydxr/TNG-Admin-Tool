import type { CardKind } from '../../domain/card-style';
import { TEMPLATE_AUTO, TEMPLATE_NONE } from '../../domain/card-template';
import type { CardState } from '../../hooks/useCard';
import { CARD_FIELD } from './fieldStyles';

const NOUN: Record<CardKind, string> = {
  character: 'character card',
  clan: 'clan card',
  mission: 'mission card',
  'cursed-tool': 'cursed tool card',
};

interface TemplateFieldProps {
  readonly card: CardState;
}

/**
 * Which style draws this card: matched from the record's clan or faction, the kind's own, or a
 * template picked by name.
 *
 * ⚠️ It always says which, and where an edit below will land. With a template in force the look
 * and motion controls edit that template for every card it draws — a GM who thought they were
 * dressing one card would otherwise restyle a whole faction without knowing.
 */
export function CardTemplateField({ card }: TemplateFieldProps) {
  const { looks, options } = card;
  const noun = NOUN[card.kind];
  const active = looks.template;
  const matched = options.template === TEMPLATE_AUTO ? active : null;

  const autoLabel = !looks.automatic
    ? 'Automatic — off in Settings'
    : matched
      ? `Automatic — ${matched.template.name}`
      : 'Automatic — nothing matches';

  let note: string;
  if (active?.match) {
    note = `Matched from its ${active.match.via} “${active.match.value}”. `;
  } else if (active) {
    note = 'Picked for this card. ';
  } else if (options.template === TEMPLATE_AUTO && looks.automatic) {
    note = 'No template names this record’s clan or faction, so it is drawn in the kind’s own style. ';
  } else {
    note = '';
  }
  note += active
    ? `Look and motion below edit the ${active.template.name} template, for every card it draws. Its palette and fonts are in Settings → Card templates.`
    : `Look and motion below are remembered for every ${noun}, and can also be set in Settings → Card fonts, colours and motion.`;

  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-ash-400">Style</span>
      <select
        className={CARD_FIELD}
        value={options.template}
        onChange={(event) => card.setOptions({ template: event.target.value })}
      >
        <option value={TEMPLATE_AUTO}>{autoLabel}</option>
        <option value={TEMPLATE_NONE}>{`No template — the plain ${noun} style`}</option>
        <optgroup label="Templates">
          {looks.templates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.name}
              {template.enabled ? '' : ' (switched off)'}
            </option>
          ))}
        </optgroup>
      </select>
      <span className="text-[11px] leading-relaxed text-ash-500">{note}</span>
    </label>
  );
}
