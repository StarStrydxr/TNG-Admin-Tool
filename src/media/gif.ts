/**
 * An animated GIF encoder, written here rather than added as a dependency (CLAUDE.md §10).
 *
 * Why a GIF at all, when the app can also record video: **Discord plays a GIF by itself.** A
 * posted video sits behind a play button; a GIF moves the moment the post is on screen, which is
 * the whole point of an animated mission posting. So both are offered, and this is the one that
 * needed writing.
 *
 * What it does, and why each part is the way it is:
 *
 * - **One palette for the whole animation**, built from the frames it is given. The theme's own
 *   token colours go in first and exactly (`fixed`), so the flat panels, rules and text of a card
 *   come out pixel-perfect; median cut spends the rest on the picture and the soft edges.
 * - **Ordered (Bayer) dithering, never error diffusion**, and only on pixels that are not an exact
 *   palette colour. Error diffusion makes every frame's noise different, which turns a still card
 *   into a fizzing one and defeats the next point; a fixed pattern keeps still pixels still.
 * - **Each frame stores only what changed** since the last — the changed rectangle, with unchanged
 *   pixels inside it transparent — and a frame identical to the last is not written at all; its
 *   time is added to the one before. A card spends most of its life holding still, so this is
 *   where the file size goes from tens of megabytes to a few.
 * - **Played once unless asked to loop.** Without the looping extension a GIF stops on its last
 *   frame, which for a card is the finished card.
 *
 * Pure: arrays in, bytes out. No DOM, no canvas — `services/card-animate.ts` supplies the pixels.
 */

/** Index reserved for "transparent: keep what the last frame left". Never a real colour. */
const TRANSPARENT = 255;
const MAX_COLOURS = 255;

/** A colour as one number, 0xRRGGBB. */
export type Rgb = number;

export function rgb(r: number, g: number, b: number): Rgb {
  return (r << 16) | (g << 8) | b;
}

/** `#rrggbb` or `#rgb` to a colour. Anything else (a CSS name, `rgb()`) is not accepted. */
export function parseHex(value: string): Rgb | null {
  const hex = value.trim().replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(hex)) return Number.parseInt(hex, 16);
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return Number.parseInt(
      hex
        .split('')
        .map((c) => c + c)
        .join(''),
      16,
    );
  }
  return null;
}

/**
 * The palette: the fixed colours first, exactly, then median cut over a sample of every frame.
 *
 * Sampling rather than reading every pixel of every frame keeps this quick; the stride is chosen
 * so roughly `budget` pixels are looked at in all.
 */
export function buildPalette(
  frames: readonly Uint8ClampedArray[],
  fixed: readonly Rgb[],
  budget = 60_000,
): readonly Rgb[] {
  const exact = [...new Set(fixed)].slice(0, MAX_COLOURS);
  const known = new Set(exact);

  const total = frames.reduce((sum, frame) => sum + frame.length / 4, 0);
  const stride = Math.max(1, Math.floor(total / budget));
  const samples: number[] = [];
  for (const frame of frames) {
    for (let p = 0; p < frame.length / 4; p += stride) {
      const colour = rgb(frame[p * 4]!, frame[p * 4 + 1]!, frame[p * 4 + 2]!);
      if (!known.has(colour)) samples.push(colour);
    }
  }

  return [...exact, ...medianCut(samples, MAX_COLOURS - exact.length)];
}

function channel(colour: Rgb, c: number): number {
  return (colour >> (16 - c * 8)) & 0xff;
}

/** Split the box with the widest channel at its median until there are `count` boxes. */
function medianCut(samples: readonly number[], count: number): readonly Rgb[] {
  if (count <= 0 || samples.length === 0) return [];

  interface Bucket {
    readonly colours: number[];
    readonly widest: number;
    readonly range: number;
  }
  const measure = (colours: number[]): Bucket => {
    let widest = 0;
    let range = -1;
    for (let c = 0; c < 3; c += 1) {
      let lo = 255;
      let hi = 0;
      for (const colour of colours) {
        const v = channel(colour, c);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      if (hi - lo > range) {
        range = hi - lo;
        widest = c;
      }
    }
    return { colours, widest, range };
  };

  const buckets: Bucket[] = [measure([...samples])];
  while (buckets.length < count) {
    let pick = -1;
    let best = 0;
    buckets.forEach((bucket, index) => {
      // Weighted by population, so a large flat area does not starve a small detailed one of
      // nothing — and a one-colour bucket (range 0) is never split.
      const score = bucket.range * Math.sqrt(bucket.colours.length);
      if (bucket.colours.length > 1 && bucket.range > 0 && score > best) {
        best = score;
        pick = index;
      }
    });
    if (pick < 0) break;
    const bucket = buckets[pick]!;
    const sorted = [...bucket.colours].sort((a, b) => channel(a, bucket.widest) - channel(b, bucket.widest));
    const half = sorted.length >> 1;
    buckets.splice(pick, 1, measure(sorted.slice(0, half)), measure(sorted.slice(half)));
  }

  return buckets.map(({ colours }) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const colour of colours) {
      r += channel(colour, 0);
      g += channel(colour, 1);
      b += channel(colour, 2);
    }
    const n = colours.length;
    return rgb(Math.round(r / n), Math.round(g / n), Math.round(b / n));
  });
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const DITHER = 14;

/** Pixels to palette indices, with a cache over a 15-bit colour cube. */
class Quantiser {
  private readonly exact = new Map<Rgb, number>();
  private readonly cube = new Int16Array(32768).fill(-1);
  private readonly r: Uint8Array;
  private readonly g: Uint8Array;
  private readonly b: Uint8Array;

  constructor(palette: readonly Rgb[]) {
    this.r = Uint8Array.from(palette, (c) => channel(c, 0));
    this.g = Uint8Array.from(palette, (c) => channel(c, 1));
    this.b = Uint8Array.from(palette, (c) => channel(c, 2));
    palette.forEach((colour, index) => {
      if (!this.exact.has(colour)) this.exact.set(colour, index);
    });
  }

  private nearest(r: number, g: number, b: number): number {
    let best = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.r.length; i += 1) {
      const dr = r - this.r[i]!;
      const dg = g - this.g[i]!;
      const db = b - this.b[i]!;
      // Green counts most to the eye, blue least.
      const distance = dr * dr * 3 + dg * dg * 4 + db * db * 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  }

  map(pixels: Uint8ClampedArray, width: number, out: Uint8Array): void {
    for (let p = 0; p < out.length; p += 1) {
      const r = pixels[p * 4]!;
      const g = pixels[p * 4 + 1]!;
      const b = pixels[p * 4 + 2]!;
      const hit = this.exact.get(rgb(r, g, b));
      if (hit !== undefined) {
        out[p] = hit;
        continue;
      }
      const x = p % width;
      const y = (p / width) | 0;
      const offset = (BAYER[(y & 3) * 4 + (x & 3)]! / 16 - 0.5) * DITHER;
      const qr = clamp8(r + offset) >> 3;
      const qg = clamp8(g + offset) >> 3;
      const qb = clamp8(b + offset) >> 3;
      const key = (qr << 10) | (qg << 5) | qb;
      let index = this.cube[key]!;
      if (index < 0) {
        index = this.nearest((qr << 3) | 4, (qg << 3) | 4, (qb << 3) | 4);
        this.cube[key] = index;
      }
      out[p] = index;
    }
  }
}

function clamp8(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

/** Growable byte buffer. */
class Bytes {
  private data = new Uint8Array(1 << 16);
  length = 0;

  byte(value: number): void {
    if (this.length === this.data.length) {
      const grown = new Uint8Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }
    this.data[this.length++] = value & 0xff;
  }

  word(value: number): void {
    this.byte(value);
    this.byte(value >> 8);
  }

  bytes(values: ArrayLike<number>): void {
    for (let i = 0; i < values.length; i += 1) this.byte(values[i]!);
  }

  result(): Uint8Array {
    return this.data.slice(0, this.length);
  }
}

/**
 * GIF's LZW, 12-bit codes, written straight into data sub-blocks.
 *
 * The classic open-addressed hash (5003 slots, double hashing) rather than a `Map`: this runs
 * over every pixel of every changed rectangle, and the typed arrays are several times faster.
 */
export function lzw(indices: Uint8Array, minCodeSize: number, out: Bytes): void {
  const HSIZE = 5003;
  const htab = new Int32Array(HSIZE).fill(-1);
  const codetab = new Int32Array(HSIZE);
  const clearCode = 1 << minCodeSize;
  const eofCode = clearCode + 1;
  const initBits = minCodeSize + 1;

  let bits = initBits;
  let maxcode = (1 << bits) - 1;
  let freeEnt = clearCode + 2;
  let clearFlag = false;
  let accum = 0;
  let accumBits = 0;
  const packet: number[] = [];

  const flushPacket = () => {
    if (packet.length === 0) return;
    out.byte(packet.length);
    out.bytes(packet);
    packet.length = 0;
  };
  const char = (value: number) => {
    packet.push(value);
    if (packet.length === 255) flushPacket();
  };
  const output = (code: number) => {
    accum = accumBits > 0 ? (accum & ((1 << accumBits) - 1)) | (code << accumBits) : code;
    accumBits += bits;
    while (accumBits >= 8) {
      char(accum & 0xff);
      accum >>= 8;
      accumBits -= 8;
    }
    if (freeEnt > maxcode || clearFlag) {
      if (clearFlag) {
        bits = initBits;
        maxcode = (1 << bits) - 1;
        clearFlag = false;
      } else {
        bits += 1;
        maxcode = bits === 12 ? 4096 : (1 << bits) - 1;
      }
    }
    if (code === eofCode) {
      while (accumBits > 0) {
        char(accum & 0xff);
        accum >>= 8;
        accumBits -= 8;
      }
      flushPacket();
    }
  };

  let hshift = 0;
  for (let f = HSIZE; f < 65536; f *= 2) hshift += 1;
  hshift = 8 - hshift;

  output(clearCode);
  let ent = indices[0] ?? 0;

  outer: for (let p = 1; p < indices.length; p += 1) {
    const c = indices[p]!;
    const fcode = (c << 12) + ent;
    let i = (c << hshift) ^ ent;

    if (htab[i] === fcode) {
      ent = codetab[i]!;
      continue;
    }
    if (htab[i]! >= 0) {
      const disp = i === 0 ? 1 : HSIZE - i;
      do {
        i -= disp;
        if (i < 0) i += HSIZE;
        if (htab[i] === fcode) {
          ent = codetab[i]!;
          continue outer;
        }
      } while (htab[i]! >= 0);
    }

    output(ent);
    ent = c;
    if (freeEnt < 4096) {
      codetab[i] = freeEnt++;
      htab[i] = fcode;
    } else {
      htab.fill(-1);
      freeEnt = clearCode + 2;
      clearFlag = true;
      output(clearCode);
    }
  }

  output(ent);
  output(eofCode);
  out.byte(0); // block terminator
}

interface Pending {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly indices: Uint8Array;
  readonly transparent: boolean;
  delay: number;
}

export interface GifOptions {
  readonly width: number;
  readonly height: number;
  readonly palette: readonly Rgb[];
  /** Loop for ever. Off, it plays once and stops on the last frame. */
  readonly loop: boolean;
}

/**
 * Frames in, one at a time; bytes out at the end.
 *
 * Streaming, so a long animation never has every frame in memory at once: each one is turned
 * into indices, compared with the last, and only the difference kept.
 */
export class GifEncoder {
  private readonly out = new Bytes();
  private readonly quantiser: Quantiser;
  private previous: Uint8Array | null = null;
  private pending: Pending | null = null;
  private readonly width: number;
  private readonly height: number;

  constructor(options: GifOptions) {
    this.width = options.width;
    this.height = options.height;
    const palette = options.palette.slice(0, MAX_COLOURS);
    this.quantiser = new Quantiser(palette);

    const out = this.out;
    out.bytes([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]); // GIF89a
    out.word(this.width);
    out.word(this.height);
    out.byte(0xf7); // global colour table, 8 bits, 256 entries
    out.byte(0); // background index
    out.byte(0); // square pixels
    for (let i = 0; i < 256; i += 1) {
      const colour = palette[i] ?? 0;
      out.bytes([channel(colour, 0), channel(colour, 1), channel(colour, 2)]);
    }
    if (options.loop) {
      out.bytes([0x21, 0xff, 0x0b]);
      out.bytes(Array.from('NETSCAPE2.0', (c) => c.charCodeAt(0)));
      out.bytes([0x03, 0x01, 0x00, 0x00, 0x00]); // loop count 0 = for ever
    }
  }

  /** Add an RGBA frame shown for `delay` hundredths of a second. */
  addFrame(pixels: Uint8ClampedArray, delay: number): void {
    const indices = new Uint8Array(this.width * this.height);
    this.quantiser.map(pixels, this.width, indices);

    const previous = this.previous;
    this.previous = indices;

    if (!previous) {
      this.queue({ x: 0, y: 0, width: this.width, height: this.height, indices, transparent: false, delay });
      return;
    }

    let left = this.width;
    let right = -1;
    let top = this.height;
    let bottom = -1;
    for (let y = 0; y < this.height; y += 1) {
      const row = y * this.width;
      for (let x = 0; x < this.width; x += 1) {
        if (indices[row + x] !== previous[row + x]) {
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
        }
      }
    }

    // Nothing moved: hold the last frame a little longer instead of writing an identical one.
    if (right < 0) {
      if (this.pending) this.pending.delay += delay;
      return;
    }

    const width = right - left + 1;
    const height = bottom - top + 1;
    const rect = new Uint8Array(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const source = (top + y) * this.width + left + x;
        rect[y * width + x] =
          indices[source] === previous[source] ? TRANSPARENT : indices[source]!;
      }
    }
    this.queue({ x: left, y: top, width, height, indices: rect, transparent: true, delay });
  }

  private queue(frame: Pending): void {
    if (this.pending) this.write(this.pending);
    this.pending = frame;
  }

  private write(frame: Pending): void {
    const out = this.out;
    // Graphic control: leave this frame in place (disposal 1), its delay, its transparency.
    out.bytes([0x21, 0xf9, 0x04, (1 << 2) | (frame.transparent ? 1 : 0)]);
    out.word(Math.max(2, Math.round(frame.delay)));
    out.byte(frame.transparent ? TRANSPARENT : 0);
    out.byte(0);
    // Image descriptor, no local colour table.
    out.byte(0x2c);
    out.word(frame.x);
    out.word(frame.y);
    out.word(frame.width);
    out.word(frame.height);
    out.byte(0);
    out.byte(8); // minimum code size
    lzw(frame.indices, 8, out);
  }

  finish(): Uint8Array {
    if (this.pending) this.write(this.pending);
    this.pending = null;
    this.out.byte(0x3b);
    return this.out.result();
  }
}

export { Bytes };
