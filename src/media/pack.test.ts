import { describe, expect, it } from 'vitest';

import { PackError, decodePack, encodePack, sniffPicture, type PackEntry } from './pack';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9, 9]);
const WEBP = Uint8Array.from([...'RIFF'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [...'WEBP'].map((c) => c.charCodeAt(0)), [7]));

const entry = (title: string, bytes: Uint8Array, ext: PackEntry['ext']): PackEntry => ({
  title,
  tags: ['night', 'street'],
  credit: 'Photo: someone',
  licence: 'CC0',
  source: 'https://example.org/photo',
  hash: 'a'.repeat(64),
  ext,
  bytes,
});

describe('image packs', () => {
  it('round-trips pictures and their captions byte for byte', () => {
    const pack = { name: 'Tokyo at night', createdAt: '2026-11-28', entries: [entry('One', PNG, 'png'), entry('Two', JPG, 'jpg'), entry('Three', WEBP, 'webp')] };
    const { pack: back, skipped } = decodePack(encodePack(pack));
    expect(skipped).toEqual([]);
    expect(back.name).toBe('Tokyo at night');
    expect(back.entries.map((e) => e.title)).toEqual(['One', 'Two', 'Three']);
    back.entries.forEach((e, i) => {
      expect([...e.bytes]).toEqual([...pack.entries[i]!.bytes]);
      expect(e.ext).toBe(pack.entries[i]!.ext);
      expect(e.licence).toBe('CC0');
      expect(e.hash).toBe('a'.repeat(64));
    });
  });

  it('refuses a file that is not a pack, or is from a newer app', () => {
    expect(() => decodePack(PNG)).toThrow(PackError);
    const bytes = encodePack({ name: 'x', createdAt: '', entries: [] });
    bytes[11] = 2;
    expect(() => decodePack(bytes)).toThrow(/newer version/);
  });

  it('refuses a truncated contents list rather than reading past the end', () => {
    const bytes = encodePack({ name: 'x', createdAt: '', entries: [entry('One', PNG, 'png')] });
    expect(() => decodePack(bytes.slice(0, 20))).toThrow(/damaged/);
  });

  // One bad picture should not cost the rest of the pack.
  it('skips a damaged or disguised picture and keeps the others', () => {
    const fake = Uint8Array.from([1, 2, 3, 4, 5]);
    const bytes = encodePack({ name: 'x', createdAt: '', entries: [entry('Real', PNG, 'png'), entry('Fake', fake, 'png')] });
    const { pack, skipped } = decodePack(bytes);
    expect(pack.entries.map((e) => e.title)).toEqual(['Real']);
    expect(skipped[0]).toMatch(/Fake/);
    const cut = decodePack(bytes.slice(0, bytes.length - 2));
    expect(cut.skipped.some((line) => /missing/.test(line))).toBe(true);
  });

  it('trusts the bytes, not the name', () => {
    expect(sniffPicture(PNG)).toBe('png');
    expect(sniffPicture(JPG)).toBe('jpg');
    expect(sniffPicture(WEBP)).toBe('webp');
    expect(sniffPicture(Uint8Array.from([0x47, 0x49, 0x46, 0x38]))).toBe('gif');
    expect(sniffPicture(Uint8Array.from([0x3c, 0x73, 0x76, 0x67]))).toBeNull();
    const lying = encodePack({ name: 'x', createdAt: '', entries: [entry('Claims png', JPG, 'png')] });
    expect(decodePack(lying).pack.entries[0]!.ext).toBe('jpg');
  });
});
