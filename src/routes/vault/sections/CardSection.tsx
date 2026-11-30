import { BriefingSection } from '../../../components/cards/BriefingSection';
import { CardDressFields } from '../../../components/cards/CardDressFields';
import { CardExports } from '../../../components/cards/CardExports';
import { CardPreview } from '../../../components/cards/CardPreview';
import { CardTemplateField } from '../../../components/cards/CardTemplateField';
import { CARD_FIELD } from '../../../components/cards/fieldStyles';
import { ErrorBoundary } from '../../../components/ErrorBoundary';
import { SectionCard } from '../../../components/SectionCard';
import { useCard } from '../../../hooks/useCard';
import { useCardMotion } from '../../../hooks/useCardMotion';
import {
  CARD_BLOCK_LABELS,
  CARD_FOCUS_IDS,
  CARD_FOCUS_LABELS,
  type CardFocus,
  type CardPresetId,
} from '../../../domain/card';
import type { CardKind } from '../../../domain/card-style';
import { SheetFields } from '../../../components/cards/SheetFields';
import type { CardSubject } from '../../../domain/card-render';

interface SectionProps {
  /** Any record a graphic can be made of — a character, a clan or a mission. */
  readonly subject: CardSubject;
}

const DESCRIPTIONS: Record<CardKind, { readonly title: string; readonly text: string }> = {
  character: {
    title: 'Card and sheet',
    text: 'A card, a banner or the whole character sheet for posting — still, or animated.',
  },
  clan: {
    title: 'Card',
    text: 'A card or a banner for this clan — still, or animated.',
  },
  mission: {
    title: 'Card and brief',
    text: 'A card, a banner or the full brief for this posting — still, or animated.',
  },
  'cursed-tool': {
    title: 'Card and sheet',
    text: 'A card, a banner or the whole sheet for this tool — still, or animated.',
  },
};

/**
 * The card, and everything about how it looks, moves and leaves the app.
 *
 * Mounted by the character sheet, the clan editor, the library and the mission generator with
 * nothing but the record — `useCard` works out the rest.
 */
export function CardSection(props: SectionProps) {
  return (
    <ErrorBoundary what="The card panel">
      <CardPanel {...props} />
    </ErrorBoundary>
  );
}

function CardPanel({ subject }: SectionProps) {
  const card = useCard(subject);
  const motion = useCardMotion(card);
  const { options } = card;
  const copy = DESCRIPTIONS[card.kind];

  return (
    <>
    <SectionCard title={copy.title} description={copy.text}>
      <div className="flex flex-wrap items-start gap-6">
        <CardPreview card={card} motion={motion} />

        <div className="min-w-[18rem] flex-1 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs text-ash-400">Shape</span>
              <select
                className={CARD_FIELD}
                value={options.presetId}
                onChange={(event) =>
                  card.setOptions({ presetId: event.target.value as CardPresetId })
                }
              >
                {card.presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.id === 'sheet'
                      ? `${preset.label} — ${preset.width} wide, grows to fit`
                      : `${preset.label} — ${preset.width}×${preset.height}`}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-ash-500">
                {card.presets.find((preset) => preset.id === options.presetId)?.note}
              </span>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs text-ash-400">Picture focus</span>
              <select
                className={CARD_FIELD}
                value={options.focus}
                onChange={(event) => card.setOptions({ focus: event.target.value as CardFocus })}
              >
                {CARD_FOCUS_IDS.map((id) => (
                  <option key={id} value={id}>
                    {CARD_FOCUS_LABELS[id]}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-ash-500">
                The picture is cropped to fill, so something is always lost.
              </span>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs text-ash-400">Title</span>
              <input
                type="text"
                className={CARD_FIELD}
                value={options.title}
                placeholder="The record's own name"
                onChange={(event) => card.setOptions({ title: event.target.value })}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs text-ash-400">Subtitle</span>
              <input
                type="text"
                className={CARD_FIELD}
                value={options.subtitle}
                placeholder="A line under the title"
                onChange={(event) => card.setOptions({ subtitle: event.target.value })}
              />
            </label>
          </div>

          {options.presetId === 'sheet' ? (
            <SheetFields card={card} />
          ) : (
            <fieldset>
              <legend className="mb-1.5 text-xs text-ash-400">Show</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {card.allowedBlocks.map((block) => (
                  <label key={block} className="flex items-center gap-1.5 text-xs text-ash-300">
                    <input
                      type="checkbox"
                      checked={options.blocks.includes(block)}
                      onChange={() => card.toggleBlock(block)}
                    />
                    {CARD_BLOCK_LABELS[card.kind][block]}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="border-t border-void-800 pt-4">
            <div className="mb-4">
              <CardTemplateField card={card} />
            </div>
            <CardDressFields
              kind={card.kind}
              decor={card.decor}
              motion={card.motion}
              onDecor={card.setDecor}
              onMotion={card.setMotion}
            />

          </div>

          <div className="border-t border-void-800 pt-4">
            <CardExports card={card} motion={motion} />
          </div>
        </div>
      </div>
    </SectionCard>
    {subject.kind === 'mission' ? (
      <ErrorBoundary what="The briefing film">
        <BriefingSection card={card} mission={subject} />
      </ErrorBoundary>
    ) : null}
    </>
  );
}
