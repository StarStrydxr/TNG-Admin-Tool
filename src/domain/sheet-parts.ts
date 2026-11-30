/**
 * The parts a sheet section is drawn from: its heading, what it sits in, and its items.
 *
 * Each style picks one of each from `SHEET_RECIPES`; this module draws whichever was picked. A
 * section comes back as a single `Piece` with its height, so `sheet-layout.ts` can stack it,
 * put it in a column, or leave it out whole when it would not fit.
 *
 * Pure (CLAUDE.md §3). No colour literals — every fill and stroke goes through `tone()`.
 */

import { round, svgLine, svgParagraph, svgRect, svgText, tone, wrapText, type Measurer } from './card';
import { headingRule, type Pair, type Piece } from './card-blocks';
import type { SheetItem, SheetSection } from './sheet-content';
import type { SheetRecipe } from './sheet-style';
import type { ThemeTokens } from './theme';

export interface SheetKit {
  readonly tokens: ThemeTokens;
  readonly measure: Measurer;
  readonly recipe: SheetRecipe;
}

const LIST_LIMIT = 14;

function label(kit: SheetKit, text: string): string {
  return kit.recipe.labels === 'upper' ? text.toUpperCase() : text;
}

/** A section's heading, in the style's own manner. */
export function sectionHeading(kit: SheetKit, x: number, y: number, width: number, text: string): Piece {
  const { tokens, measure, recipe } = kit;
  const centre = x + width / 2;
  switch (recipe.heading) {
    case 'rule':
      return headingRule(x, y, width, text, tokens, measure);
    case 'bar': {
      const svg =
        svgRect(x, y, width, 40, { rx: 4, fill: tone(tokens, 'cursed-500') }) +
        svgText(label(kit, text), { x: x + 16, y: y + 27, size: 19, tone: tone(tokens, 'void-950'), bold: true, tracking: 1.6, face: 'display' });
      return { svg, defs: '', height: 56 };
    }
    case 'brush': {
      const size = 30;
      const half = measure(text, size, true, 'display') / 2 + 26;
      const diamond = (cx: number) =>
        `<path d="M${round(cx)} ${round(y + 14)}l7 7l-7 7l-7-7z" fill="${tone(tokens, 'cursed-500')}"/>`;
      const svg =
        svgLine(x, y + 21, centre - half - 14, y + 21, tone(tokens, 'void-600')) +
        svgLine(centre + half + 14, y + 21, x + width, y + 21, tone(tokens, 'void-600')) +
        diamond(centre - half) +
        diamond(centre + half) +
        svgText(text, { x: centre, y: y + 31, size, tone: tone(tokens, 'ash-100'), bold: true, anchor: 'middle', face: 'display' });
      return { svg, defs: '', height: 58 };
    }
    case 'slant': {
      const upper = label(kit, text);
      const w = measure(upper, 21, true, 'display') + upper.length * 1.4 + 56;
      const svg =
        `<path d="M${round(x + 14)} ${round(y)}H${round(x + w)}L${round(x + w - 14)} ${round(y + 42)}H${round(x)}Z" fill="${tone(tokens, 'ash-100')}"/>` +
        svgText(upper, { x: x + 26, y: y + 29, size: 21, tone: tone(tokens, 'void-950'), bold: true, tracking: 1.4, face: 'display' });
      return { svg, defs: '', height: 58 };
    }
    case 'prompt': {
      const svg =
        svgText(`// ${label(kit, text)}`, { x, y: y + 22, size: 21, tone: tone(tokens, 'cursed-400'), bold: true }) +
        `<line x1="${round(x)}" y1="${round(y + 36)}" x2="${round(x + width)}" y2="${round(y + 36)}" stroke="${tone(tokens, 'void-700')}" stroke-width="1.5" stroke-dasharray="6 6"/>`;
      return { svg, defs: '', height: 52 };
    }
    case 'stamp': {
      const upper = label(kit, text);
      const w = measure(upper, 19, true) + upper.length * 2.4 + 30;
      const svg =
        svgRect(x, y, w, 38, { fill: 'none', stroke: tone(tokens, 'blood-500'), 'stroke-width': 2.5, rx: 2 }) +
        svgText(upper, { x: x + 15, y: y + 26, size: 19, tone: tone(tokens, 'blood-500'), bold: true, tracking: 2.4 });
      return { svg, defs: '', height: 54 };
    }
    case 'spine': {
      const svg =
        svgText(text, { x, y: y + 26, size: 27, tone: tone(tokens, 'ash-100'), bold: true, face: 'display' }) +
        svgRect(x, y + 38, 46, 3, { fill: tone(tokens, 'cursed-500') });
      return { svg, defs: '', height: 56 };
    }
    case 'tab': {
      const w = measure(text, 21, true, 'display') + 44;
      const tabX = recipe.centred ? centre - w / 2 : x;
      const svg =
        svgLine(x, y + 38, x + width, y + 38, tone(tokens, 'cursed-500')) +
        svgRect(tabX, y, w, 38, { fill: tone(tokens, 'void-800'), stroke: tone(tokens, 'cursed-500'), 'stroke-width': 1.5, rx: 3 }) +
        svgText(text, { x: tabX + w / 2, y: y + 26, size: 21, tone: tone(tokens, 'ash-100'), bold: true, anchor: 'middle', face: 'display' });
      return { svg, defs: '', height: 56 };
    }
  }
}

/**
 * Wrap a value at its hyphens as well as its spaces, so "Japanese-British" in a narrow column
 * breaks after the hyphen rather than mid-word. `wrapText` breaks only at spaces and hard-splits
 * a word too long for the line; a marker after each hyphen gives it somewhere better to break,
 * and comes out again before anything is drawn.
 */
function wrapAtHyphens(value: string, width: number, measure: Measurer): readonly string[] {
  const MARK = '\u0001';
  const spaced = value.replace(/-(?=\S)/g, `-${MARK} `);
  return wrapText(spaced, width, 24, true, measure, 2).map((line) => line.split(`${MARK} `).join('').split(MARK).join(''));
}

/**
 * Pairs in a grid, label above value — the sheet's version of `pairGrid`.
 *
 * A value may take two lines, and a row is as tall as its tallest cell. On a card the values are
 * short and one line is right; on a sheet a narrow column meets "Black, white streak" and
 * "Grade 1 CE Control", and an ellipsis there hides the point of the field.
 */
export function pairs(kit: SheetKit, x: number, y: number, width: number, list: readonly Pair[], columns: number): Piece {
  const shown = list.filter((pair) => pair.value.trim());
  if (shown.length === 0) return { svg: '', defs: '', height: 0 };
  const { tokens, measure } = kit;
  const gutter = 22;
  const columnWidth = (width - gutter * (columns - 1)) / columns;
  const lineHeight = 29;
  const cells = shown.map((pair) => ({ pair, lines: wrapAtHyphens(pair.value, columnWidth, measure) }));

  let svg = '';
  let rowTop = y;
  for (let start = 0; start < cells.length; start += columns) {
    const row = cells.slice(start, start + columns);
    const tallest = Math.max(...row.map((cell) => cell.lines.length));
    row.forEach(({ pair, lines }, column) => {
      const cellX = x + column * (columnWidth + gutter);
      svg +=
        svgText(label(kit, pair.label), { x: cellX, y: rowTop + 15, size: 15, tone: tone(tokens, 'ash-500'), tracking: kit.recipe.labels === 'upper' ? 1.3 : 0 }) +
        svgParagraph(lines, { x: cellX, y: rowTop + 44, size: 24, tone: tone(tokens, pair.valueTone ?? 'ash-100'), bold: true }, lineHeight);
    });
    rowTop += 58 + (tallest - 1) * lineHeight;
  }
  return { svg, defs: '', height: rowTop - y };
}

function prose(kit: SheetKit, x: number, y: number, width: number, text: string, maxLines: number): Piece {
  const lines = wrapText(text, width, 22, false, kit.measure, maxLines);
  if (lines.length === 0) return { svg: '', defs: '', height: 0 };
  return {
    svg: svgParagraph(lines, { x, y: y + 22, size: 22, tone: tone(kit.tokens, 'ash-300') }, 31),
    defs: '',
    height: 22 + (lines.length - 1) * 31 + 10,
  };
}

function list(kit: SheetKit, x: number, y: number, width: number, item: Extract<SheetItem, { kind: 'list' }>): Piece {
  const { tokens, measure, recipe } = kit;
  const entries = item.entries.filter((entry) => entry.title.trim() || entry.detail.trim());
  const shown = entries.slice(0, LIST_LIMIT);
  const indent = 28;
  let cursor = y;
  let svg = '';
  for (const entry of shown) {
    const titleLines = entry.title.trim() ? wrapText(entry.title, width - indent, 22, true, measure, 2) : [];
    const detailLines = entry.detail.trim() ? wrapText(entry.detail, width - indent, 21, false, measure, 4) : [];
    svg += svgText(recipe.bullet, { x, y: cursor + 22, size: 20, tone: tone(tokens, 'cursed-400'), bold: true });
    if (titleLines.length) {
      svg += svgParagraph(titleLines, { x: x + indent, y: cursor + 22, size: 22, tone: tone(tokens, 'ash-100'), bold: true }, 30);
      cursor += titleLines.length * 30;
    }
    if (detailLines.length) {
      svg += svgParagraph(detailLines, { x: x + indent, y: cursor + (titleLines.length ? 18 : 22), size: 21, tone: tone(tokens, 'ash-300') }, 29);
      cursor += detailLines.length * 29 + (titleLines.length ? -4 : 0);
    }
    cursor += 14;
  }
  if (entries.length > shown.length) {
    svg += svgText(`and ${entries.length - shown.length} more`, { x: x + indent, y: cursor + 18, size: 19, tone: tone(tokens, 'ash-500') });
    cursor += 30;
  }
  return { svg, defs: '', height: cursor - y };
}

function named(kit: SheetKit, x: number, y: number, width: number, item: Extract<SheetItem, { kind: 'named' }>): Piece {
  const nameLines = item.name.trim() ? wrapText(item.name, width, 32, true, kit.measure, 2, 'display') : [];
  const nameSvg = svgParagraph(nameLines, { x, y: y + 32, size: 32, tone: tone(kit.tokens, 'cursed-400'), bold: true, face: 'display' }, 38);
  const used = nameLines.length ? 32 + (nameLines.length - 1) * 38 + 12 : 0;
  const body = prose(kit, x, y + used, width, item.text, item.maxLines);
  return { svg: nameSvg + body.svg, defs: '', height: used + body.height };
}

function itemPiece(kit: SheetKit, x: number, y: number, width: number, item: SheetItem): Piece {
  switch (item.kind) {
    case 'pairs':
      return pairs(kit, x, y, width, item.pairs, item.columns ?? (width > 600 ? 3 : 2));
    case 'prose':
      return prose(kit, x, y, width, item.text, item.maxLines);
    case 'list':
      return list(kit, x, y, width, item);
    case 'named':
      return named(kit, x, y, width, item);
  }
}

/** Padding inside each container, by kind. */
const PADDING: Record<SheetRecipe['container'], number> = { none: 0, panel: 22, box: 22, heavy: 22, spine: 0 };

/** A whole section — container, heading and items — at `x, y`, `width` wide. */
export function sectionPiece(kit: SheetKit, section: SheetSection, x: number, y: number, width: number): Piece {
  const { tokens, recipe } = kit;
  const pad = PADDING[recipe.container];
  const spine = recipe.container === 'spine' ? 22 : 0;
  const innerX = x + pad + spine;
  const innerWidth = width - pad * 2 - spine;

  const heading = sectionHeading(kit, innerX, y + pad, innerWidth, section.heading);
  let cursor = y + pad + heading.height;
  let body = '';
  for (const item of section.items) {
    const piece = itemPiece(kit, innerX, cursor, innerWidth, item);
    if (piece.height === 0) continue;
    body += piece.svg;
    cursor += piece.height + 12;
  }
  const height = cursor - y - 12 + pad + (pad ? 0 : 6);

  let frame = '';
  if (recipe.container === 'panel') {
    frame = svgRect(x, y, width, height, { rx: 10, fill: tone(tokens, 'void-850') });
  } else if (recipe.container === 'box') {
    frame = svgRect(x, y, width, height, { rx: 2, fill: 'none', stroke: tone(tokens, 'cursed-500'), 'stroke-width': 1.5 });
  } else if (recipe.container === 'heavy') {
    frame = svgRect(x, y, width, height, { fill: tone(tokens, 'void-900'), stroke: tone(tokens, 'ash-100'), 'stroke-width': 4 });
  } else if (recipe.container === 'spine') {
    frame = svgRect(x, y + 4, 3, height - 8, { fill: tone(tokens, 'cursed-500') });
  }

  return { svg: frame + heading.svg + body, defs: '', height };
}
