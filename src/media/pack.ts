/**
 * Image packs: library pictures, their captions and credits, in one file to pass around.
 *
 * Shared between staff by hand — Discord, a drive, a USB stick — because the app never goes
 * online (CLAUDE.md §1). One file rather than a folder, so it survives being attached to a
 * message; and a format of our own rather than a zip, so there is no dependency (§10) and no
 * way for someone to re-zip it with a different compressor and break the import.
 *
 * Layout, all integers big-endian:
 *
 *     "TNGPACK\0"          8 bytes   magic
 *     version              u32       1
 *     header length        u32       bytes of JSON that follow
 *     header               JSON      { name, createdAt, entries: [{ …caption…, ext, offset, length }] }
 *     pictures             bytes     each entry's file, at its offset from the end of the header
 *
 * Pictures are stored exactly as the library holds them (already downscaled and compressed), so
 * a pack costs what its pictures cost. Pure: bytes in, bytes out.
 */

export const PACK_EXTENSION = 'tngpack';
const MAGIC = [0x54, 0x4e, 0x47, 0x50, 0x41, 0x43, 0x4b, 0x00]; // "TNGPACK\0"
const VERSION = 1;
/** Same ceiling as the images folder (images.rs): a bigger picture was never stored. */
export const MAX_PICTURE_BYTES = 8 * 1024 * 1024;
const MAX_HEADER_BYTES = 4 * 1024 * 1024;

export type PictureExt = 'png' | 'jpg' | 'webp' | 'gif';

export interface PackCaption {
  readonly title: string;
  readonly tags: readonly string[];
  readonly credit: string;
  readonly licence: string;
  readonly source: string;
  readonly hash: string;
}

export interface PackEntry extends PackCaption {
  readonly ext: PictureExt;
  readonly bytes: Uint8Array;
}

export interface Pack {
  readonly name: string;
  readonly createdAt: string;
  readonly entries: readonly PackEntry[];
}

/** What a file's first bytes say it is — never trust a name. */
export function sniffPicture(bytes: Uint8Array): PictureExt | null {
  const at = (index: number) => bytes[index] ?? -1;
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return 'png';
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'jpg';
  if (at(0) === 0x47 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x38) return 'gif';
  const riff = String.fromCharCode(at(0), at(1), at(2), at(3));
  const webp = String.fromCharCode(at(8), at(9), at(10), at(11));
  if (riff === 'RIFF' && webp === 'WEBP') return 'webp';
  return null;
}

const u32 = (value: number) => [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
const readU32 = (bytes: Uint8Array, at: number) =>
  ((bytes[at]! << 24) | (bytes[at + 1]! << 16) | (bytes[at + 2]! << 8) | bytes[at + 3]!) >>> 0;

export function encodePack(pack: Pack): Uint8Array {
  let offset = 0;
  const entries = pack.entries.map((entry) => {
    const placed = {
      title: entry.title,
      tags: entry.tags,
      credit: entry.credit,
      licence: entry.licence,
      source: entry.source,
      hash: entry.hash,
      ext: entry.ext,
      offset,
      length: entry.bytes.length,
    };
    offset += entry.bytes.length;
    return placed;
  });
  const header = new TextEncoder().encode(JSON.stringify({ name: pack.name, createdAt: pack.createdAt, entries }));
  const out = new Uint8Array(16 + header.length + offset);
  out.set(MAGIC, 0);
  out.set(u32(VERSION), 8);
  out.set(u32(header.length), 12);
  out.set(header, 16);
  let at = 16 + header.length;
  for (const entry of pack.entries) {
    out.set(entry.bytes, at);
    at += entry.bytes.length;
  }
  return out;
}

export class PackError extends Error {}

const str = (value: unknown, limit: number) => (typeof value === 'string' ? value.slice(0, limit) : '');

/**
 * Read a pack. Throws `PackError` with a sentence a person can act on when the file is not a pack
 * or is damaged; a single bad picture inside an otherwise good pack is skipped and reported.
 */
export function decodePack(bytes: Uint8Array): { readonly pack: Pack; readonly skipped: readonly string[] } {
  if (bytes.length < 16 || MAGIC.some((value, index) => bytes[index] !== value)) {
    throw new PackError('That file is not an image pack from this app.');
  }
  const version = readU32(bytes, 8);
  if (version !== VERSION) {
    throw new PackError(`That pack was made by a newer version of the app (format ${version}). Update, then import it again.`);
  }
  const headerLength = readU32(bytes, 12);
  if (headerLength > MAX_HEADER_BYTES || 16 + headerLength > bytes.length) {
    throw new PackError('That pack is damaged: its contents list runs past the end of the file.');
  }
  let header: Record<string, unknown>;
  try {
    header = JSON.parse(new TextDecoder().decode(bytes.subarray(16, 16 + headerLength))) as Record<string, unknown>;
  } catch {
    throw new PackError('That pack is damaged: its contents list cannot be read.');
  }
  const body = 16 + headerLength;
  const rawEntries = Array.isArray(header['entries']) ? header['entries'] : [];
  const entries: PackEntry[] = [];
  const skipped: string[] = [];

  rawEntries.forEach((raw, index) => {
    const e = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const title = str(e['title'], 120) || `Picture ${index + 1}`;
    const offset = Number(e['offset']);
    const length = Number(e['length']);
    if (!Number.isInteger(offset) || !Number.isInteger(length) || offset < 0 || length <= 0 || body + offset + length > bytes.length) {
      skipped.push(`${title}: its picture is missing from the file`);
      return;
    }
    if (length > MAX_PICTURE_BYTES) {
      skipped.push(`${title}: larger than the 8 MB a picture may be`);
      return;
    }
    const picture = bytes.slice(body + offset, body + offset + length);
    const ext = sniffPicture(picture);
    if (!ext) {
      skipped.push(`${title}: not a PNG, JPEG, WebP or GIF picture`);
      return;
    }
    entries.push({
      title,
      tags: Array.isArray(e['tags']) ? e['tags'].filter((t): t is string => typeof t === 'string').slice(0, 40) : [],
      credit: str(e['credit'], 200),
      licence: str(e['licence'], 60),
      source: str(e['source'], 400),
      hash: /^[0-9a-f]{64}$/.test(str(e['hash'], 64)) ? str(e['hash'], 64) : '',
      ext,
      bytes: picture,
    });
  });

  return {
    pack: { name: str(header['name'], 120) || 'Image pack', createdAt: str(header['createdAt'], 40), entries },
    skipped,
  };
}
