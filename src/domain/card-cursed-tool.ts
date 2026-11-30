/**
 * The cursed tool card.
 *
 * Fourth of the kinds (TNG Staff, 29 Nov 2026: "a character sheet for Cursed Tools, with the
 * same benefits"). Like the clan card it is mostly a choice of blocks from `card-blocks.ts`: the
 * picture, the name, the grade chip, then the profile, properties, drawback and appearance, with
 * the provenance as the footer line. Its full sheet is `sheet-layout.ts`, shared with characters.
 *
 * ⚠️ **`notes` never appears.** A record's notes are the GM's own, and a picture has no spoiler
 * tags — the same line the mission card draws for `trueSituation`. `card-kinds.test.ts` holds it.
 *
 * Pure (CLAUDE.md §3). No colour literals — see the header of `card.ts`.
 */

import {
  defaultBlocks,
  focusAlignment,
  presetById,
  svgParagraph,
  svgText,
  tone,
  wrapText,
  type CardOptions,
  type Measurer,
} from './card';
import {
  EMPTY_PIECE,
  as,
  fits,
  gradeChip,
  pairGrid,
  panelClip,
  portraitBand,
  type Piece,
} from './card-blocks';
import { DEFAULT_DECOR, decorGround, decorTrim, frameRadius, type CardDecor } from './card-decor';
import { assembleDocument, type CardDocument } from './card-document';
import type { ResolvedCardFonts } from './card-style';
import { listBlock, proseBlock } from './card-text-blocks';
import { entityDisplayName, type CursedTool } from './entities';
import { gradeAbbrev, gradeLabel } from './grades';
import type { ThemeTokens } from './theme';

export interface CursedToolCardInput {
  readonly decor?: CardDecor;
  readonly tool: CursedTool;
  readonly options: CardOptions;
  readonly tokens: ThemeTokens;
  readonly measure: Measurer;
  readonly portrait: string;
  readonly fonts: ResolvedCardFonts;
  readonly fontFaceCss: string;
}

export function cursedToolCard(input: CursedToolCardInput): CardDocument {
  const { tool, options, tokens, measure } = input;
  const preset = presetById(options.presetId);
  const wide = preset.width > preset.height;

  const inset = wide ? 20 : 28;
  const pad = wide ? 40 : 44;
  const panel = { x: inset, y: inset, width: preset.width - inset * 2, height: preset.height - inset * 2 };

  const allowed = defaultBlocks('cursed-tool', options.presetId);
  const shown = new Set(options.blocks.filter((block) => allowed.includes(block)));

  const decor = input.decor ?? DEFAULT_DECOR;
  const clip = panelClip('card-panel', panel, frameRadius(decor));
  const ground = decorGround(preset.width, preset.height, inset, decor, tokens, clip);
  const pieces: Piece[] = [{ ...ground, defs: clip.defs + ground.defs, role: 'ground' }];

  const bandBox = wide
    ? { x: panel.x + panel.width * 0.52, y: panel.y, width: panel.width * 0.48, height: panel.height }
    : { x: panel.x, y: panel.y, width: panel.width, height: preset.height * 0.4 };

  const band = shown.has('portrait')
    ? portraitBand(bandBox, input.portrait, tokens, {
        fade: wide ? 'left' : 'down',
        device: gradeAbbrev(tool.grade),
        align: focusAlignment(options.focus),
        decor,
      })
    : EMPTY_PIECE;

  const textX = panel.x + pad;
  const textWidth = wide ? panel.width * 0.52 - pad * 2 : panel.width - pad * 2;

  const nameSize = wide ? 52 : 58;
  const nameLines = wrapText(
    options.title.trim() || entityDisplayName(tool),
    textWidth,
    nameSize,
    true,
    measure,
    2,
    'display',
  );
  const subtitle = options.subtitle.trim() || tool.form;
  const nameBaseline = wide
    ? panel.y + pad + nameSize
    : bandBox.y + bandBox.height - (subtitle ? 74 : 44) - (nameLines.length - 1) * nameSize * 1.1;

  pieces.push(
    { svg: clip.open + band.svg + clip.close, defs: band.defs, height: 0, role: 'picture' },
    {
      svg:
        svgParagraph(
          nameLines,
          { x: textX, y: nameBaseline, size: nameSize, tone: tone(tokens, 'ash-100'), bold: true, face: 'display' },
          nameSize * 1.1,
        ) +
        svgText(subtitle, {
          x: textX,
          y: nameBaseline + (nameLines.length - 1) * nameSize * 1.1 + 36,
          size: 25,
          tone: tone(tokens, 'ash-400'),
        }),
      defs: '',
      height: 0,
      role: 'title',
    },
    as('chip', gradeChip(panel.x + panel.width - pad, panel.y + pad - 8, gradeAbbrev(tool.grade), tokens, measure)),
  );

  let cursor = wide
    ? nameBaseline + (nameLines.length - 1) * nameSize * 1.1 + (subtitle ? 76 : 48)
    : bandBox.y + bandBox.height + 30;
  const gap = 20;
  const limit = panel.y + panel.height - pad - (shown.has('footer') ? 42 : 0);

  const place = (block: Piece) => {
    if (!fits(cursor, block, limit)) return;
    pieces.push(as('block', block));
    cursor += block.height + gap;
  };

  if (shown.has('profile')) {
    place(
      pairGrid(
        textX,
        cursor,
        textWidth,
        wide ? 2 : 3,
        [
          { label: 'Grade', value: gradeLabel(tool.grade) },
          { label: 'Form', value: tool.form },
          { label: 'Requirement', value: tool.ceRequirement },
        ],
        tokens,
        measure,
      ),
    );
  }
  if (shown.has('stats')) {
    place(listBlock(textX, cursor, textWidth, 'Properties', tool.properties, tokens, measure, wide ? 3 : 5));
  }
  if (shown.has('technique')) {
    place(proseBlock(textX, cursor, textWidth, 'Drawback', tool.drawback, tokens, measure, wide ? 2 : 3, 'ash-300'));
  }
  if (shown.has('extra')) {
    place(proseBlock(textX, cursor, textWidth, 'Appearance', tool.appearance, tokens, measure, 3));
  }

  if (shown.has('footer') && tool.provenance.trim()) {
    const right = wide ? panel.x + panel.width * 0.52 - pad : panel.x + panel.width - pad;
    const line = wrapText(tool.provenance, right - textX, 20, false, measure, 1)[0] ?? '';
    pieces.push({
      role: 'footer',
      svg: svgText(line, { x: textX, y: panel.y + panel.height - pad, size: 20, tone: tone(tokens, 'ash-500') }),
      defs: '',
      height: 0,
    });
  }

  pieces.push(...decorTrim(preset.width, preset.height, inset, decor, tokens));
  return assembleDocument(
    {
      width: preset.width,
      height: preset.height,
      fonts: input.fonts,
      fontFaceCss: input.fontFaceCss,
      title: `${entityDisplayName(tool)} — ${preset.label}`,
    },
    pieces,
  );
}
