/**
 * How a card is dressed: its frame, the pattern on its panel, and how its picture is treated.
 *
 * Asked for by TNG Staff, 28 Nov 2026 ("more customization to the Player and Clan Cards"). One
 * set per card kind, kept in `Settings.cardStyles` beside the fonts and colours, so a choice
 * sticks between sessions and a clan banner can be dressed differently from a character card.
 *
 * ⚠️ **The defaults are the card as it already was** — a rounded panel, no pattern, the picture
 * as supplied — so the day this landed, nothing anybody had exported changed.
 *
 * ⚠️ **No colour literals, same as every other card module.** Everything is drawn through
 * `tone()`, and the two tests that scan card output for colours cover what this adds. The one
 * blend (`tinted`) colours with the accent token and lets the browser do the arithmetic.
 *
 * Pure (CLAUDE.md §3).
 */

import { round, svgRect, tone } from './card';
import type { Box, Piece } from './card-blocks';
import type { ThemeTokens } from './theme';

export const CARD_FRAMES = ['panel', 'double', 'talisman'] as const;
export type CardFrame = (typeof CARD_FRAMES)[number];

export const CARD_PATTERNS = ['none', 'screentone', 'focus', 'hatch'] as const;
export type CardPattern = (typeof CARD_PATTERNS)[number];

export const CARD_PICTURES = ['natural', 'ink', 'tinted'] as const;
export type CardPicture = (typeof CARD_PICTURES)[number];

export interface CardDecor {
  readonly frame: CardFrame;
  readonly pattern: CardPattern;
  readonly picture: CardPicture;
}

export const DEFAULT_DECOR: CardDecor = { frame: 'panel', pattern: 'none', picture: 'natural' };

export const CARD_FRAME_LABELS: Record<CardFrame, string> = {
  panel: 'Panel',
  double: 'Double rule',
  talisman: 'Talisman corners',
};

export const CARD_PATTERN_LABELS: Record<CardPattern, string> = {
  none: 'None',
  screentone: 'Screentone',
  focus: 'Focus lines',
  hatch: 'Hatching',
};

export const CARD_PICTURE_LABELS: Record<CardPicture, string> = {
  natural: 'As supplied',
  ink: 'Ink',
  tinted: 'Tinted',
};

function oneOf<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (list as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

/** Additive: a `config.json` from before this existed has no `decor` and gets the old look. */
export function parseDecor(value: unknown): CardDecor {
  const raw = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    frame: oneOf(CARD_FRAMES, raw['frame'], DEFAULT_DECOR.frame),
    pattern: oneOf(CARD_PATTERNS, raw['pattern'], DEFAULT_DECOR.pattern),
    picture: oneOf(CARD_PICTURES, raw['picture'], DEFAULT_DECOR.picture),
  };
}

/** The panel's corner radius. A talisman is a strip of paper; paper has corners. */
export function frameRadius(decor: CardDecor): number {
  return decor.frame === 'talisman' ? 4 : 26;
}

/**
 * The ground: the bled background, the panel, its frame and its pattern.
 *
 * Replaces the old `frame()`, which it reproduces exactly for the default decor. The pattern
 * goes inside `clipOpen`/`clipClose` — the panel clip the layout already declares — so a
 * pattern can never spill past the rounded corners.
 */
export function decorGround(
  width: number,
  height: number,
  inset: number,
  decor: CardDecor,
  tokens: ThemeTokens,
  clip: { readonly open: string; readonly close: string },
): Piece {
  const panel: Box = { x: inset, y: inset, width: width - inset * 2, height: height - inset * 2 };
  const radius = frameRadius(decor);

  const base =
    svgRect(0, 0, width, height, { fill: tone(tokens, 'void-950') }) +
    svgRect(panel.x, panel.y, panel.width, panel.height, {
      rx: radius,
      fill: tone(tokens, 'void-900'),
      stroke: tone(tokens, 'void-700'),
      'stroke-width': 2,
    });

  const pattern = patternPiece(panel, decor.pattern, tokens);

  return {
    svg: base + (pattern.svg ? clip.open + pattern.svg + clip.close : ''),
    defs: pattern.defs,
    height: 0,
  };
}

/**
 * The frame's trim — the double rule or the talisman brackets — as its own top layer, so the
 * picture does not cover it. Empty for the plain panel. Spread it onto the end of a card's pieces.
 */
export function decorTrim(
  width: number,
  height: number,
  inset: number,
  decor: CardDecor,
  tokens: ThemeTokens,
): Piece[] {
  const panel: Box = { x: inset, y: inset, width: width - inset * 2, height: height - inset * 2 };
  const svg = frameTrim(panel, decor, tokens);
  return svg ? [{ svg, defs: '', height: 0, role: 'trim' }] : [];
}

function frameTrim(panel: Box, decor: CardDecor, tokens: ThemeTokens): string {
  if (decor.frame === 'double') {
    const gap = 12;
    return svgRect(panel.x + gap, panel.y + gap, panel.width - gap * 2, panel.height - gap * 2, {
      rx: Math.max(0, frameRadius(decor) - gap / 2),
      fill: 'none',
      stroke: tone(tokens, 'void-600'),
      'stroke-width': 1.5,
      opacity: 0.7,
    });
  }

  if (decor.frame === 'talisman') {
    // An L at each corner, in the accent — the brackets a seal is pressed between.
    const reach = Math.min(64, panel.width * 0.08);
    const off = 12;
    const stroke = tone(tokens, 'cursed-500');
    const corners = [
      [panel.x + off, panel.y + off, 1, 1],
      [panel.x + panel.width - off, panel.y + off, -1, 1],
      [panel.x + off, panel.y + panel.height - off, 1, -1],
      [panel.x + panel.width - off, panel.y + panel.height - off, -1, -1],
    ] as const;
    return corners
      .map(
        ([x, y, sx, sy]) =>
          `<path d="M${round(x)} ${round(y + sy * reach)}V${round(y)}H${round(
            x + sx * reach,
          )}" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="square"/>`,
      )
      .join('');
  }

  return '';
}

function patternPiece(panel: Box, pattern: CardPattern, tokens: ThemeTokens): Piece {
  const ink = tone(tokens, 'void-700');

  if (pattern === 'screentone') {
    // Dots, thinning out toward the top-left so the name side stays clean. The mask reads alpha
    // rather than luminance, so a light theme does not turn it inside out.
    const defs =
      `<pattern id="card-tone" width="13" height="13" patternUnits="userSpaceOnUse">` +
      `<circle cx="6.5" cy="6.5" r="1.8" fill="${ink}"/></pattern>` +
      `<linearGradient id="card-tone-fade" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${ink}" stop-opacity="0"/>` +
      `<stop offset="1" stop-color="${ink}" stop-opacity="1"/></linearGradient>` +
      `<mask id="card-tone-mask" style="mask-type:alpha">` +
      svgRect(panel.x, panel.y, panel.width, panel.height, { fill: 'url(#card-tone-fade)' }) +
      `</mask>`;
    return {
      svg: svgRect(panel.x, panel.y, panel.width, panel.height, {
        fill: 'url(#card-tone)',
        mask: 'url(#card-tone-mask)',
      }),
      defs,
      height: 0,
    };
  }

  if (pattern === 'hatch') {
    const defs =
      `<pattern id="card-hatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">` +
      `<rect x="0" y="0" width="3" height="16" fill="${tone(tokens, 'void-800')}"/></pattern>`;
    return {
      svg: svgRect(panel.x, panel.y, panel.width, panel.height, { fill: 'url(#card-hatch)' }),
      defs,
      height: 0,
    };
  }

  if (pattern === 'focus') return { svg: focusLines(panel, tokens), defs: '', height: 0 };

  return { svg: '', defs: '', height: 0 };
}

/**
 * Manga focus lines: thin wedges radiating from a point up and to the right, stopping short of
 * it so the middle stays open. Deterministic — the jitter is a fixed function of the index, so
 * the same card always draws the same lines.
 */
export function focusLines(panel: Box, tokens: ThemeTokens): string {
  const fx = panel.x + panel.width * 0.78;
  const fy = panel.y + panel.height * 0.24;
  const outer = Math.hypot(panel.width, panel.height);
  const count = 84;
  const fill = tone(tokens, 'void-800');

  const wedges: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const jitter = Math.sin(index * 12.9898) * 0.5 + 0.5;
    const angle = (index / count) * Math.PI * 2 + jitter * 0.05;
    const half = 0.003 + jitter * 0.009;
    const inner = outer * (0.16 + ((index * 7) % 5) * 0.04);
    const tip = [fx + Math.cos(angle) * inner, fy + Math.sin(angle) * inner];
    const a = [fx + Math.cos(angle - half) * outer, fy + Math.sin(angle - half) * outer];
    const b = [fx + Math.cos(angle + half) * outer, fy + Math.sin(angle + half) * outer];
    wedges.push(
      `M${round(tip[0]!)} ${round(tip[1]!)}L${round(a[0]!)} ${round(a[1]!)}L${round(b[0]!)} ${round(b[1]!)}Z`,
    );
  }
  return `<path d="${wedges.join('')}" fill="${fill}" opacity="0.85"/>`;
}

/**
 * What the picture treatment adds: a filter for the `<image>`, and for `tinted`, a layer of the
 * accent blended over it in `color` mode — the picture's light and shade, in the accent's hue.
 */
export function pictureTreatment(
  decor: CardDecor,
  box: Box,
  tokens: ThemeTokens,
): { readonly defs: string; readonly imageAttrs: string; readonly overlay: string } {
  if (decor.picture === 'natural') return { defs: '', imageAttrs: '', overlay: '' };

  const defs =
    `<filter id="card-ink" color-interpolation-filters="sRGB">` +
    `<feColorMatrix type="saturate" values="0"/>` +
    `<feComponentTransfer>` +
    ['R', 'G', 'B']
      .map((c) => `<feFunc${c} type="linear" slope="1.35" intercept="-0.12"/>`)
      .join('') +
    `</feComponentTransfer></filter>`;

  const overlay =
    decor.picture === 'tinted'
      ? svgRect(box.x, box.y, box.width, box.height, {
          fill: tone(tokens, 'cursed-500'),
          style: 'mix-blend-mode:color',
        })
      : '';

  return { defs, imageAttrs: ' filter="url(#card-ink)"', overlay };
}
