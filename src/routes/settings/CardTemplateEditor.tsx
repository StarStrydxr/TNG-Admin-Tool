import { useEffect, useMemo, useState } from 'react';

import { CardDressFields } from '../../components/cards/CardDressFields';
import { TemplatePreview } from '../../components/cards/TemplatePreview';
import { ColorField } from '../../components/settings/ColorField';
import { ContrastReadout } from '../../components/settings/ContrastReadout';
import { shippedTemplate, type CardTemplate } from '../../domain/card-template';
import { CHARACTER_FACTIONS } from '../../domain/factions';
import { FONT_CHOICES, FONT_LABELS } from '../../domain/fonts';
import { SHEET_STYLES, SHEET_STYLE_LABELS, type SheetStyleId } from '../../domain/sheet-style';
import { checkThemeContrast, type ThemeSeed } from '../../domain/theme';

const FIELD =
  'w-full rounded border border-void-700 bg-void-850 px-2 py-1.5 text-sm text-ash-100 ' +
  'outline-none transition-colors placeholder:text-ash-500 focus:border-cursed-500';

const BUTTON =
  'rounded-md border border-void-700 px-3 py-1.5 text-xs text-ash-400 transition-colors ' +
  'hover:border-void-600 hover:text-ash-200';

const SEED_FIELDS: readonly { key: keyof ThemeSeed; label: string; hint: string }[] = [
  { key: 'background', label: 'Background', hint: 'Behind the card' },
  { key: 'surface', label: 'Panel', hint: 'The card itself' },
  { key: 'border', label: 'Borders', hint: 'The frame and the rules' },
  { key: 'text', label: 'Text', hint: 'Brightest text; the dimmer tiers derive from it' },
  { key: 'accent', label: 'Accent', hint: 'Grade chip, headings, the faction’s colour' },
  { key: 'danger', label: 'Danger', hint: 'Stamps and seals' },
];

interface NameListProps {
  readonly label: string;
  readonly hint: string;
  readonly value: readonly string[];
  readonly suggestions: readonly string[];
  readonly listId: string;
  readonly onChange: (value: readonly string[]) => void;
}

/**
 * Names, comma-separated. Committed when the box loses focus rather than on every keystroke,
 * because splitting as you type swallows the comma you have just typed.
 */
function NameList({ label, hint, value, suggestions, listId, onChange }: NameListProps) {
  const joined = value.join(', ');
  const [draft, setDraft] = useState(joined);
  useEffect(() => setDraft(joined), [joined]);

  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-ash-400">{label}</span>
      <input
        type="text"
        className={FIELD}
        list={listId}
        value={draft}
        placeholder="None"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => onChange(draft.split(',').map((name) => name.trim()).filter(Boolean))}
      />
      <datalist id={listId}>
        {suggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <span className="text-[11px] text-ash-500">{hint}</span>
    </label>
  );
}

interface EditorProps {
  readonly template: CardTemplate;
  readonly clanNames: readonly string[];
  readonly onChange: (template: CardTemplate) => void;
  readonly onDuplicate: () => void;
  readonly onDelete: () => void;
}

/**
 * Everything about one card template: what it is for, its palette with the theme editor's own
 * readability readout, its faces, its look and motion, its sheet style, and a sample card.
 */
export function CardTemplateEditor({ template, clanNames, onChange, onDuplicate, onDelete }: EditorProps) {
  const checks = useMemo(() => checkThemeContrast(template.seed), [template.seed]);
  const shipped = template.builtIn ? shippedTemplate(template.id) : null;
  const patch = (change: Partial<CardTemplate>) => onChange({ ...template, ...change });

  return (
    <div className="space-y-5 rounded-md border border-void-700 p-4">
      <div className="flex flex-wrap items-start gap-5">
        <TemplatePreview template={template} />
        <div className="min-w-[16rem] flex-1 space-y-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-ash-400">Name</span>
            <input type="text" className={FIELD} value={template.name} onChange={(event) => patch({ name: event.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-ash-400">Description</span>
            <input type="text" className={FIELD} value={template.note} placeholder="What it looks like, in a line" onChange={(event) => patch({ note: event.target.value })} />
          </label>
          <NameList
            label="Factions"
            hint="A card for a record whose faction or affiliation is one of these is drawn in this template."
            value={template.factions}
            suggestions={CHARACTER_FACTIONS}
            listId={`factions-${template.id}`}
            onChange={(factions) => patch({ factions })}
          />
          <NameList
            label="Clans"
            hint="A clan match wins over a faction match. Case, punctuation and the word “Clan” do not count."
            value={template.clans}
            suggestions={clanNames}
            listId={`clans-${template.id}`}
            onChange={(clans) => patch({ clans })}
          />
          <label className="flex items-center gap-2 text-sm text-ash-300">
            <input type="checkbox" checked={template.enabled} onChange={(event) => patch({ enabled: event.target.checked })} />
            Switched on — matched automatically and offered on every card
          </label>
        </div>
      </div>

      <fieldset className="border-t border-void-800 pt-4">
        <legend className="mb-2 text-xs font-medium text-ash-300">Palette</legend>
        <div className="flex flex-col gap-3">
          {SEED_FIELDS.map((field) => (
            <ColorField
              key={field.key}
              label={field.label}
              hint={field.hint}
              value={template.seed[field.key]}
              onChange={(value) => patch({ seed: { ...template.seed, [field.key]: value } })}
            />
          ))}
        </div>
        <div className="mt-3">
          <ContrastReadout checks={checks} />
        </div>
      </fieldset>

      <fieldset className="grid grid-cols-1 gap-3 border-t border-void-800 pt-4 sm:grid-cols-3">
        <legend className="mb-2 text-xs font-medium text-ash-300">Lettering and sheet</legend>
        {(['display', 'body'] as const).map((slot) => (
          <label key={slot} className="flex flex-col gap-1">
            <span className="text-xs text-ash-400">{slot === 'display' ? 'Display face' : 'Body face'}</span>
            <input
              type="text"
              className={FIELD}
              list="template-fonts"
              value={template.fonts[slot]}
              onChange={(event) => patch({ fonts: { ...template.fonts, [slot]: event.target.value } })}
            />
          </label>
        ))}
        <datalist id="template-fonts">
          {FONT_CHOICES.map((choice) => (
            <option key={choice} value={choice}>
              {FONT_LABELS[choice]}
            </option>
          ))}
        </datalist>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-ash-400">Sheet style</span>
          <select
            className={FIELD}
            value={template.sheet.style}
            onChange={(event) => patch({ sheet: { style: event.target.value as SheetStyleId } })}
          >
            {SHEET_STYLES.map((style) => (
              <option key={style} value={style}>
                {SHEET_STYLE_LABELS[style]}
              </option>
            ))}
          </select>
        </label>
      </fieldset>

      <div className="border-t border-void-800 pt-4">
        <CardDressFields
          decor={template.decor}
          motion={template.motion}
          onDecor={(change) => patch({ decor: { ...template.decor, ...change } })}
          onMotion={(change) => patch({ motion: { ...template.motion, ...change } })}
        />
      </div>

      <div className="flex flex-wrap gap-2 border-t border-void-800 pt-4">
        <button type="button" className={BUTTON} onClick={onDuplicate}>
          Duplicate
        </button>
        {shipped ? (
          <button type="button" className={BUTTON} onClick={() => onChange(shipped)}>
            Reset to as shipped
          </button>
        ) : (
          <button type="button" className={`${BUTTON} hover:border-blood-500 hover:text-blood-500`} onClick={onDelete}>
            Delete template
          </button>
        )}
      </div>
    </div>
  );
}
