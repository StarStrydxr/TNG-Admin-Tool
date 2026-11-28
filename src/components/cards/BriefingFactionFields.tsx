import { FACTION_ACCENTS, isUnPact } from '../../domain/briefing';
import { tone } from '../../domain/card';
import { DELTA_RANKS, DELTA_RANK_LABELS, DELTA_RANK_NOTES } from '../../domain/sigils';
import type { BriefingState } from '../../hooks/useBriefing';
import type { CardState } from '../../hooks/useCard';
import { SigilIcon } from '../brand/SigilIcon';
import { ColorField } from '../settings/ColorField';
import { CARD_BUTTON } from './fieldStyles';

interface FactionFieldsProps {
  readonly card: CardState;
  readonly film: BriefingState;
}

/**
 * What belongs to the faction rather than the mission: its colour, UN-PACT's crest and
 * Deltaforce's rank sigil. All remembered with the mission card style.
 */
export function BriefingFactionFields({ card, film }: FactionFieldsProps) {
  const { settings } = film;
  const { style } = settings;
  const own = settings.accents[style];
  const fallback = FACTION_ACCENTS[style];
  const setAccent = (value: string) => film.setSettings({ accents: { ...settings.accents, [style]: value } });

  return (
    <div className="space-y-3 rounded border border-void-800 px-3 py-3">
      <ColorField
        label="Faction colour"
        hint={own ? 'Used for this style’s accent: lines, labels, the crest and the sigil.' : 'Using the mission card’s own colours.'}
        value={own || tone(card.tokens, 'cursed-500')}
        onChange={setAccent}
      />
      <div className="flex flex-wrap gap-2">
        {fallback && own !== fallback ? (
          <button type="button" className={CARD_BUTTON} onClick={() => setAccent(fallback)}>
            Back to the faction’s colour
          </button>
        ) : null}
        {own ? (
          <button type="button" className={CARD_BUTTON} onClick={() => setAccent('')}>
            Use the card’s colours
          </button>
        ) : null}
      </div>

      {style === 'military' ? (
        <label className="flex items-center gap-1.5 text-xs text-ash-300">
          <input type="checkbox" checked={settings.crest} onChange={(event) => film.setSettings({ crest: event.target.checked })} />
          Show the UN-PACT crest
          {!isUnPact(film.issuer || 'UN-PACT') ? <span className="text-ash-500"> — only when UN-PACT is the issuer</span> : null}
        </label>
      ) : null}

      {style === 'deltaforce' ? (
        <fieldset>
          <legend className="mb-1.5 text-xs text-ash-400">Rank</legend>
          <div className="flex flex-wrap gap-2">
            {DELTA_RANKS.map((rank) => (
              <button
                key={rank}
                type="button"
                aria-pressed={settings.rank === rank}
                className={[CARD_BUTTON, 'flex items-center gap-2', settings.rank === rank ? 'border-cursed-500 text-ash-100' : ''].join(' ')}
                onClick={() => film.setSettings({ rank })}
              >
                <SigilIcon rank={rank} size={22} className={settings.rank === rank ? 'text-cursed-400' : 'text-ash-400'} />
                {DELTA_RANK_LABELS[rank]}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-ash-500">{DELTA_RANK_NOTES[settings.rank]}</p>
        </fieldset>
      ) : null}
    </div>
  );
}
