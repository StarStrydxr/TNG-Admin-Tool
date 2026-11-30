import { CARD_SCALES, type CardScale } from '../../domain/card';
import type { CardState } from '../../hooks/useCard';
import type { AnimatedExport, CardMotionState } from '../../hooks/useCardMotion';
import { CARD_FORMATS, CARD_FORMAT_LABELS } from '../../services/cards';
import { CARD_BUTTON, CARD_FIELD } from './fieldStyles';

interface ExportsProps {
  readonly card: CardState;
  readonly motion: CardMotionState;
}

const PROGRESS_LABEL: Record<AnimatedExport, string> = {
  gif: 'Drawing the GIF',
  'gif-large': 'Drawing the large GIF',
  video: 'Recording the video — it takes as long as the animation runs',
};

/**
 * Getting a card out: three still formats and two animated ones.
 *
 * ⚠️ Anything that writes a file shows the path it wrote (CLAUDE.md §9). A GIF takes seconds to
 * draw and a video as long as the animation runs, so both say what they are doing while they do
 * it — a button that goes quiet for eight seconds reads as a button that did nothing.
 */
export function CardExports({ card, motion }: ExportsProps) {
  const { options } = card;
  const videoLabel = motion.videoExt ? motion.videoExt.toUpperCase() : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-ash-400">Still size</span>
          <select
            className={`${CARD_FIELD} w-auto`}
            value={options.scale}
            onChange={(event) => card.setOptions({ scale: Number(event.target.value) as CardScale })}
          >
            {CARD_SCALES.map((scale) => (
              <option key={scale} value={scale}>
                {scale}× — {card.width * scale}×{card.height * scale}
              </option>
            ))}
          </select>
        </label>

        {CARD_FORMATS.map((format) => (
          <button
            key={format}
            type="button"
            className={CARD_BUTTON}
            disabled={card.busy}
            title={CARD_FORMAT_LABELS[format]}
            onClick={() => void card.exportCard(format)}
          >
            Export {format.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs text-ash-400">Animated</span>
        <button
          type="button"
          className={CARD_BUTTON}
          disabled={card.busy}
          title="Plays by itself in Discord. Sized for an embed."
          onClick={() => void motion.exportAnimated('gif')}
        >
          Export GIF
        </button>
        <button
          type="button"
          className={CARD_BUTTON}
          disabled={card.busy}
          title="Sharper, and a larger file. Discord's upload limit still applies."
          onClick={() => void motion.exportAnimated('gif-large')}
        >
          Large GIF
        </button>
        {videoLabel ? (
          <button
            type="button"
            className={CARD_BUTTON}
            disabled={card.busy}
            title="Full size and a small file, but Discord shows it behind a play button."
            onClick={() => void motion.exportAnimated('video')}
          >
            Export {videoLabel}
          </button>
        ) : null}
      </div>

      {motion.progress ? (
        <p className="text-xs text-ash-300" role="status">
          {PROGRESS_LABEL[motion.progress.what]} — {Math.round(motion.progress.done * 100)}%
        </p>
      ) : null}

      <p className="text-[11px] leading-relaxed text-ash-500">
        Still size applies to PNG and JPEG; SVG is vector and opens in Inkscape or Illustrator. A
        GIF plays by itself when posted; {videoLabel ?? 'a video'} is sharper but waits for a
        click. Cards are written to a <code className="text-ash-400">cards</code> folder beside
        your exports.
        {options.presetId === 'sheet' ? (
          <>
            {' '}
            A sheet is a tall picture, so its GIF is larger than a card&apos;s — a full character
            sheet is about 3 MB with embers, and an aura or shimmer can take it past Discord&apos;s
            upload limit. The MP4 stays small.
          </>
        ) : null}
      </p>

      {card.lastPath ? (
        <div className="rounded border border-cursed-600/40 bg-cursed-600/5 px-3 py-2">
          <p className="text-xs text-ash-300">Written to</p>
          {/* Selectable, because copying the path is half of what this is for. */}
          <p className="mt-0.5 select-all break-all font-mono text-[11px] text-ash-400">
            {card.lastPath}
          </p>
          <button
            type="button"
            className="mt-2 rounded-md border border-void-700 px-3 py-1 text-xs text-ash-500 transition-colors hover:border-void-600 hover:text-ash-300"
            onClick={() => void card.revealFolder()}
          >
            Open exports folder
          </button>
        </div>
      ) : null}

      {card.error ? (
        <p className="rounded border border-blood-500/40 bg-blood-500/5 px-3 py-2 text-xs text-ash-300">
          {card.error}
        </p>
      ) : null}
    </div>
  );
}
