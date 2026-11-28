/**
 * The GIF encoder, checked by decoding what it writes.
 *
 * A GIF that "looks fine" in one viewer can still be malformed in another, so these tests carry
 * their own small decoder — LZW and the block structure — and compare what comes back with what
 * went in, pixel for pixel. Frames are built from palette colours only, so quantisation is exact
 * and any difference is the encoder's fault.
 */

import { describe, expect, it } from 'vitest';

import { GifEncoder, buildPalette, parseHex, rgb, type Rgb } from './gif';

interface Decoded {
  readonly width: number;
  readonly height: number;
  readonly loops: boolean;
  readonly frames: readonly { readonly rgba: Uint8ClampedArray; readonly delay: number }[];
}

function lzwDecode(data: Uint8Array, minCodeSize: number, count: number): Uint8Array {
  const out = new Uint8Array(count);
  const clear = 1 << minCodeSize;
  const eoi = clear + 1;
  let size = minCodeSize + 1;
  let prefix: number[] = [];
  let suffix: number[] = [];
  const reset = () => {
    prefix = [];
    suffix = [];
    for (let i = 0; i < clear; i += 1) {
      prefix[i] = -1;
      suffix[i] = i;
    }
    prefix[clear] = prefix[eoi] = -1;
    suffix[clear] = suffix[eoi] = 0;
    size = minCodeSize + 1;
  };
  const expand = (code: number): number[] => {
    const stack: number[] = [];
    for (let c = code; c >= 0; c = prefix[c]!) stack.push(suffix[c]!);
    return stack.reverse();
  };
  reset();
  let bitPos = 0;
  let written = 0;
  let old = -1;
  for (;;) {
    // Running off the end means the stream never reached its end code: corrupt, not slow.
    if (bitPos > data.length * 8 + 12) throw new Error('LZW stream ran past its data');
    let code = 0;
    for (let i = 0; i < size; i += 1) {
      const byte = data[(bitPos + i) >> 3] ?? 0;
      code |= ((byte >> ((bitPos + i) & 7)) & 1) << i;
    }
    bitPos += size;
    if (code === clear) {
      reset();
      old = -1;
      continue;
    }
    if (code === eoi) break;
    let entry: number[];
    if (code < prefix.length) {
      entry = expand(code);
      if (old >= 0) {
        prefix.push(old);
        suffix.push(entry[0]!);
      }
    } else {
      const prev = expand(old);
      entry = [...prev, prev[0]!];
      prefix.push(old);
      suffix.push(prev[0]!);
    }
    for (const value of entry) out[written++] = value;
    old = code;
    if (prefix.length === 1 << size && size < 12) size += 1;
  }
  expect(written).toBe(count);
  return out;
}

function decode(bytes: Uint8Array): Decoded {
  let p = 0;
  expect(String.fromCharCode(...bytes.slice(0, 6))).toBe('GIF89a');
  p = 6;
  const word = () => bytes[p++]! | (bytes[p++]! << 8);
  const width = word();
  const height = word();
  const flags = bytes[p++]!;
  p += 2;
  const palette: number[][] = [];
  const size = 2 << (flags & 7);
  for (let i = 0; i < size; i += 1) palette.push([bytes[p++]!, bytes[p++]!, bytes[p++]!]);

  const canvas = new Uint8ClampedArray(width * height * 4);
  const frames: { rgba: Uint8ClampedArray; delay: number }[] = [];
  let loops = false;
  let delay = 0;
  let transparent = -1;
  const subBlocks = (): Uint8Array => {
    const parts: number[] = [];
    for (let n = bytes[p++]!; n > 0; n = bytes[p++]!) {
      for (let i = 0; i < n; i += 1) parts.push(bytes[p++]!);
    }
    return Uint8Array.from(parts);
  };

  for (;;) {
    const kind = bytes[p++];
    if (kind === 0x3b) break;
    if (kind === 0x21) {
      const label = bytes[p++];
      if (label === 0xf9) {
        p += 1;
        const packed = bytes[p++]!;
        delay = word();
        const index = bytes[p++]!;
        transparent = packed & 1 ? index : -1;
        p += 1;
      } else {
        const block = subBlocks();
        if (String.fromCharCode(...block.slice(0, 11)).startsWith('NETSCAPE')) loops = true;
      }
      continue;
    }
    expect(kind).toBe(0x2c);
    const x = word();
    const y = word();
    const w = word();
    const h = word();
    p += 1;
    const min = bytes[p++]!;
    const indices = lzwDecode(subBlocks(), min, w * h);
    for (let row = 0; row < h; row += 1) {
      for (let col = 0; col < w; col += 1) {
        const index = indices[row * w + col]!;
        if (index === transparent) continue;
        const at = ((y + row) * width + x + col) * 4;
        const [r, g, b] = palette[index]!;
        canvas.set([r!, g!, b!, 255], at);
      }
    }
    frames.push({ rgba: canvas.slice(), delay });
  }
  return { width, height, loops, frames };
}

function frameOf(width: number, height: number, paint: (x: number, y: number) => Rgb): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const c = paint(x, y);
      out.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], (y * width + x) * 4);
    }
  }
  return out;
}

/** Where two pixel arrays first differ, or -1. A deep equal on 240,000 bytes is unusably slow. */
function firstDifference(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  if (a.length !== b.length) return 0;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return i;
  return -1;
}

const INK = rgb(11, 11, 15);
const PAPER = rgb(233, 228, 214);
const ACCENT = rgb(124, 92, 255);
const BLOOD = rgb(214, 59, 47);

describe('the GIF encoder', () => {
  it('reads back exactly what went in', () => {
    const width = 61;
    const height = 37;
    const frames = [
      frameOf(width, height, () => INK),
      frameOf(width, height, (x, y) => (x > 10 && x < 40 && y > 5 && y < 20 ? PAPER : INK)),
      frameOf(width, height, (x, y) => (x > 10 && x < 40 && y > 5 && y < 20 ? ACCENT : (x + y) % 7 ? INK : BLOOD)),
    ];
    const encoder = new GifEncoder({ width, height, palette: [INK, PAPER, ACCENT, BLOOD], loop: false });
    frames.forEach((frame) => encoder.addFrame(frame, 5));
    const out = decode(encoder.finish());

    expect(out.width).toBe(width);
    expect(out.loops).toBe(false);
    expect(out.frames).toHaveLength(3);
    out.frames.forEach((frame, index) => expect(firstDifference(frame.rgba, frames[index]!), `frame ${index}`).toBe(-1));
  });

  // A card holds still for seconds; writing the same frame forty times would be most of the file.
  it('folds an unchanged frame into the one before', () => {
    const frame = frameOf(8, 8, (x) => (x < 4 ? INK : PAPER));
    const encoder = new GifEncoder({ width: 8, height: 8, palette: [INK, PAPER], loop: false });
    for (let i = 0; i < 10; i += 1) encoder.addFrame(frame, 5);
    const out = decode(encoder.finish());
    expect(out.frames).toHaveLength(1);
    expect(out.frames[0]!.delay).toBe(50);
  });

  it('loops only when asked', () => {
    const encoder = new GifEncoder({ width: 2, height: 2, palette: [INK], loop: true });
    encoder.addFrame(frameOf(2, 2, () => INK), 5);
    expect(decode(encoder.finish()).loops).toBe(true);
  });

  // Past 4,096 codes the dictionary resets; a noisy frame large enough to force that has to
  // survive it, or every real card with a photograph in it would come out corrupt.
  it('survives the dictionary filling up', () => {
    const colours = [INK, PAPER, ACCENT, BLOOD];
    const width = 300;
    const height = 200;
    const noisy = frameOf(width, height, (x, y) => colours[(x * 7 + y * 13 + ((x * y) >> 3)) % 4]!);
    const encoder = new GifEncoder({ width, height, palette: colours, loop: false });
    encoder.addFrame(noisy, 5);
    expect(firstDifference(decode(encoder.finish()).frames[0]!.rgba, noisy)).toBe(-1);
  });

  it('builds a palette that keeps the fixed colours exactly', () => {
    const photo = frameOf(40, 40, (x, y) => rgb(x * 6, y * 6, 128));
    const palette = buildPalette([photo], [INK, PAPER]);
    expect(palette.slice(0, 2)).toEqual([INK, PAPER]);
    expect(palette.length).toBeLessThanOrEqual(255);
  });

  it('reads the theme hex values it is given', () => {
    expect(parseHex('#7c5cff')).toBe(ACCENT);
    expect(parseHex('#fff')).toBe(rgb(255, 255, 255));
    expect(parseHex('rebeccapurple')).toBeNull();
  });
});
