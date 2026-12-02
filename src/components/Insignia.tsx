import { insigniaFor, type InsigniaKind } from '../domain/insignia';
import { JujutsuIcon } from './brand/JujutsuIcon';

interface InsigniaProps {
  readonly kind: InsigniaKind;
  readonly size?: number;
  /** Set when the glyph is the only thing identifying the record; otherwise it stays decorative. */
  readonly titled?: boolean;
  readonly className?: string;
}

/**
 * The glyph for a kind of record.
 *
 * Solid stamped marks on `currentColor` (`brand/icons.ts`), so they take the colour of whatever
 * they sit in and repaint with the theme.
 *
 * Decorative by default: these sit beside a name that already says what the record is, and a
 * screen reader announcing "Mission" immediately before the word "Mission" is noise. Pass
 * `titled` where the glyph stands alone.
 *
 * Until 2 Dec 2026 there was a second, line-art set for the Classic interface, chosen here.
 * Classic is gone, and with it that set; this stays the one door, so callers name a *kind* of
 * record and never an icon.
 */
export function Insignia({ kind, size = 16, titled = false, className }: InsigniaProps) {
  const { glyph, label } = insigniaFor(kind);
  return <JujutsuIcon id={glyph} size={size} className={className} label={titled ? label : undefined} />;
}
