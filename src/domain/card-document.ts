/**
 * A card as layers, and back into one SVG.
 *
 * Every layout builds a list of `Piece`s. Assembling them here groups them into named layers —
 * `ground`, `picture`, `title`, `chip`, `block-1`…, `footer` — which is what lets an animation
 * move the title without moving the picture (`card-motion.ts`). Serialised whole, a document is
 * exactly the SVG the layouts always wrote, each layer in a `<g data-layer>`; serialised one
 * layer at a time, it is what the animator rasterises.
 *
 * ⚠️ **A single layer still carries every `defs`.** A clip path or gradient declared by one
 * piece is referenced from another (the panel clip is declared with the ground and used by the
 * picture), and a layer rendered without the declaration silently loses the clip — the bug
 * `card.test.ts` already guards for the whole document.
 *
 * Pure (CLAUDE.md §3).
 */

import { svgDocument } from './card-svg';
import type { Piece } from './card-blocks';
import type { LayerRef, LayerRole } from './card-motion';
import type { ResolvedCardFonts } from './card-style';

export interface CardLayer extends LayerRef {
  readonly svg: string;
}

export interface CardDocument {
  readonly width: number;
  readonly height: number;
  readonly title: string;
  readonly defs: string;
  readonly layers: readonly CardLayer[];
  readonly fonts: ResolvedCardFonts;
  readonly fontFaceCss: string;
}

export interface DocumentHead {
  readonly width: number;
  readonly height: number;
  readonly title: string;
  readonly fonts: ResolvedCardFonts;
  readonly fontFaceCss: string;
}

export function assembleDocument(head: DocumentHead, pieces: readonly Piece[]): CardDocument {
  const layers: { id: string; role: LayerRole; svg: string }[] = [];
  const used = new Map<LayerRole, number>();

  for (const piece of pieces) {
    const current = layers[layers.length - 1];
    if (!piece.role && current) {
      current.svg += piece.svg;
      continue;
    }
    const role = piece.role ?? 'block';
    const count = (used.get(role) ?? 0) + 1;
    used.set(role, count);
    // Only blocks repeat. The others get their plain name, which is what reads well in a file.
    const id = role === 'block' ? `block-${count}` : count === 1 ? role : `${role}-${count}`;
    layers.push({ id, role, svg: piece.svg });
  }

  return {
    ...head,
    defs: pieces.map((piece) => piece.defs).join(''),
    layers: layers.filter((layer) => layer.svg),
  };
}

/** The whole card, or just one of its layers. */
export function documentSvg(doc: CardDocument, only?: string): string {
  const body = doc.layers
    .filter((layer) => only === undefined || layer.id === only)
    .map((layer) => `<g data-layer="${layer.id}">${layer.svg}</g>`)
    .join('');
  return svgDocument({
    width: doc.width,
    height: doc.height,
    defs: doc.defs,
    body,
    fonts: doc.fonts,
    fontFaceCss: doc.fontFaceCss,
    title: doc.title,
  });
}
