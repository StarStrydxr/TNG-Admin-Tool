import { describe, expect, it } from 'vitest';

import {
  isShareable,
  needsCredit,
  normaliseTags,
  parseLibraryImage,
  searchLibrary,
  tagCounts,
  titleFromFileName,
  type LibraryImage,
} from './library';

const image = (patch: Partial<LibraryImage>): LibraryImage => ({
  id: 'i',
  image: 'i.webp',
  title: 'Untitled',
  tags: [],
  credit: '',
  licence: '',
  source: '',
  hash: '',
  createdAt: '',
  updatedAt: '',
  ...patch,
});

describe('the image library', () => {
  it('tidies tags into one lower-case form, without repeats', () => {
    expect(normaliseTags(' Night, street ,NIGHT,, Rural   Japan')).toEqual(['night', 'street', 'rural japan']);
  });

  it('makes a readable title from a file name', () => {
    expect(titleFromFileName('shibuya_crossing-at-night.jpg')).toBe('Shibuya crossing at night');
    expect(titleFromFileName('.png')).toBe('Untitled');
  });

  it('finds by words and narrows by tags', () => {
    const all = [
      image({ id: 'a', title: 'Shibuya crossing', tags: ['street', 'night', 'tokyo'] }),
      image({ id: 'b', title: 'Mountain shrine', tags: ['shrine', 'day'], credit: 'Photo: Aiko' }),
      image({ id: 'c', title: 'Back alley', tags: ['alley', 'night', 'tokyo'] }),
    ];
    expect(searchLibrary(all, { text: '', tags: ['night'] }).map((i) => i.id)).toEqual(['a', 'c']);
    expect(searchLibrary(all, { text: 'aiko', tags: [] }).map((i) => i.id)).toEqual(['b']);
    expect(searchLibrary(all, { text: 'alley tokyo', tags: ['night'] }).map((i) => i.id)).toEqual(['c']);
    expect(tagCounts(all)[0]).toEqual({ tag: 'night', count: 2 });
  });

  // A pack is redistribution: only a licence that allows it counts as cleared.
  it('only treats a stated, shareable licence as cleared to share', () => {
    expect(isShareable(image({ licence: 'CC0' }))).toBe(true);
    expect(isShareable(image({ licence: 'Public domain' }))).toBe(true);
    expect(isShareable(image({ licence: 'CC BY-SA 4.0' }))).toBe(true);
    expect(isShareable(image({ licence: '' }))).toBe(false);
    expect(isShareable(image({ licence: 'Unsplash licence' }))).toBe(false);
    expect(needsCredit(image({ licence: 'CC BY 4.0', credit: '' }))).toBe(true);
    expect(needsCredit(image({ licence: 'CC BY 4.0', credit: 'Photo: Aiko' }))).toBe(false);
  });

  it('reads a stored entry defensively', () => {
    expect(parseLibraryImage(null)).toBeNull();
    expect(parseLibraryImage({ id: 'x' })).toBeNull();
    const parsed = parseLibraryImage({ id: 'x', image: 'x.webp', tags: ['Night', 3], hash: 'not-a-hash' });
    expect(parsed?.tags).toEqual(['night']);
    expect(parsed?.hash).toBe('');
    expect(parsed?.title).toBe('Untitled');
  });
});
