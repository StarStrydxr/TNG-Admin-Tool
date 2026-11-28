import {
  BRIEFING_SHAPES,
  BRIEFING_SHAPE_LABELS,
  BRIEFING_STYLES,
  BRIEFING_STYLE_LABELS,
  BRIEFING_STYLE_NOTES,
  DEFAULT_ISSUERS,
  ISSUER_SUGGESTIONS,
  SECTION_LABELS,
  type BriefingSections,
  type BriefingShape,
  type BriefingStyle,
} from '../../domain/briefing';
import type { Mission } from '../../domain/entities';
import { useBriefing } from '../../hooks/useBriefing';
import type { CardState } from '../../hooks/useCard';
import type { AnimatedExport } from '../../hooks/useCardMotion';
import { useClans } from '../../hooks/useClans';
import { SectionCard } from '../SectionCard';
import { BriefingFactionFields } from './BriefingFactionFields';
import { CARD_BUTTON, CARD_FIELD } from './fieldStyles';

interface BriefingProps {
  readonly card: CardState;
  readonly mission: Mission;
}

const DATELINE_HINTS: Record<BriefingStyle, string> = {
  military: 'DAY n — and a running clock',
  deltaforce: 'DISPATCH and a running clock',
  militia: 'REC and a running clock',
  formal: 'Issued under seal',
};

const PROGRESS_LABEL: Record<AnimatedExport, string> = {
  gif: 'Drawing the GIF',
  'gif-large': 'Drawing the large GIF',
  video: 'Recording the video — it takes as long as the film runs',
};

/**
 * The briefing film: the posting as a short animated briefing, in the issuer's style.
 *
 * Mounted under the mission's card and brief, and shares their picture, colours and faces.
 */
export function BriefingSection({ card, mission }: BriefingProps) {
  const film = useBriefing(card, mission);
  const { clans } = useClans();
  const { settings } = film;
  const videoLabel = film.videoExt?.toUpperCase() ?? null;
  const issuers = [...new Set([...ISSUER_SUGGESTIONS, ...clans.map((clan) => (/\bclan$/i.test(clan.name.trim()) ? clan.name.trim() : `${clan.name.trim()} Clan`))])];
  const listId = `briefing-issuers-${mission.id}`;

  return (
    <SectionCard
      title="Briefing film"
      description="The posting as a short animated briefing — military for UN-PACT, an encrypted dispatch for Deltaforce, militia for rebel groups, formal for the Academy and the clans."
    >
      <div className="flex flex-wrap items-start gap-6">
        <div className="shrink-0" style={{ width: settings.shape === 'wide' ? 400 : 240 }}>
          <div className="overflow-hidden rounded border border-void-800 bg-void-950">
            <canvas
              ref={film.canvasRef}
              role="img"
              aria-label={`The ${BRIEFING_STYLE_LABELS[settings.style].toLowerCase()} briefing, ${film.playing ? 'playing' : 'finished'}`}
              className="block h-auto w-full"
            />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              className={CARD_BUTTON}
              disabled={card.busy || !film.ready}
              onClick={film.playing ? film.stop : film.play}
            >
              {film.playing ? 'Stop' : 'Play film'}
            </button>
            {film.ready ? <span className="text-[11px] text-ash-500">{film.duration.toFixed(1)} s</span> : null}
          </div>
        </div>

        <div className="min-w-[18rem] flex-1 space-y-4">
          <fieldset>
            <legend className="mb-1.5 text-xs text-ash-400">Style</legend>
            <div className="flex flex-wrap gap-2">
              {BRIEFING_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  aria-pressed={settings.style === style}
                  className={[
                    CARD_BUTTON,
                    settings.style === style ? 'border-cursed-500 text-ash-100' : '',
                  ].join(' ')}
                  onClick={() => film.setSettings({ style })}
                >
                  {BRIEFING_STYLE_LABELS[style]}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-ash-500">{BRIEFING_STYLE_NOTES[settings.style]}</p>
          </fieldset>

          <BriefingFactionFields card={card} film={film} />

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs text-ash-400">Shape</span>
              <select
                className={CARD_FIELD}
                value={settings.shape}
                onChange={(event) => film.setSettings({ shape: event.target.value as BriefingShape })}
              >
                {BRIEFING_SHAPES.map((shape) => (
                  <option key={shape} value={shape}>
                    {BRIEFING_SHAPE_LABELS[shape]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-ash-400">Issued by</span>
              <input
                className={CARD_FIELD}
                list={listId}
                value={film.issuer}
                placeholder={DEFAULT_ISSUERS[settings.style]}
                onChange={(event) => film.setIssuer(event.target.value)}
              />
              <datalist id={listId}>
                {issuers.map((issuer) => (
                  <option key={issuer} value={issuer} />
                ))}
              </datalist>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-ash-400">Title</span>
              <input
                className={CARD_FIELD}
                value={film.overrides.title}
                placeholder="The mission's own name"
                onChange={(event) => film.setOverrides({ title: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-ash-400">Opening line</span>
              <input
                className={CARD_FIELD}
                value={film.overrides.dateline}
                placeholder={DATELINE_HINTS[settings.style]}
                onChange={(event) => film.setOverrides({ dateline: event.target.value })}
              />
            </label>
          </div>
          <p className="text-[11px] text-ash-500">
            The issuer is remembered for each style. A clan name seals the formal briefing with its
            initials; the Academy seals with 次世代.
          </p>

          <fieldset>
            <legend className="mb-1.5 text-xs text-ash-400">Show</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {(Object.keys(SECTION_LABELS) as (keyof BriefingSections)[]).map((section) => (
                <label key={section} className="flex items-center gap-1.5 text-xs text-ash-300">
                  <input
                    type="checkbox"
                    checked={film.sections[section]}
                    onChange={() => film.toggleSection(section)}
                  />
                  {SECTION_LABELS[section]}
                </label>
              ))}
              <label className="flex items-center gap-1.5 text-xs text-ash-300">
                <input
                  type="checkbox"
                  checked={settings.loop}
                  onChange={(event) => film.setSettings({ loop: event.target.checked })}
                />
                Loop
              </label>
            </div>
            <p className="mt-1.5 text-[11px] text-ash-500">
              Only what fits is shown: a line that would run off the frame is left out whole. GM-only
              lines never appear.
            </p>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3 border-t border-void-800 pt-4">
            <button type="button" className={CARD_BUTTON} disabled={card.busy || !film.ready} onClick={() => void film.exportFilm('gif')}>
              Export GIF
            </button>
            <button type="button" className={CARD_BUTTON} disabled={card.busy || !film.ready} onClick={() => void film.exportFilm('gif-large')}>
              Large GIF
            </button>
            {videoLabel ? (
              <button type="button" className={CARD_BUTTON} disabled={card.busy || !film.ready} onClick={() => void film.exportFilm('video')}>
                Export {videoLabel}
              </button>
            ) : null}
          </div>

          <p className="text-[11px] leading-relaxed text-ash-500">
            A GIF plays by itself when posted. The military film with a picture is the heaviest — a
            large GIF of it can pass Discord's upload limit, where {videoLabel ?? 'a video'} stays small.
            Films are written to the mission's <code className="text-ash-400">cards</code> folder.
          </p>

          {film.progress ? (
            <p className="text-xs text-ash-300" role="status">
              {PROGRESS_LABEL[film.progress.what]} — {Math.round(film.progress.done * 100)}%
            </p>
          ) : null}

          {film.lastPath ? (
            <div className="rounded border border-cursed-600/40 bg-cursed-600/5 px-3 py-2">
              <p className="text-xs text-ash-300">Written to</p>
              <p className="mt-0.5 select-all break-all font-mono text-[11px] text-ash-400">{film.lastPath}</p>
              <button
                type="button"
                className="mt-2 rounded-md border border-void-700 px-3 py-1 text-xs text-ash-500 transition-colors hover:border-void-600 hover:text-ash-300"
                onClick={() => void card.revealFolder()}
              >
                Open exports folder
              </button>
            </div>
          ) : null}
          {film.error ? (
            <p className="text-xs text-blood-500" role="alert">
              {film.error}
            </p>
          ) : null}
        </div>
      </div>
    </SectionCard>
  );
}
