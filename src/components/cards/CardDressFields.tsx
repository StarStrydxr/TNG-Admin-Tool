import {
  CARD_FRAMES,
  CARD_FRAME_LABELS,
  CARD_PATTERNS,
  CARD_PATTERN_LABELS,
  CARD_PICTURES,
  CARD_PICTURE_LABELS,
  type CardDecor,
} from '../../domain/card-decor';
import {
  AMBIENTS,
  AMBIENT_LABELS,
  MOTION_PRESETS,
  MOTION_PRESET_LABELS,
  MOTION_PRESET_NOTES,
  MOTION_SPEEDS,
  MOTION_SPEED_LABELS,
  type CardMotion,
} from '../../domain/card-motion';
import { CARD_FIELD } from './fieldStyles';

interface DressProps {
  readonly decor: CardDecor;
  readonly motion: CardMotion;
  readonly onDecor: (patch: Partial<CardDecor>) => void;
  readonly onMotion: (patch: Partial<CardMotion>) => void;
}

const HOLDS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8] as const;

interface SelectProps<T extends string> {
  readonly label: string;
  readonly value: T;
  readonly options: readonly T[];
  readonly labels: Record<T, string>;
  readonly onChange: (value: T) => void;
}

function Select<T extends string>({ label, value, options, labels, onChange }: SelectProps<T>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-ash-400">{label}</span>
      <select className={CARD_FIELD} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {labels[option]}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * How a kind of card is dressed and how it moves.
 *
 * Saved per kind in Settings, not per card, so a choice made on one character's card applies to
 * the next one too — the same standing as the card's fonts and colours. Used on the card panel
 * and in Settings → Card fonts and colours, so the two can never offer different options.
 */
export function CardDressFields({ decor, motion, onDecor, onMotion }: DressProps) {
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-ash-300">Look</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            label="Frame"
            value={decor.frame}
            options={CARD_FRAMES}
            labels={CARD_FRAME_LABELS}
            onChange={(frame) => onDecor({ frame })}
          />
          <Select
            label="Pattern"
            value={decor.pattern}
            options={CARD_PATTERNS}
            labels={CARD_PATTERN_LABELS}
            onChange={(pattern) => onDecor({ pattern })}
          />
          <Select
            label="Picture"
            value={decor.picture}
            options={CARD_PICTURES}
            labels={CARD_PICTURE_LABELS}
            onChange={(picture) => onDecor({ picture })}
          />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-ash-300">Motion</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Entrance"
            value={motion.preset}
            options={MOTION_PRESETS}
            labels={MOTION_PRESET_LABELS}
            onChange={(preset) => onMotion({ preset })}
          />
          <Select
            label="Afterwards"
            value={motion.ambient}
            options={AMBIENTS}
            labels={AMBIENT_LABELS}
            onChange={(ambient) => onMotion({ ambient })}
          />
          <Select
            label="Speed"
            value={motion.speed}
            options={MOTION_SPEEDS}
            labels={MOTION_SPEED_LABELS}
            onChange={(speed) => onMotion({ speed })}
          />
          <label className="flex flex-col gap-1">
            <span className="text-xs text-ash-400">Hold the finished card for</span>
            <select
              className={CARD_FIELD}
              value={motion.hold}
              onChange={(event) => onMotion({ hold: Number(event.target.value) })}
            >
              {HOLDS.map((seconds) => (
                <option key={seconds} value={seconds}>
                  {seconds} seconds
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-1.5 text-[11px] text-ash-500">
          {MOTION_PRESET_NOTES[motion.preset]}
          {motion.ambient === 'embers' ? ' Embers drift up behind the words once it arrives.' : ''}
          {motion.ambient === 'shimmer' ? ' A glint of light passes over every few seconds.' : ''}
        </p>
        <label className="mt-2 flex items-center gap-1.5 text-xs text-ash-300">
          <input
            type="checkbox"
            checked={motion.loop}
            onChange={(event) => onMotion({ loop: event.target.checked })}
          />
          Loop — fade out and start again, rather than stopping on the finished card
        </label>
      </fieldset>
    </div>
  );
}
