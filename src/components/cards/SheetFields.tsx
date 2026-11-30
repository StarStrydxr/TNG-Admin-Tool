import { SHEET_STYLES, SHEET_STYLE_LABELS, SHEET_STYLE_NOTES, type SheetStyleId } from '../../domain/sheet-style';
import type { CardState } from '../../hooks/useCard';
import { CARD_FIELD } from './fieldStyles';

interface SheetFieldsProps {
  readonly card: CardState;
}

/**
 * The full sheet's own controls: its style, and which sections it shows.
 *
 * Shown in place of the card's block list when the shape is Sheet. The style is remembered for
 * the kind, like the rest of the dress; the sections are per sheet, because what to leave off is
 * usually about this record rather than every one.
 */
export function SheetFields({ card }: SheetFieldsProps) {
  return (
    <div className="space-y-4">
      <label className="flex flex-col gap-1">
        <span className="text-xs text-ash-400">Sheet style</span>
        <select
          className={CARD_FIELD}
          value={card.sheet.style}
          onChange={(event) => card.setSheet({ style: event.target.value as SheetStyleId })}
        >
          {SHEET_STYLES.map((style) => (
            <option key={style} value={style}>
              {SHEET_STYLE_LABELS[style]}
            </option>
          ))}
        </select>
        <span className="text-[11px] text-ash-500">{SHEET_STYLE_NOTES[card.sheet.style]}</span>
      </label>

      <fieldset>
        <legend className="mb-1.5 text-xs text-ash-400">Show</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {card.sheetSections.map((section) => (
            <label key={section.id} className="flex items-center gap-1.5 text-xs text-ash-300">
              <input
                type="checkbox"
                checked={!card.options.hidden.includes(section.id)}
                onChange={() => card.toggleSection(section.id)}
              />
              {section.label}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-ash-500">
          Empty sections leave themselves out. GM notes never appear on a sheet. The sheet grows to
          fit — {card.width}×{card.height} as it stands.
        </p>
      </fieldset>
    </div>
  );
}
