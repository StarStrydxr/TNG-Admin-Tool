/**
 * The briefing film panel's state: the script, the laid-out film, its preview and its exports.
 *
 * Shares the card's picture, palette, fonts and writer (`useCard`), so a film and the mission's
 * card always agree. The style, the shape, the loop and the issuer for each style are remembered
 * with the mission card style; the title, dateline and which sections show are for this film only.
 *
 * The preview shows the **finished** briefing while still, and the whole film on request: nothing
 * moves that nobody asked to see move (reduced motion, CLAUDE.md §9).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  DEFAULT_SECTIONS,
  briefingScript,
  filmFileStem,
  type BriefingOverrides,
  type BriefingSections,
  type BriefingSettings,
} from '../domain/briefing';
import type { Mission } from '../domain/entities';
import { encodeGif, playAnimation, recordVideo } from '../services/animation';
import { filmAnimation, filmGifScale, prepareFilm, type PreparedFilm } from '../services/briefing';
import { useAnnouncer } from './useAnnouncer';
import { useVideoExt } from './useVideoExt';
import type { CardState } from './useCard';
import type { AnimatedExport } from './useCardMotion';

/** Preview pixels per design unit: 640 wide for the wide film, 360 for the tall one. */
const PREVIEW_SCALE = { wide: 0.5, tall: 0.36 } as const;

export interface BriefingState {
  readonly settings: BriefingSettings;
  readonly setSettings: (patch: Partial<BriefingSettings>) => void;
  readonly issuer: string;
  readonly setIssuer: (issuer: string) => void;
  readonly overrides: BriefingOverrides;
  readonly setOverrides: (patch: Partial<BriefingOverrides>) => void;
  readonly sections: BriefingSections;
  readonly toggleSection: (section: keyof BriefingSections) => void;
  readonly canvasRef: React.RefObject<HTMLCanvasElement>;
  readonly ready: boolean;
  readonly playing: boolean;
  readonly play: () => void;
  readonly stop: () => void;
  /** Seconds, once laid out. */
  readonly duration: number;
  readonly videoExt: 'mp4' | 'webm' | null;
  readonly exportFilm: (what: AnimatedExport) => Promise<void>;
  readonly progress: { readonly what: AnimatedExport; readonly done: number } | null;
  readonly lastPath: string;
  readonly error: string;
}

export function useBriefing(card: CardState, mission: Mission): BriefingState {
  const { announce } = useAnnouncer();
  const videoExt = useVideoExt();
  const settings = card.briefing;
  const [overrides, setOverridesState] = useState<BriefingOverrides>({ title: '', dateline: '' });
  const [sections, setSections] = useState<BriefingSections>(DEFAULT_SECTIONS);
  const [film, setFilm] = useState<PreparedFilm | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState<BriefingState['progress']>(null);
  const [lastPath, setLastPath] = useState('');
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stopRef = useRef<() => void>(() => undefined);

  const script = useMemo(
    () => briefingScript(mission, settings, overrides, sections),
    [mission, settings, overrides, sections],
  );
  const input = useMemo(
    () => ({
      script,
      loop: settings.loop,
      tokens: card.tokens,
      accent: settings.accents[settings.style],
      picture: card.portrait,
      fonts: card.fonts,
    }),
    [script, settings.loop, settings.accents, settings.style, card.tokens, card.portrait, card.fonts],
  );

  const stop = useCallback(() => {
    stopRef.current();
    stopRef.current = () => undefined;
    setPlaying(false);
  }, []);

  // Lay the film out again whenever anything in it changes; a preview in progress is now stale.
  useEffect(() => {
    let cancelled = false;
    stop();
    void prepareFilm(input)
      .then((prepared) => {
        if (!cancelled) setFilm(prepared);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [input, stop]);

  // Still, the preview is the finished briefing.
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!film || playing || !canvas || !context) return;
    const animation = filmAnimation(film, PREVIEW_SCALE[film.script.shape]);
    canvas.width = animation.width;
    canvas.height = animation.height;
    animation.draw(context, film.timeline.intro + 0.5);
  }, [film, playing]);

  const play = useCallback(() => {
    const canvas = canvasRef.current;
    if (!film || !canvas) return;
    stop();
    setPlaying(true);
    stopRef.current = playAnimation(canvas, filmAnimation(film, PREVIEW_SCALE[film.script.shape]), () => setPlaying(false));
  }, [film, stop]);

  const exportFilm = useCallback(
    async (what: AnimatedExport) => {
      stop();
      card.setBusy(true);
      setError('');
      setProgress({ what, done: 0 });
      const onProgress = (done: number) => setProgress({ what, done });
      try {
        const prepared = film ?? (await prepareFilm(input));
        const stem = filmFileStem(mission, settings.style, settings.shape);
        if (what === 'video') {
          const { bytes, ext } = await recordVideo(filmAnimation(prepared, 1), onProgress);
          setLastPath(await card.writeFile(ext, bytes, stem));
        } else {
          const scale = filmGifScale(prepared.script, what === 'gif-large');
          const bytes = await encodeGif(filmAnimation(prepared, scale), onProgress);
          setLastPath(await card.writeFile('gif', bytes, stem));
        }
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        setError(message);
        announce(`The briefing film could not be written. ${message}`);
      } finally {
        setProgress(null);
        card.setBusy(false);
      }
    },
    [stop, card, film, input, mission, settings.style, settings.shape, announce],
  );

  useEffect(() => stop, [stop]);

  return {
    settings,
    setSettings: card.setBriefing,
    issuer: settings.issuers[settings.style],
    setIssuer: useCallback(
      (issuer: string) => card.setBriefing({ issuers: { ...settings.issuers, [settings.style]: issuer } }),
      [card, settings.issuers, settings.style],
    ),
    overrides,
    setOverrides: useCallback((patch: Partial<BriefingOverrides>) => setOverridesState((old) => ({ ...old, ...patch })), []),
    sections,
    toggleSection: useCallback(
      (section: keyof BriefingSections) => setSections((old) => ({ ...old, [section]: !old[section] })),
      [],
    ),
    canvasRef,
    ready: film !== null,
    playing,
    play,
    stop,
    duration: film?.timeline.total ?? 0,
    videoExt,
    exportFilm,
    progress,
    lastPath,
    error,
  };
}
