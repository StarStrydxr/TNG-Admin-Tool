/**
 * Playing a card's animation in the panel, and writing it out as a GIF or a video.
 *
 * Sits beside `useCard` rather than inside it, which is already at the size the conventions ask
 * files to stay under (CLAUDE.md §9), and because a still card needs none of this.
 *
 * The preview never plays by itself. It plays when somebody presses Play, once, and returns to
 * the still — so the reduced-motion setting is respected by not moving anything nobody asked to
 * see move (§9), and an open card panel is not a thing flickering in the corner of the screen.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { tone } from '../domain/card';
import {
  encodeCardGif,
  gifScale,
  playCard,
  prepareCard,
  recordCardVideo,
  timelineFor,
  type MotionColours,
} from '../services/card-animate';
import { useAnnouncer } from './useAnnouncer';
import { useVideoExt } from './useVideoExt';
import type { CardState } from './useCard';

/** Preview pixels per card unit — about twice the panel's on-screen width, so it stays sharp. */
const PREVIEW_SCALE = 0.56;

export type AnimatedExport = 'gif' | 'gif-large' | 'video';

export interface CardMotionState {
  readonly canvasRef: React.RefObject<HTMLCanvasElement>;
  readonly playing: boolean;
  readonly play: () => void;
  readonly stop: () => void;
  /** Seconds from start to finish, for the panel to say how long it runs. */
  readonly duration: number;
  /** 'mp4', 'webm', or null on a machine that cannot record video. */
  readonly videoExt: 'mp4' | 'webm' | null;
  readonly exportAnimated: (what: AnimatedExport) => Promise<void>;
  /** What is being written and how far along it is, or null. */
  readonly progress: { readonly what: AnimatedExport; readonly done: number } | null;
}

export function useCardMotion(card: CardState): CardMotionState {
  const { announce } = useAnnouncer();
  const videoExt = useVideoExt();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stopRef = useRef<() => void>(() => undefined);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState<CardMotionState['progress']>(null);

  const colours = useMemo<MotionColours>(
    () => ({
      background: tone(card.tokens, 'void-950'),
      ember: tone(card.tokens, 'cursed-500'),
      emberBright: tone(card.tokens, 'cursed-400'),
      shimmer: tone(card.tokens, 'ash-100'),
      all: Object.values(card.tokens),
    }),
    [card.tokens],
  );

  const timeline = useMemo(() => timelineFor(card.doc, card.motion), [card.doc, card.motion]);

  const stop = useCallback(() => {
    stopRef.current();
    stopRef.current = () => undefined;
    setPlaying(false);
  }, []);

  // A changed card or motion ends a preview in progress: it would be showing the old one.
  useEffect(() => stop, [card.doc, card.motion, stop]);

  const play = useCallback(() => {
    stop();
    setPlaying(true);
    let cancelled = false;
    stopRef.current = () => {
      cancelled = true;
    };
    void prepareCard(card.doc, PREVIEW_SCALE)
      .then((prepared) => {
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        stopRef.current = playCard(canvas, prepared, card.motion, colours, timeline, () =>
          setPlaying(false),
        );
      })
      .catch((cause: unknown) => {
        setPlaying(false);
        card.setError(cause instanceof Error ? cause.message : String(cause));
      });
  }, [stop, card, colours, timeline]);

  const exportAnimated = useCallback(
    async (what: AnimatedExport) => {
      stop();
      card.setBusy(true);
      card.setError('');
      setProgress({ what, done: 0 });
      const onProgress = (done: number) => setProgress({ what, done });
      try {
        if (what === 'video') {
          const { bytes, ext } = await recordCardVideo({
            doc: card.doc,
            motion: card.motion,
            colours,
            scale: 1,
            onProgress,
          });
          await card.writeFile(ext, bytes);
        } else {
          const bytes = await encodeCardGif({
            doc: card.doc,
            motion: card.motion,
            colours,
            scale: gifScale(card.doc, what === 'gif-large'),
            onProgress,
          });
          await card.writeFile('gif', bytes);
        }
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        card.setError(message);
        announce(`The animated card could not be written. ${message}`);
      } finally {
        setProgress(null);
        card.setBusy(false);
      }
    },
    [stop, card, colours, announce],
  );

  return {
    canvasRef,
    playing,
    play,
    stop,
    duration: timeline.total,
    videoExt,
    exportAnimated,
    progress,
  };
}
