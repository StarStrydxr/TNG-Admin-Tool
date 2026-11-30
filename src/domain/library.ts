/**
 * The image library: pictures kept for reuse — a location for a mission, a mood for a scenario —
 * rather than belonging to one record.
 *
 * Asked for by TNG Staff on 28 Nov 2026: "a collective of images for people to use for missions
 * and scenarios", shared between copies of the app as **packs** (`media/pack.ts`), filled by
 * staff and from free-to-use photos.
 *
 * Judgment calls:
 *
 *  - **An entry is not an entity.** It never appears in the record Library, in search across
 *    records, or in markdown export; it is a picture with a caption. So it has its own small
 *    type and its own vault collection (`library`), and the image itself is an ordinary file in
 *    the images folder.
 *  - **Choosing a library picture for a record copies it.** A record owns its picture and deletes
 *    it when replaced (`ImagePicker`), so sharing one file would let a mission delete the
 *    library's copy. A copy costs a few hundred KB and can never break either side.
 *  - **Credit and licence travel with the picture**, into packs too. A pack is redistribution:
 *    a photo that is only free to use, not to share, must not ride along unremarked. A picture
 *    whose licence nobody filled in is flagged, never silently exported as if it were cleared.
 *  - **The hash is of the bytes first added**, and goes into packs, so importing the same pack
 *    twice — or two packs holding the same photo — adds it once.
 *
 * Pure (CLAUDE.md §3).
 */

export interface LibraryImage {
  readonly id: string;
  /** The stored file in the images folder. */
  readonly image: string;
  readonly title: string;
  /** Lower case, trimmed, no duplicates. */
  readonly tags: readonly string[];
  /** Who made it, as it should be credited: "Photo: Jane Doe, Wikimedia Commons". */
  readonly credit: string;
  /** See `LICENCES`. Empty means nobody has said. */
  readonly licence: string;
  /** Where it came from — a page address, or a note. */
  readonly source: string;
  /** SHA-256 of the bytes as first added, hex. */
  readonly hash: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Offered in the licence box; anything else can be typed. */
export const LICENCES = [
  'Public domain',
  'CC0',
  'CC BY 4.0',
  'CC BY-SA 4.0',
  'Own work',
  'Made for TNG',
  'AI-generated',
] as const;

/**
 * Licences that let a picture be passed on to other staff in a pack as it is. Attribution
 * licences (CC BY, CC BY-SA) are fine **because the credit travels with the picture**.
 */
const SHAREABLE = /^(public domain|cc0|cc by(-sa)? [0-9.]+|own work|made for tng|ai-generated)$/i;

export function isShareable(image: Pick<LibraryImage, 'licence'>): boolean {
  return SHAREABLE.test(image.licence.trim());
}

/** Attribution licences need the credit filled in to be honoured. */
export function needsCredit(image: Pick<LibraryImage, 'licence' | 'credit'>): boolean {
  return /^cc by/i.test(image.licence.trim()) && !image.credit.trim();
}

/** Suggested tags, by what they describe. Free text still; these are what the box offers. */
export const TAG_SUGGESTIONS: Readonly<Record<string, readonly string[]>> = {
  Place: [
    'street', 'alley', 'rooftop', 'school', 'hospital', 'shrine', 'temple', 'station', 'subway',
    'apartment', 'office', 'warehouse', 'factory', 'construction site', 'abandoned', 'tunnel',
    'bridge', 'cemetery', 'park', 'mall', 'forest', 'mountain', 'coast', 'river', 'village',
    'interior', 'exterior',
  ],
  Time: ['day', 'night', 'dusk', 'dawn'],
  Weather: ['rain', 'snow', 'fog', 'clear'],
  Mood: ['eerie', 'calm', 'crowded', 'empty', 'ruined', 'sacred'],
  Region: ['tokyo', 'kyoto', 'osaka', 'rural japan', 'outside japan'],
};

export function normaliseTags(tags: readonly string[] | string): readonly string[] {
  const list = typeof tags === 'string' ? tags.split(',') : tags;
  const seen = new Set<string>();
  for (const raw of list) {
    const tag = raw.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);
    if (tag) seen.add(tag);
  }
  return [...seen];
}

/** "shibuya_crossing-at-night.jpg" → "Shibuya crossing at night". */
export function titleFromFileName(name: string): string {
  const stem = name.replace(/\.[a-z0-9]+$/i, '').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
  return stem ? stem[0]!.toUpperCase() + stem.slice(1) : 'Untitled';
}

const text = (value: unknown, limit: number) => (typeof value === 'string' ? value.trim().slice(0, limit) : '');

/** A stored entry, defensively: anything malformed is null, never a half-entry. */
export function parseLibraryImage(raw: unknown): LibraryImage | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = text(r['id'], 64);
  const image = text(r['image'], 80);
  if (!id || !image) return null;
  const now = new Date(0).toISOString();
  return {
    id,
    image,
    title: text(r['title'], 120) || 'Untitled',
    tags: normaliseTags(Array.isArray(r['tags']) ? r['tags'].filter((t): t is string => typeof t === 'string') : []),
    credit: text(r['credit'], 200),
    licence: text(r['licence'], 60),
    source: text(r['source'], 400),
    hash: /^[0-9a-f]{64}$/.test(text(r['hash'], 64)) ? text(r['hash'], 64) : '',
    createdAt: text(r['createdAt'], 40) || now,
    updatedAt: text(r['updatedAt'], 40) || now,
  };
}

export interface LibraryQuery {
  /** Words, all of which must appear in the title, tags, credit or source. */
  readonly text: string;
  /** Every one of these tags must be on the picture. */
  readonly tags: readonly string[];
}

export function searchLibrary(images: readonly LibraryImage[], query: LibraryQuery): readonly LibraryImage[] {
  const words = query.text.toLowerCase().split(/\s+/).filter(Boolean);
  const wanted = normaliseTags(query.tags);
  return images.filter((image) => {
    if (!wanted.every((tag) => image.tags.includes(tag))) return false;
    if (!words.length) return true;
    const haystack = [image.title, image.credit, image.source, ...image.tags].join(' ').toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** Tags in use, most used first — the filter chips. */
export function tagCounts(images: readonly LibraryImage[]): readonly { readonly tag: string; readonly count: number }[] {
  const counts = new Map<string, number>();
  for (const image of images) for (const tag of image.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
