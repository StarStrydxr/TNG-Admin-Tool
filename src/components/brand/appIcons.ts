/**
 * The app's icon, one per interface (Dan, 2 Dec 2026 — "how about app icons for each interface
 * too?"), as SVG text.
 *
 * Each is the interface's own mark on a rounded tile, drawn big and plain enough to survive
 * being shrunk to 32 pixels on a taskbar:
 *
 * | Interface   | Mark                                                    |
 * |-------------|---------------------------------------------------------|
 * | Jujutsu     | The 次世代 seal, as on the board                        |
 * | Sorcerers   | A twisted shimenawa rope, three paper shide hanging     |
 * | Curse Users | A red thumbprint on a slip of paper, as on the vow      |
 * | Curses      | An eye with a slit pupil, as in the dock                |
 * | UN-PACT     | Display brackets; the crest is laid over by the painter |
 * | Deltaforce  | The Vessel sigil                                        |
 * | Neutral     | A ring cut by one level rule                            |
 *
 * ⚠️ **No colour lives here** (CLAUDE.md §9). Every colour is an argument: the live window icon
 * is painted in the theme's tokens as they stand (`services/app-icon.ts`), and the icon files
 * for the installed app in each faction preset's (CLAUDE.md, "App icons"). The only strings
 * that reach the markup are hex colours checked by `isHexColour` and numbers.
 *
 * The UN-PACT crest is a raster mask (`assets/factions/un-pact-crest.png`), which an SVG drawn
 * to a canvas cannot load, so `needsCrest` tells the painter to lay it on afterwards.
 */

import type { InterfaceStyle } from '../../domain/shell';
import { sigilSvg } from '../../domain/sigils';
import { SEAL_BODY, SEAL_GLYPHS, SEAL_HEIGHT, SEAL_WIDTH } from './art';

/** The six theme colours an icon is painted in — a `ThemeSeed`'s fields, as tokens resolve them. */
export interface IconPalette {
  readonly background: string;
  readonly surface: string;
  readonly border: string;
  readonly text: string;
  readonly accent: string;
  readonly danger: string;
}

/** The canvas every icon is drawn on, in SVG units. Rasterised at whatever size is wanted. */
export const ICON_SIZE = 256;

export function isHexColour(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function checked(palette: IconPalette): IconPalette {
  for (const [key, value] of Object.entries(palette)) {
    if (!isHexColour(value)) throw new Error(`Icon colour "${key}" is not a hex colour: ${value}`);
  }
  return palette;
}

/** The rounded tile every mark sits on. */
function tile(p: IconPalette, fill = p.background): string {
  return `<rect x="6" y="6" width="244" height="244" rx="54" fill="${fill}" stroke="${p.border}" stroke-width="5"/>`;
}

function seal(p: IconPalette): string {
  const height = 196;
  const scale = height / SEAL_HEIGHT;
  const x = (ICON_SIZE - SEAL_WIDTH * scale) / 2;
  return (
    tile(p) +
    `<g transform="translate(${x.toFixed(2)} 30) rotate(-2 ${((SEAL_WIDTH * scale) / 2).toFixed(2)} 98) scale(${scale.toFixed(4)})">` +
    `<path fill="${p.danger}" fill-rule="evenodd" d="${SEAL_BODY}${SEAL_GLYPHS}"/></g>`
  );
}

/** A point on the rope's sag: a curve from (40, 72) down through (128, 118) and up to (216, 72). */
function onRope(t: number): readonly [number, number, number] {
  const [x0, y0, cx, cy, x1] = [40, 72, 128, 118, 216];
  const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1;
  const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t ** 2 * y0;
  const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
  const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y0 - cy);
  return [x, y, (Math.atan2(dy, dx) * 180) / Math.PI];
}

function rope(p: IconPalette): string {
  // Straw twisted into a rope: tilted lobes laid along the sag, each outlined so the twist reads.
  const lobes = Array.from({ length: 10 }, (_, index) => {
    const [x, y, angle] = onRope(index / 9);
    return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="19" ry="13" transform="rotate(${(angle + 38).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${p.accent}" stroke="${p.background}" stroke-width="3"/>`;
  }).join('');
  // A shide: one strip of paper cut and folded so it hangs as a zig-zag of offset blocks.
  const shide = (t: number, width: number, block: number, count: number) => {
    const [x, y] = onRope(t);
    return Array.from({ length: count }, (_, index) => {
      const shift = index % 2 === 0 ? -width * 0.3 : width * 0.3;
      return `<rect x="${(x - width / 2 + shift).toFixed(1)}" y="${(y + 10 + index * block).toFixed(1)}" width="${width}" height="${block + 1}" fill="${p.text}"/>`;
    }).join('');
  };
  return tile(p) + shide(0.5, 28, 30, 4) + shide(0.2, 18, 20, 4) + shide(0.8, 18, 20, 4) + lobes;
}

function thumbprint(p: IconPalette): string {
  const rings = [64, 50, 37, 25, 13]
    .map((r, index) =>
      `<ellipse cx="128" cy="134" rx="${r}" ry="${(r * 1.22).toFixed(1)}" fill="none" stroke="${p.danger}" stroke-width="9" stroke-dasharray="${index % 2 ? '22 7' : '34 9'}" transform="rotate(${index * 11 - 16} 128 134)"/>`,
    )
    .join('');
  return (
    tile(p) +
    `<rect x="44" y="32" width="168" height="196" rx="4" fill="${p.text}" transform="rotate(-6 128 130)"/>` +
    rings
  );
}

function eye(p: IconPalette): string {
  const almond = 'M20 128Q128 26 236 128Q128 230 20 128Z';
  return (
    tile(p) +
    `<path d="${almond}" fill="${p.surface}"/>` +
    `<clipPath id="eye"><path d="${almond}"/></clipPath>` +
    `<g clip-path="url(#eye)"><circle cx="128" cy="128" r="54" fill="${p.accent}"/>` +
    `<ellipse cx="128" cy="128" rx="11" ry="46" fill="${p.background}"/></g>` +
    `<path d="${almond}" fill="none" stroke="${p.text}" stroke-width="10" stroke-linejoin="round"/>`
  );
}

function brackets(p: IconPalette): string {
  const arm = 40;
  const corner = (x: number, y: number, dx: number, dy: number) =>
    `<path d="M${x} ${y + dy * arm}V${y}H${x + dx * arm}" fill="none" stroke="${p.accent}" stroke-width="12"/>`;
  return tile(p, p.surface) + corner(36, 36, 1, 1) + corner(220, 36, -1, 1) + corner(36, 220, 1, -1) + corner(220, 220, -1, -1);
}

function sigil(p: IconPalette): string {
  // The film's strokes are hairlines at 512; thickened so the sigil still reads at 32 px.
  const markup = sigilSvg('vessel')
    .replace(/stroke-width="([\d.]+)"/g, (_, width: string) => `stroke-width="${(Number(width) * 2.4).toFixed(2)}"`)
    .replace('<svg ', `<svg x="22" y="20" width="212" height="212" color="${p.accent}" `);
  return tile(p) + markup;
}

function level(p: IconPalette): string {
  return (
    tile(p, p.surface) +
    `<circle cx="128" cy="128" r="70" fill="none" stroke="${p.text}" stroke-width="16"/>` +
    `<path d="M34 128H222" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>`
  );
}

const MARKS: Record<InterfaceStyle, (p: IconPalette) => string> = {
  jujutsu: seal,
  sorcerers: rope,
  'curse-users': thumbprint,
  curses: eye,
  'un-pact': brackets,
  deltaforce: sigil,
  neutral: level,
};

/** The icon for an interface, as a complete SVG document, in the colours given. */
export function appIconSvg(style: InterfaceStyle, palette: IconPalette): string {
  const p = checked(palette);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ICON_SIZE} ${ICON_SIZE}" width="${ICON_SIZE}" height="${ICON_SIZE}">${MARKS[style](p)}</svg>`;
}

/** Whether the painter has to lay the UN-PACT crest over the SVG once it is drawn. */
export function needsCrest(style: InterfaceStyle): boolean {
  return style === 'un-pact';
}
