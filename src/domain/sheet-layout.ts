/**
 * A full sheet, drawn: the header, the sections flowed into one column or two, the footer and the
 * style's ornament, as a `CardDocument` — so it previews, exports and animates through exactly
 * the same doors as a card (TNG Staff, 29 Nov 2026).
 *
 * **A sheet is as tall as what is on it.** The card shapes are fixed; this one is not, because a
 * fixed page either crops a full sheet or leaves half of a short one empty. The width is the
 * card's 1000, the height is worked out here and carried on the document, and everything
 * downstream (the preview, the PNG, the GIF) reads it from there. It stops at `MAX_HEIGHT`, and
 * a section that would cross it is left out whole, as `fits()` does on a card.
 *
 * In two columns, a section goes into whichever column is shorter, and a `span` section (the
 * stat block, the technique, the backstory) first evens the columns and then takes the full
 * width — so the page reads top to bottom and never leaves a long gap under one column.
 *
 * Pure (CLAUDE.md §3). No colour literals.
 */

import { focusAlignment, round, svgRect, svgText, tone, type CardOptions, type Measurer } from './card';
import { as, panelClip, type Piece } from './card-blocks';
import { DEFAULT_DECOR, decorGround, decorTrim, frameRadius, type CardDecor } from './card-decor';
import { assembleDocument, type CardDocument } from './card-document';
import type { ResolvedCardFonts } from './card-style';
import { SHEET_FACTS, SHEET_PICTURE, type SheetContent } from './sheet-content';
import { sheetHeader } from './sheet-header';
import { sectionPiece, type SheetKit } from './sheet-parts';
import { SHEET_RECIPES, SHEET_STYLE_LABELS, type SheetRecipe, type SheetStyleId } from './sheet-style';
import type { ThemeTokens } from './theme';

export const SHEET_WIDTH = 1000;
/** About seven card-heights. A sheet past this is a document, not a graphic. */
export const MAX_HEIGHT = 7000;

const INSET = 28;
const PAD = 44;
const GAP = 26;
const GUTTER = 28;
/** Room the Ofuda strip takes down the right-hand side. */
const STRIP = 74;

export interface SheetInput {
  readonly content: SheetContent;
  readonly style: SheetStyleId;
  readonly options: CardOptions;
  readonly tokens: ThemeTokens;
  readonly measure: Measurer;
  readonly portrait: string;
  readonly fonts: ResolvedCardFonts;
  readonly fontFaceCss: string;
  readonly decor?: CardDecor;
}

/** The style's stamp or seal, as a layer that arrives like the grade chip. */
function stamp(recipe: SheetRecipe, kit: SheetKit, anchor: { x: number; y: number }, gradeAbbrev: string): Piece | null {
  const { tokens, measure } = kit;
  let at = anchor;
  if (recipe.ornament === 'classified') {
    const word = 'CLASSIFIED';
    const width = measure(word, 50, true) + word.length * 6 + 40;
    // Kept on the page: centred on a photo near the edge, half of it ran off the panel.
    const reach = width / 2 + 10;
    at = { x: Math.min(Math.max(at.x, INSET + PAD + reach), SHEET_WIDTH - INSET - PAD - reach), y: at.y };
    const svg =
      `<g transform="rotate(-12 ${round(at.x)} ${round(at.y)})" opacity="0.85">` +
      svgRect(at.x - width / 2, at.y - 42, width, 70, { fill: 'none', stroke: tone(tokens, 'blood-500'), 'stroke-width': 5, rx: 6 }) +
      svgText(word, { x: at.x, y: at.y + 10, size: 50, tone: tone(tokens, 'blood-500'), bold: true, anchor: 'middle', tracking: 6 }) +
      `</g>`;
    return { svg, defs: '', height: 0, role: 'chip' };
  }
  if (recipe.ornament === 'seal') {
    const size = 96;
    const svg =
      `<g transform="rotate(-8 ${round(at.x)} ${round(at.y)})">` +
      svgRect(at.x - size / 2, at.y - size / 2, size, size, { fill: 'none', stroke: tone(tokens, 'blood-500'), 'stroke-width': 5, rx: 8 }) +
      svgRect(at.x - size / 2 + 8, at.y - size / 2 + 8, size - 16, size - 16, { fill: 'none', stroke: tone(tokens, 'blood-500'), 'stroke-width': 1.5, rx: 4 }) +
      svgText(gradeAbbrev, { x: at.x, y: at.y + 13, size: gradeAbbrev.length > 3 ? 26 : 36, tone: tone(tokens, 'blood-500'), bold: true, anchor: 'middle', face: 'display' }) +
      `</g>`;
    return { svg, defs: '', height: 0, role: 'chip' };
  }
  return null;
}

/** Ornaments that belong to the page itself, arriving with the frame. */
function pageTrim(recipe: SheetRecipe, kit: SheetKit, width: number, height: number, gradeAbbrev: string): Piece | null {
  const { tokens } = kit;
  const panel = { x: INSET, y: INSET, width: width - INSET * 2, height: height - INSET * 2 };
  if (recipe.ornament === 'rods') {
    const rod = (y: number) =>
      svgRect(INSET - 14, y - 11, width - (INSET - 14) * 2, 22, { rx: 11, fill: tone(tokens, 'void-700') }) +
      `<circle cx="${INSET - 14}" cy="${round(y)}" r="15" fill="${tone(tokens, 'cursed-500')}"/>` +
      `<circle cx="${width - INSET + 14}" cy="${round(y)}" r="15" fill="${tone(tokens, 'cursed-500')}"/>`;
    return { svg: rod(INSET + 2) + rod(height - INSET - 2), defs: '', height: 0, role: 'trim' };
  }
  if (recipe.ornament === 'hud') {
    const reach = 46;
    const off = 14;
    const stroke = tone(tokens, 'cursed-400');
    const corners = [
      [panel.x + off, panel.y + off, 1, 1],
      [panel.x + panel.width - off, panel.y + off, -1, 1],
      [panel.x + off, panel.y + panel.height - off, 1, -1],
      [panel.x + panel.width - off, panel.y + panel.height - off, -1, -1],
    ] as const;
    const svg = corners
      .map(([x, y, sx, sy]) => `<path d="M${round(x)} ${round(y + sy * reach)}V${round(y)}H${round(x + sx * reach)}" fill="none" stroke="${stroke}" stroke-width="3"/>`)
      .join('');
    return { svg, defs: '', height: 0, role: 'trim' };
  }
  if (recipe.ornament === 'strip') {
    const x = panel.x + panel.width - STRIP + 14;
    const top = panel.y + PAD;
    const length = panel.height - PAD * 2;
    const letters = gradeAbbrev.split('');
    const svg =
      svgRect(x, top, 42, length, { fill: tone(tokens, 'blood-500'), opacity: 0.9 }) +
      `<circle cx="${round(x + 21)}" cy="${round(top + 40)}" r="15" fill="none" stroke="${tone(tokens, 'ash-100')}" stroke-width="2.5"/>` +
      letters
        .map((letter, index) =>
          svgText(letter, { x: x + 21, y: top + 100 + index * 34, size: 26, tone: tone(tokens, 'ash-100'), bold: true, anchor: 'middle', face: 'display' }),
        )
        .join('') +
      `<circle cx="${round(x + 21)}" cy="${round(top + length - 40)}" r="7" fill="${tone(tokens, 'ash-100')}"/>`;
    return { svg, defs: '', height: 0, role: 'trim' };
  }
  return null;
}

export function sheetDocument(input: SheetInput): CardDocument {
  const { content, options, tokens, measure } = input;
  const recipe = SHEET_RECIPES[input.style];
  const kit: SheetKit = { tokens, measure, recipe };
  const decor = input.decor ?? DEFAULT_DECOR;
  const hidden = new Set(options.hidden);

  const x = INSET + PAD;
  const contentWidth = SHEET_WIDTH - (INSET + PAD) * 2 - (recipe.ornament === 'strip' ? STRIP : 0);
  // The clip's markup does not depend on the height, only its declaration does — that is made
  // again below, once the height is known.
  const provisional = { x: INSET, y: INSET, width: SHEET_WIDTH - INSET * 2, height: MAX_HEIGHT };
  const clipTags = panelClip('card-panel', provisional, frameRadius(decor));

  const header = sheetHeader({
    kit,
    content,
    panel: provisional,
    pad: PAD,
    contentWidth,
    portrait: input.portrait,
    decor,
    align: focusAlignment(options.focus),
    title: options.title.trim() || content.title,
    subtitle: options.subtitle.trim() || content.subtitle,
    showPicture: !hidden.has(SHEET_PICTURE),
    showFacts: !hidden.has(SHEET_FACTS),
    clip: clipTags,
  });

  const footerRoom = 70 + (recipe.ornament === 'seal' ? 50 : 0);
  const limit = MAX_HEIGHT - INSET - PAD - footerRoom;
  const blocks: Piece[] = [];
  const columnWidth = (contentWidth - GUTTER) / 2;
  const columns = [header.bottom + GAP + 6, header.bottom + GAP + 6];

  for (const section of content.sections) {
    if (hidden.has(section.id)) continue;
    const full = recipe.columns === 1 || section.span === true;
    const which = columns[0]! <= columns[1]! ? 0 : 1;
    const top = full ? Math.max(columns[0]!, columns[1]!) : columns[which]!;
    const left = full ? x : x + which * (columnWidth + GUTTER);
    const piece = sectionPiece(kit, section, left, top, full ? contentWidth : columnWidth);
    if (top + piece.height > limit) continue;
    blocks.push(as('block', piece));
    if (full) columns[0] = columns[1] = top + piece.height + GAP;
    else columns[which] = top + piece.height + GAP;
  }

  const bodyEnd = Math.max(columns[0]!, columns[1]!);
  const footerBaseline = bodyEnd + (recipe.ornament === 'seal' ? 70 : 24);
  const height = Math.ceil((footerBaseline + PAD + INSET + (recipe.ornament === 'rods' ? 10 : 0)) / 2) * 2;
  const panel = { x: INSET, y: INSET, width: SHEET_WIDTH - INSET * 2, height: height - INSET * 2 };
  const clip = panelClip('card-panel', panel, frameRadius(decor));
  const ground = decorGround(SHEET_WIDTH, height, INSET, decor, tokens, clip);

  const right = x + contentWidth;
  const sealRoom = recipe.ornament === 'seal' ? 130 : 0;
  const footer: Piece = {
    svg: recipe.centred
      ? svgText([content.footerLeft, content.footerRight].filter(Boolean).join('   ·   '), { x: x + contentWidth / 2, y: footerBaseline, size: 20, tone: tone(tokens, 'ash-500'), anchor: 'middle' })
      : svgText(content.footerLeft, { x, y: footerBaseline, size: 20, tone: tone(tokens, 'ash-500') }) +
        svgText(content.footerRight, { x: right - sealRoom, y: footerBaseline, size: 20, tone: tone(tokens, 'cursed-400'), anchor: 'end' }),
    defs: '',
    height: 0,
    role: 'footer',
  };

  const seal =
    recipe.ornament === 'seal'
      ? stamp(recipe, kit, { x: right - 54, y: footerBaseline - 30 }, content.gradeAbbrev)
      : stamp(recipe, kit, header.anchor, content.gradeAbbrev);
  const trim = pageTrim(recipe, kit, SHEET_WIDTH, height, content.gradeAbbrev);

  const pieces: Piece[] = [
    { ...ground, defs: clip.defs + ground.defs, role: 'ground' },
    ...(trim ? [trim] : []),
    ...header.pieces,
    ...blocks,
    footer,
    ...(seal ? [seal] : []),
    ...decorTrim(SHEET_WIDTH, height, INSET, decor, tokens),
  ];

  return assembleDocument(
    {
      width: SHEET_WIDTH,
      height,
      fonts: input.fonts,
      fontFaceCss: input.fontFaceCss,
      title: `${content.title} — ${SHEET_STYLE_LABELS[input.style]} sheet`,
    },
    pieces,
  );
}
