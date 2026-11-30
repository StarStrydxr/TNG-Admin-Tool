/**
 * The image library on disk: captions in the vault's `library` collection, pictures in the
 * images folder, packs written to the exports folder's `packs`. See `domain/library.ts` for the
 * rules and `media/pack.ts` for the pack format.
 */

import { parseLibraryImage, titleFromFileName, normaliseTags, type LibraryImage } from '../domain/library';
import { decodePack, encodePack, sniffPicture, type PackEntry } from '../media/pack';
import { deleteImage, readImageBytes, storeImage, storeImageBytes } from './images';
import { call } from './transport';

interface RawListing {
  readonly records: readonly { readonly folder: string; readonly file: string; readonly content: unknown }[];
  readonly skipped: readonly { readonly file: string; readonly reason: string }[];
  readonly directory: string;
}

export async function listLibrary(): Promise<readonly LibraryImage[]> {
  const listing = await call<RawListing>('vault_list', { kind: 'library' });
  return listing.records
    .map((record) => parseLibraryImage(record.content))
    .filter((image): image is LibraryImage => image !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveLibraryImage(image: LibraryImage): Promise<void> {
  await call<void>('vault_save', { kind: 'library', id: image.id, folder: '', data: image });
}

/** Remove the caption and the picture. The copies records made are theirs and stay. */
export async function deleteLibraryImage(image: LibraryImage): Promise<void> {
  await call<void>('vault_delete', { kind: 'library', id: image.id, folder: '' });
  await deleteImage(image.image);
}

export async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const newId = () => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `lib-${Date.now()}-${Math.random().toString(36).slice(2)}`);

export interface Caption {
  readonly tags: readonly string[];
  readonly credit: string;
  readonly licence: string;
  readonly source: string;
}

export interface AddResult {
  readonly added: readonly LibraryImage[];
  /** Already in the library — same bytes. */
  readonly duplicates: readonly string[];
  readonly failed: readonly string[];
}

/**
 * Add picked or dropped files, all with the same caption details (they usually come as a batch
 * from one source). Each is downscaled and stored like any picture; one already in the library
 * — the same bytes — is skipped rather than added twice.
 */
export async function addFiles(
  files: readonly File[],
  caption: Caption,
  known: ReadonlySet<string>,
  onProgress?: (done: number) => void,
): Promise<AddResult> {
  const added: LibraryImage[] = [];
  const duplicates: string[] = [];
  const failed: string[] = [];
  const seen = new Set(known);
  for (const [index, file] of files.entries()) {
    try {
      const hash = await sha256(new Uint8Array(await file.arrayBuffer()));
      if (seen.has(hash)) {
        duplicates.push(file.name);
        continue;
      }
      const image = await storeImage(file);
      const now = new Date().toISOString();
      const entry: LibraryImage = {
        id: newId(),
        image,
        title: titleFromFileName(file.name),
        tags: normaliseTags(caption.tags),
        credit: caption.credit.trim(),
        licence: caption.licence.trim(),
        source: caption.source.trim(),
        hash,
        createdAt: now,
        updatedAt: now,
      };
      await saveLibraryImage(entry);
      seen.add(hash);
      added.push(entry);
    } catch (cause) {
      failed.push(`${file.name}: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
    onProgress?.((index + 1) / files.length);
  }
  return { added, duplicates, failed };
}

/** Build a pack of these pictures and write it. Returns the path written. */
export async function exportPack(images: readonly LibraryImage[], name: string, destination = ''): Promise<string> {
  const entries: PackEntry[] = [];
  for (const image of images) {
    const bytes = await readImageBytes(image.image);
    const ext = bytes ? sniffPicture(bytes) : null;
    if (!bytes || !ext) throw new Error(`The picture for "${image.title}" is missing from the images folder.`);
    entries.push({
      title: image.title,
      tags: image.tags,
      credit: image.credit,
      licence: image.licence,
      source: image.source,
      hash: image.hash,
      ext,
      bytes,
    });
  }
  const bytes = encodePack({ name, createdAt: new Date().toISOString(), entries });
  const stem = name.trim() || 'image-pack';
  return call<string>('pack_write', { stem, bytes: Array.from(bytes), destination });
}

export interface ImportResult {
  readonly name: string;
  readonly added: readonly LibraryImage[];
  readonly duplicates: readonly string[];
  /** Pictures the pack itself could not supply, and any that failed to store. */
  readonly skipped: readonly string[];
}

/** Read a pack file and add whatever the library does not already hold. */
export async function importPack(file: File, known: ReadonlySet<string>): Promise<ImportResult> {
  const { pack, skipped } = decodePack(new Uint8Array(await file.arrayBuffer()));
  const added: LibraryImage[] = [];
  const duplicates: string[] = [];
  const failed = [...skipped];
  const seen = new Set(known);
  for (const entry of pack.entries) {
    const hash = entry.hash || (await sha256(entry.bytes));
    if (seen.has(hash)) {
      duplicates.push(entry.title);
      continue;
    }
    try {
      const image = await storeImageBytes(entry.bytes, entry.ext);
      const now = new Date().toISOString();
      const record: LibraryImage = {
        id: newId(),
        image,
        title: entry.title,
        tags: normaliseTags(entry.tags),
        credit: entry.credit,
        licence: entry.licence,
        source: entry.source,
        hash,
        createdAt: now,
        updatedAt: now,
      };
      await saveLibraryImage(record);
      seen.add(hash);
      added.push(record);
    } catch (cause) {
      failed.push(`${entry.title}: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  }
  return { name: pack.name, added, duplicates, skipped: failed };
}

/**
 * Give a record its own copy of a library picture, and return the copy's file name — what the
 * record stores. A copy, so a record replacing its picture can never delete the library's.
 */
export async function copyIntoRecord(image: LibraryImage): Promise<string> {
  const bytes = await readImageBytes(image.image);
  const ext = bytes ? sniffPicture(bytes) : null;
  if (!bytes || !ext) throw new Error(`The picture for "${image.title}" is missing from the images folder.`);
  return storeImageBytes(bytes, ext);
}
