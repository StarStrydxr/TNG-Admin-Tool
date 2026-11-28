/**
 * The factions' marks, as the films draw them: the UN-PACT crest, and Deltaforce's sigils traced
 * stroke by stroke.
 *
 * The crest ships as a shape only — an alpha mask cut from the emblem TNG Staff sent — and is
 * coloured when drawn with the faction's accent token, so a colour change in the panel reaches
 * it like everything else (§9: no colour lives in an asset or a painter).
 */

import crestUrl from '../../assets/factions/un-pact-crest.png';
import { noise } from '../../domain/briefing-timeline';
import { SIGIL_CENTRE, SIGIL_SIZE, ringArcs, sigilFor, strokeLength, tracing, type Arc, type DeltaRank } from '../../domain/sigils';
import { loadPicture, makeCanvas } from './kit';

/** The UN-PACT crest, `size` pixels square, in `colour`. Null if the asset will not load. */
export async function unPactCrest(colour: string, size: number): Promise<HTMLCanvasElement | null> {
  const image = await loadPicture(crestUrl);
  if (!image) return null;
  const { canvas, context } = makeCanvas(size, size);
  context.drawImage(image, 0, 0, size, size);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = colour;
  context.fillRect(0, 0, size, size);
  return canvas;
}

const ARCS = new Map<string, readonly Arc[]>();
function arcsFor(rank: DeltaRank, r: number): readonly Arc[] {
  const key = `${rank}:${r}`;
  if (!ARCS.has(key)) ARCS.set(key, ringArcs(sigilFor(rank), r));
  return ARCS.get(key)!;
}

export interface SigilPose {
  readonly cx: number;
  readonly cy: number;
  /** The width the 512-unit sigil is drawn at. */
  readonly size: number;
  readonly colour: string;
  /** How far the tracing has got, 0–1. */
  readonly progress: number;
  /** Light bleeding off the strokes, 0–1. */
  readonly glow: number;
  /** Opacity of everything inside the outer triangle — lowered over a picture. */
  readonly innerAlpha: number;
}

/** Draw a rank's sigil, traced as far as `progress`, each stroke in turn at one speed. */
export function drawSigil(c: CanvasRenderingContext2D, rank: DeltaRank, pose: SigilPose): void {
  const sigil = sigilFor(rank);
  const parts = tracing(sigil, pose.progress);
  const scale = pose.size / SIGIL_SIZE;
  c.save();
  c.translate(pose.cx - SIGIL_CENTRE.x * scale, pose.cy - SIGIL_CENTRE.y * scale);
  c.scale(scale, scale);
  c.strokeStyle = pose.colour;
  c.lineJoin = 'miter';
  c.miterLimit = 10;
  if (pose.glow > 0) {
    c.shadowColor = pose.colour;
    // Shadows ignore the transform, so the blur is scaled by hand to stay the same at any size.
    c.shadowBlur = pose.glow * 14 * c.getTransform().a;
  }
  const base = c.globalAlpha;
  sigil.strokes.forEach((stroke, index) => {
    const part = parts[index]!;
    if (part <= 0) return;
    c.lineWidth = stroke.width;
    if (stroke.kind === 'circle') {
      c.globalAlpha = base;
      const arcs = arcsFor(rank, stroke.r);
      let left = arcs.reduce((sum, arc) => sum + (arc.end - arc.start), 0) * part;
      c.beginPath();
      for (const arc of arcs) {
        if (left <= 0) break;
        const sweep = Math.min(arc.end - arc.start, left);
        c.moveTo(SIGIL_CENTRE.x + Math.cos(arc.start) * stroke.r, SIGIL_CENTRE.y + Math.sin(arc.start) * stroke.r);
        c.arc(SIGIL_CENTRE.x, SIGIL_CENTRE.y, stroke.r, arc.start, arc.start + sweep);
        left -= sweep;
      }
      c.stroke();
      return;
    }
    c.globalAlpha = base * (stroke.points === sigil.outer ? 1 : pose.innerAlpha);
    const [a, b, d] = stroke.points;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineTo(d[0], d[1]);
    c.closePath();
    if (part < 1) {
      const length = strokeLength(stroke);
      c.setLineDash([length * part, length + 1]);
    }
    c.stroke();
    c.setLineDash([]);
  });
  c.restore();
}

/** The outer triangle at a pose, for clipping a picture into the delta. */
export function sigilOuterPath(rank: DeltaRank, pose: Pick<SigilPose, 'cx' | 'cy' | 'size'>): Path2D {
  const scale = pose.size / SIGIL_SIZE;
  const map = ([x, y]: readonly [number, number]) =>
    [pose.cx + (x - SIGIL_CENTRE.x) * scale, pose.cy + (y - SIGIL_CENTRE.y) * scale] as const;
  const [a, b, c] = sigilFor(rank).outer.map(map);
  const path = new Path2D();
  path.moveTo(a![0], a![1]);
  path.lineTo(b![0], b![1]);
  path.lineTo(c![0], c![1]);
  path.closePath();
  return path;
}

const GLYPHS = 'Δ#%&*+=<>/\\0123456789ABCDEFXΣΞ';

/**
 * A line part-way through decrypting: the resolved characters, and a short run of noise ahead
 * of them that changes 24 times a second. `noisy` is how many of the trailing characters are
 * noise, so the painter can colour them apart. Spaces stay spaces, so the line keeps its shape.
 */
export function decrypt(text: string, progress: number, t: number, seed: number): { readonly text: string; readonly noisy: number } {
  if (progress >= 1) return { text, noisy: 0 };
  if (progress <= 0) return { text: '', noisy: 0 };
  const resolved = Math.floor(progress * text.length);
  const ahead = Math.min(text.length - resolved, 6);
  let out = text.slice(0, resolved);
  const tick = Math.floor(t * 24);
  for (let k = 0; k < ahead; k += 1) {
    const char = text[resolved + k]!;
    out += char === ' ' ? ' ' : GLYPHS[Math.floor(noise(seed, resolved + k, tick) * GLYPHS.length)]!;
  }
  return { text: out, noisy: ahead };
}
