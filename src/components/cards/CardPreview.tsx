import type { CardState } from '../../hooks/useCard';
import type { CardMotionState } from '../../hooks/useCardMotion';
import { CARD_BUTTON } from './fieldStyles';

interface PreviewProps {
  readonly card: CardState;
  readonly motion: CardMotionState;
}

/**
 * The card, and its animation on request.
 *
 * Still, the preview is the document itself, dropped into the page as markup rather than as a
 * picture of one — exact, sharp at any size, and byte-for-byte what the SVG export writes.
 * Playing, a canvas is laid over it and the animation is drawn by the same function the GIF and
 * the video are drawn by, so what plays here is what gets written.
 */
export function CardPreview({ card, motion }: PreviewProps) {
  return (
    <div className="shrink-0" style={{ width: 260 }}>
      <div className="relative overflow-hidden rounded border border-void-800">
        <div
          /* The SVG is ours, built in `domain/card-*.ts` from escaped values — no user markup
             reaches it, which is what `esc()` is for. */
          dangerouslySetInnerHTML={{
            __html: card.svg.replace(/^<svg /, '<svg style="display:block;width:100%;height:auto" '),
          }}
        />
        <canvas
          ref={motion.canvasRef}
          aria-hidden
          className={['absolute inset-0 h-full w-full', motion.playing ? '' : 'invisible'].join(' ')}
        />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          className={CARD_BUTTON}
          disabled={card.busy}
          onClick={motion.playing ? motion.stop : motion.play}
        >
          {motion.playing ? 'Stop' : 'Play animation'}
        </button>
        <span className="text-[11px] text-ash-500">{motion.duration.toFixed(1)} s</span>
      </div>
    </div>
  );
}
