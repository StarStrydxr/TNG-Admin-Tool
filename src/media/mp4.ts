/**
 * A minimal MP4 writer for one H.264 video track — what WebCodecs' `VideoEncoder` produces, put
 * in a file Discord and every player understand.
 *
 * Why this exists: videos used to be recorded with `MediaRecorder` from a playing canvas, in real
 * time. Its timestamps come from the wall clock, so anything that held the page up while it
 * recorded — the encoder starting, a picture being uploaded to the GPU, the panel re-rendering —
 * came out as a stutter, worst at the start (TNG Staff, 28 Nov 2026: "the videos kinda lag at the
 * start"). Encoding frame by frame with explicit timestamps cannot stutter, and this module wraps
 * those frames. Hand-written rather than a dependency, like `gif.ts` (CLAUDE.md §10).
 *
 * Pure: bytes in, bytes out. `moov` is written **before** `mdat` ("fast start"), so a player can
 * begin before the whole file has arrived.
 */

export interface Mp4Sample {
  /** One encoded frame, as length-prefixed NAL units (`avc: { format: 'avc' }`). */
  readonly data: Uint8Array;
  readonly keyframe: boolean;
  /** Presentation time, in `timescale` units. */
  readonly pts: number;
}

export interface Mp4Input {
  readonly width: number;
  readonly height: number;
  /** Ticks per second. */
  readonly timescale: number;
  /** Ticks per frame. */
  readonly frameDuration: number;
  /** The AVCDecoderConfigurationRecord — `decoderConfig.description` from the encoder. */
  readonly avcC: Uint8Array;
  /** In decode order, as the encoder emits them. */
  readonly samples: readonly Mp4Sample[];
}

class Writer {
  private parts: Uint8Array[] = [];
  length = 0;

  bytes(data: Uint8Array | readonly number[]): this {
    const chunk = data instanceof Uint8Array ? data : Uint8Array.from(data);
    this.parts.push(chunk);
    this.length += chunk.length;
    return this;
  }

  u8(value: number): this {
    return this.bytes([value & 0xff]);
  }

  u16(value: number): this {
    return this.bytes([(value >>> 8) & 0xff, value & 0xff]);
  }

  u32(value: number): this {
    return this.bytes([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]);
  }

  i32(value: number): this {
    return this.u32(value >>> 0);
  }

  zeros(count: number): this {
    return this.bytes(new Uint8Array(count));
  }

  ascii(text: string): this {
    return this.bytes([...text].map((char) => char.charCodeAt(0)));
  }

  done(): Uint8Array {
    const out = new Uint8Array(this.length);
    let at = 0;
    for (const part of this.parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  }
}

/** A box: size, four-character type, then the body. */
function box(type: string, ...body: Uint8Array[]): Uint8Array {
  const w = new Writer();
  const size = 8 + body.reduce((sum, part) => sum + part.length, 0);
  w.u32(size).ascii(type);
  for (const part of body) w.bytes(part);
  return w.done();
}

/** A full box: a box whose body starts with a version byte and three bytes of flags. */
function fullBox(type: string, version: number, flags: number, body: Uint8Array): Uint8Array {
  return box(type, new Writer().u8(version).u8(flags >>> 16).u16(flags & 0xffff).done(), body);
}

const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000];

function writeMatrix(w: Writer): void {
  for (const value of MATRIX) w.u32(value);
}

function sampleTable(input: Mp4Input, chunkOffset: number): Uint8Array {
  const { samples, frameDuration } = input;
  const n = samples.length;

  const avc1 = new Writer()
    .zeros(6)
    .u16(1) // data reference index
    .zeros(16)
    .u16(input.width)
    .u16(input.height)
    .u32(0x00480000) // 72 dpi
    .u32(0x00480000)
    .u32(0)
    .u16(1) // frames per sample
    .zeros(32) // compressor name
    .u16(0x0018) // depth
    .u16(0xffff)
    .done();
  const stsd = fullBox(
    'stsd',
    0,
    0,
    new Writer().u32(1).bytes(box('avc1', avc1, box('avcC', input.avcC))).done(),
  );

  const stts = fullBox('stts', 0, 0, new Writer().u32(1).u32(n).u32(frameDuration).done());

  const keys = samples.flatMap((sample, index) => (sample.keyframe ? [index + 1] : []));
  const stssBody = new Writer().u32(keys.length);
  keys.forEach((key) => stssBody.u32(key));
  const stss = fullBox('stss', 0, 0, stssBody.done());

  // Composition offsets, only when an encoder reordered frames: presentation minus decode time.
  const offsets = samples.map((sample, index) => sample.pts - index * frameDuration);
  const ctts = offsets.some((offset) => offset !== 0)
    ? (() => {
        const w = new Writer().u32(n);
        offsets.forEach((offset) => w.u32(1).i32(offset));
        return fullBox('ctts', 1, 0, w.done());
      })()
    : new Uint8Array(0);

  const stsc = fullBox('stsc', 0, 0, new Writer().u32(1).u32(1).u32(n).u32(1).done());
  const stszBody = new Writer().u32(0).u32(n);
  samples.forEach((sample) => stszBody.u32(sample.data.length));
  const stsz = fullBox('stsz', 0, 0, stszBody.done());
  const stco = fullBox('stco', 0, 0, new Writer().u32(1).u32(chunkOffset).done());

  return box('stbl', stsd, stts, stss, ...(ctts.length ? [ctts] : []), stsc, stsz, stco);
}

function movie(input: Mp4Input, chunkOffset: number): Uint8Array {
  const { width, height, timescale, frameDuration, samples } = input;
  const duration = samples.length * frameDuration;
  // The movie's own clock is milliseconds; the track keeps the encoder's.
  const movieDuration = Math.round((duration / timescale) * 1000);

  const mvhd = new Writer().u32(0).u32(0).u32(1000).u32(movieDuration).u32(0x00010000).u16(0x0100).zeros(10);
  writeMatrix(mvhd);
  mvhd.zeros(24).u32(2);

  const tkhd = new Writer().u32(0).u32(0).u32(1).u32(0).u32(movieDuration).zeros(8).u16(0).u16(0).u16(0).u16(0);
  writeMatrix(tkhd);
  tkhd.u32(width * 0x10000).u32(height * 0x10000);

  const mdhd = new Writer().u32(0).u32(0).u32(timescale).u32(duration).u16(0x55c4).u16(0).done(); // 'und'
  const hdlr = new Writer().u32(0).ascii('vide').zeros(12).ascii('VideoHandler').u8(0).done();
  const vmhd = fullBox('vmhd', 0, 1, new Writer().zeros(8).done());
  const dref = fullBox('dref', 0, 0, new Writer().u32(1).bytes(fullBox('url ', 0, 1, new Uint8Array(0))).done());

  return box(
    'moov',
    fullBox('mvhd', 0, 0, mvhd.done()),
    box(
      'trak',
      fullBox('tkhd', 0, 3, tkhd.done()),
      box(
        'mdia',
        fullBox('mdhd', 0, 0, mdhd),
        fullBox('hdlr', 0, 0, hdlr),
        box('minf', vmhd, box('dinf', dref), sampleTable(input, chunkOffset)),
      ),
    ),
  );
}

export function muxMp4(input: Mp4Input): Uint8Array {
  if (input.samples.length === 0) throw new Error('A video needs at least one frame.');
  const ftyp = box(
    'ftyp',
    new Writer().ascii('isom').u32(0x200).ascii('isomiso2avc1mp41').done(),
  );
  // The chunk offset depends on the size of `moov`, which does not depend on the offset's value:
  // build it once to measure, then again with the real offset.
  const measured = movie(input, 0).length;
  const mediaStart = ftyp.length + measured + 8;
  const moov = movie(input, mediaStart);

  const mediaSize = input.samples.reduce((sum, sample) => sum + sample.data.length, 0);
  const mdatHeader = new Writer().u32(8 + mediaSize).ascii('mdat').done();
  const out = new Uint8Array(ftyp.length + moov.length + 8 + mediaSize);
  let at = 0;
  for (const part of [ftyp, moov, mdatHeader, ...input.samples.map((sample) => sample.data)]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
