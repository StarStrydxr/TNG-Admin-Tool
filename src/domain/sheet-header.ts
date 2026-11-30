/**
 * The top of a full sheet: the picture, the name, the grade and the row of facts, in one of five
 * arrangements (`SheetHeader` in `sheet-style.ts`).
 *
 * Each returns its pieces already tagged with their animation roles — picture, title, chip, and
 * the facts as the first block — and how far down it reached, so the sections can start beneath
 * it. It also says where a style's stamp should land (`anchor`), because a CLASSIFIED stamp over
 * the photo needs to know where the photo went.
 *
 * Pure (CLAUDE.md §3). No colour literals — every fill and stroke goes through `tone()`.
 */

import { esc, round, svgParagraph, svgRect, svgText, tone, wrapText } from './card';
import { as, gradeChip, portraitBand, type Box, type Pair, type Piece } from './card-blocks';
import { pictureTreatment, type CardDecor } from './card-decor';
import type { SheetContent } from './sheet-content';
import { pairs, type SheetKit } from './sheet-parts';

export interface HeaderInput {
  readonly kit: SheetKit;
  readonly content: SheetContent;
  readonly panel: Box;
  readonly pad: number;
  /** Width the text may use, after any ornament's margin. */
  readonly contentWidth: number;
  readonly portrait: string;
  readonly decor: CardDecor;
  readonly align: string;
  readonly title: string;
  readonly subtitle: string;
  readonly showPicture: boolean;
  readonly showFacts: boolean;
  /** Wraps the bled band in the panel's clip — see `panelClip`. */
  readonly clip: { readonly open: string; readonly close: string };
}

export interface Header {
  readonly pieces: readonly Piece[];
  readonly bottom: number;
  /** Where a stamp over the header should be centred. */
  readonly anchor: { readonly x: number; readonly y: number };
}

/** A framed picture that does not bleed or fade — the dossier's photo, the scroll's portrait. */
function pictureBox(input: HeaderInput, box: Box, radius: number, brackets = false): Piece {
  const { tokens } = input.kit;
  const clipDef = `<clipPath id="sheet-photo"><rect x="${round(box.x)}" y="${round(box.y)}" width="${round(box.width)}" height="${round(box.height)}" rx="${radius}"/></clipPath>`;
  const treatment = pictureTreatment(input.decor, box, tokens);
  const inner = input.portrait
    ? `<image x="${round(box.x)}" y="${round(box.y)}" width="${round(box.width)}" height="${round(box.height)}" preserveAspectRatio="${esc(input.align)}" href="${esc(input.portrait)}" xlink:href="${esc(input.portrait)}"${treatment.imageAttrs}/>` +
      treatment.overlay
    : svgText(input.content.gradeAbbrev, {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2 + Math.min(box.height * 0.36, box.width * 0.28) * 0.36,
        size: Math.min(box.height * 0.36, box.width * 0.28),
        tone: tone(tokens, 'void-700'),
        bold: true,
        anchor: 'middle',
        opacity: 0.6,
      });

  let frame = svgRect(box.x, box.y, box.width, box.height, { rx: radius, fill: 'none', stroke: tone(tokens, 'void-600'), 'stroke-width': 2 });
  if (brackets) {
    const reach = 34;
    const off = 10;
    frame += [
      [box.x - off, box.y - off, 1, 1],
      [box.x + box.width + off, box.y - off, -1, 1],
      [box.x - off, box.y + box.height + off, 1, -1],
      [box.x + box.width + off, box.y + box.height + off, -1, -1],
    ]
      .map(([x, y, sx, sy]) => `<path d="M${round(x!)} ${round(y! + sy! * reach)}V${round(y!)}H${round(x! + sx! * reach)}" fill="none" stroke="${tone(tokens, 'cursed-400')}" stroke-width="3"/>`)
      .join('');
  }

  return {
    svg:
      `<g clip-path="url(#sheet-photo)">` +
      svgRect(box.x, box.y, box.width, box.height, { fill: tone(tokens, 'void-850') }) +
      inner +
      `</g>` +
      frame,
    defs: clipDef + treatment.defs,
    height: box.height,
    role: 'picture',
  };
}

function nameBlock(input: HeaderInput, x: number, baseline: number, width: number, size: number, maxLines: number, anchor: 'start' | 'middle' = 'start') {
  const { tokens, measure } = input.kit;
  const lines = wrapText(input.title, width, size, true, measure, maxLines, 'display');
  const lineHeight = size * 1.1;
  const subtitleY = baseline + (lines.length - 1) * lineHeight + Math.max(34, size * 0.62);
  const svg =
    svgParagraph(lines, { x, y: baseline, size, tone: tone(tokens, 'ash-100'), bold: true, face: 'display' }, lineHeight).replace(
      '<text ',
      anchor === 'middle' ? '<text text-anchor="middle" ' : '<text ',
    ) + svgText(input.subtitle, { x, y: subtitleY, size: 24, tone: tone(tokens, 'ash-400'), anchor });
  const bottom = input.subtitle.trim() ? subtitleY + 10 : baseline + (lines.length - 1) * lineHeight + 12;
  return { piece: { svg, defs: '', height: 0, role: 'title' as const }, bottom, lines: lines.length };
}

/** Facts, each centred in its own slot — for the centred headers. */
function centredFacts(input: HeaderInput, x: number, y: number, width: number, facts: readonly Pair[]): Piece {
  const { tokens, measure, recipe } = input.kit;
  const shown = facts.filter((fact) => fact.value.trim());
  if (shown.length === 0) return { svg: '', defs: '', height: 0 };
  const slot = width / shown.length;
  const svg = shown
    .map((fact, index) => {
      const cx = x + slot * index + slot / 2;
      const value = wrapText(fact.value, slot - 16, 24, true, measure, 1)[0] ?? '';
      return (
        svgText(recipe.labels === 'upper' ? fact.label.toUpperCase() : fact.label, { x: cx, y: y + 15, size: 15, tone: tone(tokens, 'ash-500'), anchor: 'middle', tracking: recipe.labels === 'upper' ? 1.3 : 0 }) +
        svgText(value, { x: cx, y: y + 44, size: 24, tone: tone(tokens, 'ash-100'), bold: true, anchor: 'middle' })
      );
    })
    .join('');
  return { svg, defs: '', height: 58 };
}

export function sheetHeader(input: HeaderInput): Header {
  const { kit, panel, pad, contentWidth, content } = input;
  const { tokens, measure } = kit;
  const x = panel.x + pad;
  const right = x + contentWidth;
  const chip = (cx: number, cy: number) => as('chip', gradeChip(cx, cy, content.gradeAbbrev, tokens, measure));
  const pieces: Piece[] = [];
  let bottom: number;
  let anchor = { x: right - 120, y: panel.y + pad + 80 };

  const facts = (top: number, width: number, columns: number, left = x): number => {
    if (!input.showFacts) return top;
    const piece = pairs(kit, left, top, width, content.facts, columns);
    if (piece.height) pieces.push(as('block', piece));
    return top + piece.height;
  };

  switch (kit.recipe.header) {
    case 'band':
    case 'banner': {
      const banner = kit.recipe.header === 'banner';
      const bandHeight = input.showPicture ? (banner ? 560 : 520) : banner ? 250 : 0;
      const band: Box = { x: panel.x, y: panel.y, width: panel.width, height: bandHeight };
      if (input.showPicture) {
        const piece = portraitBand(band, input.portrait, tokens, { fade: 'down', device: content.gradeAbbrev, align: input.align, decor: input.decor });
        pieces.push({ svg: input.clip.open + piece.svg + input.clip.close, defs: piece.defs, height: 0, role: 'picture' });
      }
      if (banner) {
        const top = Math.max(panel.y + pad, band.y + bandHeight - 170);
        const lines = wrapText(input.title, panel.width - pad * 2 - 40, 52, true, measure, 1, 'display');
        pieces.push({
          svg:
            `<path d="M${round(panel.x)} ${round(top + 26)}L${round(panel.x + panel.width)} ${round(top)}V${round(top + 104)}L${round(panel.x)} ${round(top + 130)}Z" fill="${tone(tokens, 'cursed-500')}"/>` +
            svgText(lines[0] ?? '', { x: x + 6, y: top + 86, size: 52, tone: tone(tokens, 'void-950'), bold: true, face: 'display' }) +
            svgText(input.subtitle, { x: x + 6, y: top + 176, size: 25, tone: tone(tokens, 'ash-300'), bold: true }),
          defs: '',
          height: 0,
          role: 'title',
        });
        bottom = top + (input.subtitle.trim() ? 200 : 150);
      } else if (input.showPicture) {
        const lines = wrapText(input.title, contentWidth, 60, true, measure, 2, 'display').length;
        const baseline = band.y + band.height - (input.subtitle ? 74 : 44) - (lines - 1) * 66;
        const name = nameBlock(input, x, baseline, contentWidth, 60, 2);
        pieces.push(name.piece);
        bottom = Math.max(band.y + band.height, name.bottom);
      } else {
        const name = nameBlock(input, x, panel.y + pad + 56, contentWidth - 120, 60, 2);
        pieces.push(name.piece);
        bottom = name.bottom;
      }
      pieces.push(chip(right, panel.y + pad - 8));
      bottom = facts(bottom + 26, contentWidth, 4);
      anchor = { x: right - 90, y: bottom - 40 };
      break;
    }
    case 'side': {
      const photoWidth = input.showPicture ? 320 : 0;
      const textWidth = contentWidth - (photoWidth ? photoWidth + 36 : 0);
      const photo: Box = { x: right - photoWidth, y: panel.y + pad, width: photoWidth, height: 410 };
      if (input.showPicture) pieces.push(pictureBox(input, photo, 6));
      const name = nameBlock(input, x, panel.y + pad + 50, textWidth - (photoWidth ? 0 : 120), 54, 3);
      pieces.push(name.piece);
      pieces.push(chip(photoWidth ? photo.x + photo.width - 12 : right, photoWidth ? photo.y + 12 : panel.y + pad - 8));
      const after = facts(name.bottom + 26, textWidth, photoWidth ? 2 : 4);
      bottom = Math.max(after, photoWidth ? photo.y + photo.height : after);
      anchor = photoWidth ? { x: photo.x + photo.width / 2, y: photo.y + photo.height - 50 } : { x: right - 160, y: after - 20 };
      break;
    }
    case 'centre': {
      const centre = x + contentWidth / 2;
      let top = panel.y + pad + (kit.recipe.ornament === 'rods' ? 24 : 0);
      if (input.showPicture) {
        const photo: Box = { x: centre - 170, y: top, width: 340, height: 420 };
        pieces.push(pictureBox(input, photo, 4));
        anchor = { x: photo.x + photo.width, y: photo.y + 40 };
        top = photo.y + photo.height + 30;
      }
      const name = nameBlock(input, centre, top + 56, contentWidth - 80, 56, 2, 'middle');
      pieces.push(name.piece);
      pieces.push(chip(right, panel.y + pad - 8));
      bottom = name.bottom;
      if (input.showFacts) {
        const row = centredFacts(input, x, bottom + 24, contentWidth, content.facts);
        if (row.height) pieces.push(as('block', row));
        bottom += 24 + row.height;
      }
      break;
    }
    case 'console': {
      const status = `> ${kit.recipe.labels === 'upper' ? 'SUBJECT FILE' : 'Subject file'} // ${content.gradeAbbrev}`;
      pieces.push({
        svg: svgText(status, { x, y: panel.y + pad + 16, size: 19, tone: tone(tokens, 'cursed-400'), bold: true }),
        defs: '',
        height: 0,
        role: 'chip',
      });
      const top = panel.y + pad + 54;
      const photoSize = input.showPicture ? 280 : 0;
      if (input.showPicture) pieces.push(pictureBox(input, { x: x + 12, y: top + 12, width: photoSize, height: photoSize }, 0, true));
      const textX = x + (photoSize ? photoSize + 60 : 0);
      const textWidth = right - textX;
      const name = nameBlock(input, textX, top + 52, textWidth, 46, 2);
      pieces.push(name.piece);
      const after = facts(name.bottom + 22, textWidth, 2, textX);
      bottom = Math.max(after, top + photoSize + 24);
      anchor = { x: right - 120, y: top + 40 };
      break;
    }
  }

  return { pieces, bottom, anchor };
}
