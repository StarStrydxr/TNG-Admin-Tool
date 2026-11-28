/**
 * Briefing films: a mission's script, painted in its style, as an `Animation` the shared player
 * and exporters (`services/animation.ts`) can play, encode as a GIF or record as a video.
 */

import type { BriefingScript, BriefingStyle } from '../../domain/briefing';
import { buildBriefingTimeline, fadeOut, type BriefingTimeline } from '../../domain/briefing-timeline';
import { accentTokens, type ThemeTokens } from '../../domain/theme';
import { even, type Animation } from '../animation';
import { prepareDeltaforce } from './deltaforce';
import { prepareFormal } from './formal';
import { loadPicture, paletteFrom, rgba, type BriefingAssets, type PreparedPainter } from './kit';
import { prepareMilitary } from './military';
import { prepareMilitia } from './militia';

const PAINTERS: Record<BriefingStyle, (script: BriefingScript, assets: BriefingAssets) => Promise<PreparedPainter>> = {
  military: prepareMilitary,
  deltaforce: prepareDeltaforce,
  militia: prepareMilitia,
  formal: prepareFormal,
};

export interface BriefingFilmInput {
  readonly script: BriefingScript;
  readonly loop: boolean;
  readonly tokens: ThemeTokens;
  /** The mission's picture as a data URL, or empty. */
  readonly picture: string;
  /** The faction's colour for the accent tokens, or empty for the card's own. */
  readonly accent: string;
  readonly fonts: { readonly display: string; readonly body: string };
}

export interface PreparedFilm {
  /** The script as laid out — anything that did not fit is gone. */
  readonly script: BriefingScript;
  readonly timeline: BriefingTimeline;
  readonly paint: (context: CanvasRenderingContext2D, t: number) => void;
  readonly colours: readonly string[];
  readonly ground: string;
}

/** Lay the film out and schedule it. Done once; every frame after is just `paint`. */
export async function prepareFilm(input: BriefingFilmInput): Promise<PreparedFilm> {
  const palette = paletteFrom(input.accent ? accentTokens(input.tokens, input.accent) : input.tokens);
  const picture = await loadPicture(input.picture);
  const prepared = await PAINTERS[input.script.style](input.script, { picture, palette, fonts: input.fonts });
  const timeline = buildBriefingTimeline(prepared.fitted, input.loop);
  return {
    script: prepared.fitted,
    timeline,
    paint: prepared.paint(timeline),
    colours: palette.all,
    ground: palette.ground,
  };
}

/** The film at `scale` pixels per design unit. */
export function filmAnimation(film: PreparedFilm, scale: number): Animation {
  const { timeline } = film;
  return {
    width: even(film.script.width * scale),
    height: even(film.script.height * scale),
    total: timeline.total,
    loop: timeline.loop,
    draw: (context, t) => {
      context.save();
      context.setTransform(scale, 0, 0, scale, 0, 0);
      film.paint(context, t);
      const visible = fadeOut(timeline, t);
      if (visible < 1) {
        context.fillStyle = rgba(film.ground, 1 - visible);
        context.fillRect(0, 0, film.script.width, film.script.height);
      }
      context.restore();
    },
    paletteTimes: [timeline.intro * 0.25, timeline.intro * 0.55, timeline.intro * 0.85, timeline.intro + 0.5],
    fixedColours: film.colours,
  };
}

/** How large a GIF is drawn. The wide film is legible at 800; the large one is full size. */
export function filmGifScale(script: BriefingScript, large: boolean): number {
  const target = script.shape === 'wide' ? (large ? 1280 : 800) : large ? 900 : 600;
  return Math.min(1, target / script.width);
}
