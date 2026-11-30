/**
 * Text blocks shared by the card layouts: a bulleted list under a heading, and a paragraph under
 * a heading.
 *
 * `listBlock` started life inside `card-mission.ts`; the cursed tool card (29 Nov 2026) needed
 * the same thing for its properties, so it moved here rather than being copied.
 *
 * Pure (CLAUDE.md §3). No colour literals — see the header of `card.ts`.
 */

import { svgParagraph, svgText, tone, wrapText, type Measurer, type ToneName } from './card';
import { EMPTY_PIECE, headingRule, type Piece } from './card-blocks';
import type { ThemeTokens } from './theme';

/** A bulleted list under a heading. At most `limit` items, each at most `linesEach` lines. */
export function listBlock(
  x: number,
  y: number,
  width: number,
  label: string,
  items: readonly string[],
  tokens: ThemeTokens,
  measure: Measurer,
  limit: number,
  linesEach = 2,
): Piece {
  const shown = items.filter((item) => item.trim()).slice(0, limit);
  if (shown.length === 0) return EMPTY_PIECE;

  const heading = headingRule(x, y, width, label, tokens, measure);
  const size = 23;
  const lineHeight = 31;

  let cursor = y + heading.height + 22;
  let svg = heading.svg;

  for (const item of shown) {
    const lines = wrapText(item, width - 26, size, false, measure, linesEach);
    svg +=
      svgText('·', { x, y: cursor, size, tone: tone(tokens, 'cursed-400'), bold: true }) +
      svgParagraph(
        lines,
        { x: x + 26, y: cursor, size, tone: tone(tokens, 'ash-300') },
        lineHeight,
      );
    cursor += lines.length * lineHeight + 8;
  }

  return { svg, defs: '', height: cursor - y + 6 };
}

/** A paragraph under a heading, clamped to `maxLines`. */
export function proseBlock(
  x: number,
  y: number,
  width: number,
  label: string,
  text: string,
  tokens: ThemeTokens,
  measure: Measurer,
  maxLines: number,
  textTone: ToneName = 'ash-300',
): Piece {
  if (!text.trim()) return EMPTY_PIECE;
  const heading = headingRule(x, y, width, label, tokens, measure);
  const size = 23;
  const lineHeight = 31;
  const lines = wrapText(text, width, size, false, measure, maxLines);
  const svg =
    heading.svg +
    svgParagraph(lines, { x, y: y + heading.height + 22, size, tone: tone(tokens, textTone) }, lineHeight);
  return { svg, defs: '', height: heading.height + 22 + (lines.length - 1) * lineHeight + 20 };
}
