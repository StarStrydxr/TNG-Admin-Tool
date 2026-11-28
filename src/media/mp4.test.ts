import { describe, expect, it } from 'vitest';

import { muxMp4, type Mp4Input, type Mp4Sample } from './mp4';

interface Box {
  readonly type: string;
  readonly start: number;
  readonly size: number;
  readonly body: Uint8Array;
}

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'dinf', 'stbl']);

const u32 = (bytes: Uint8Array, at: number) =>
  ((bytes[at]! << 24) | (bytes[at + 1]! << 16) | (bytes[at + 2]! << 8) | bytes[at + 3]!) >>> 0;

/** Every box in the file, depth first, by walking the size and type headers. */
function boxes(bytes: Uint8Array, from = 0, to = bytes.length, out: Box[] = []): Box[] {
  let at = from;
  while (at < to) {
    const size = u32(bytes, at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    expect(size).toBeGreaterThanOrEqual(8);
    expect(at + size).toBeLessThanOrEqual(to);
    out.push({ type, start: at, size, body: bytes.subarray(at + 8, at + size) });
    if (CONTAINERS.has(type)) boxes(bytes, at + 8, at + size, out);
    at += size;
  }
  return out;
}

const find = (all: Box[], type: string) => {
  const found = all.find((b) => b.type === type);
  if (!found) throw new Error(`no ${type}`);
  return found;
};

function input(samples: Mp4Sample[]): Mp4Input {
  return {
    width: 1280,
    height: 720,
    timescale: 30000,
    frameDuration: 1000,
    avcC: Uint8Array.from([1, 0x42, 0, 0x1f, 0xff, 0xe1, 0, 0]),
    samples,
  };
}

const frames = (count: number, keyEvery = 30): Mp4Sample[] =>
  Array.from({ length: count }, (_, index) => ({
    data: Uint8Array.from({ length: 10 + index }, (__, k) => (index * 7 + k) & 0xff),
    keyframe: index % keyEvery === 0,
    pts: index * 1000,
  }));

describe('the MP4 writer', () => {
  it('writes ftyp, then moov, then mdat — so a player can start before the file has arrived', () => {
    const file = muxMp4(input(frames(5)));
    const top = boxes(file).filter((b) => ['ftyp', 'moov', 'mdat'].includes(b.type));
    expect(top.map((b) => b.type)).toEqual(['ftyp', 'moov', 'mdat']);
    expect(top[2]!.start + top[2]!.size).toBe(file.length);
  });

  it('points the chunk offset at the first frame, and sizes every frame', () => {
    const samples = frames(12);
    const file = muxMp4(input(samples));
    const all = boxes(file);
    const offset = u32(find(all, 'stco').body, 8);
    expect([...file.subarray(offset, offset + samples[0]!.data.length)]).toEqual([...samples[0]!.data]);
    const stsz = find(all, 'stsz').body;
    expect(u32(stsz, 8)).toBe(12);
    samples.forEach((sample, index) => expect(u32(stsz, 12 + index * 4)).toBe(sample.data.length));
    // The last frame ends exactly where the file does.
    const total = samples.reduce((sum, sample) => sum + sample.data.length, 0);
    expect(offset + total).toBe(file.length);
  });

  it('gives every frame the same duration, and the movie the sum of them', () => {
    const file = muxMp4(input(frames(90)));
    const all = boxes(file);
    const stts = find(all, 'stts').body;
    expect([u32(stts, 4), u32(stts, 8), u32(stts, 12)]).toEqual([1, 90, 1000]);
    const mvhd = find(all, 'mvhd').body;
    expect(u32(mvhd, 12)).toBe(1000); // movie timescale, ms
    expect(u32(mvhd, 16)).toBe(3000); // 90 frames at 30 fps
    const mdhd = find(all, 'mdhd').body;
    expect([u32(mdhd, 12), u32(mdhd, 16)]).toEqual([30000, 90000]);
  });

  it('lists the keyframes, one-based', () => {
    const file = muxMp4(input(frames(70, 30)));
    const stss = find(boxes(file), 'stss').body;
    expect(u32(stss, 4)).toBe(3);
    expect([u32(stss, 8), u32(stss, 12), u32(stss, 16)]).toEqual([1, 31, 61]);
  });

  it('carries the decoder record and the frame size', () => {
    const file = muxMp4(input(frames(2)));
    const all = boxes(file);
    // avcC sits inside stsd → avc1, past fixed-size headers the walker does not descend; find it by type.
    const at = file.findIndex((_, i) => String.fromCharCode(...file.subarray(i, i + 4)) === 'avcC');
    expect(u32(file, at - 4)).toBe(16);
    expect([...file.subarray(at + 4, at + 12)]).toEqual([1, 0x42, 0, 0x1f, 0xff, 0xe1, 0, 0]);
    const tkhd = find(all, 'tkhd').body;
    expect([u32(tkhd, 76) / 0x10000, u32(tkhd, 80) / 0x10000]).toEqual([1280, 720]);
  });

  it('writes composition offsets only when the encoder reordered frames', () => {
    expect(boxes(muxMp4(input(frames(6)))).some((b) => b.type === 'ctts')).toBe(false);
    const reordered = frames(4).map((sample, index) => ({ ...sample, pts: [0, 2000, 1000, 3000][index]! }));
    expect(boxes(muxMp4(input(reordered))).some((b) => b.type === 'ctts')).toBe(true);
  });

  it('refuses an empty video', () => {
    expect(() => muxMp4(input([]))).toThrow();
  });
});
