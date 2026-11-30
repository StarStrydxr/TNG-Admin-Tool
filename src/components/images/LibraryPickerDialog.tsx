import { useEffect, useRef, useState } from 'react';

import type { LibraryImage } from '../../domain/library';
import { listLibrary } from '../../services/library';
import { BUTTON } from './fields';
import { LibraryBrowser } from './LibraryBrowser';

interface PickerProps {
  readonly onPick: (image: LibraryImage) => void;
  readonly onClose: () => void;
}

/** Choose a picture from the library for a record. Escape or the backdrop closes it. */
export function LibraryPickerDialog({ onPick, onClose }: PickerProps) {
  const [images, setImages] = useState<readonly LibraryImage[] | null>(null);
  const [error, setError] = useState('');
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void listLibrary()
      .then(setImages)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)));
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    panel.current?.querySelector<HTMLElement>('input, button')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose a picture from the library"
      className="fixed inset-0 z-40 flex items-center justify-center bg-void-950/80 p-6"
      onClick={onClose}
    >
      <div
        ref={panel}
        className="flex max-h-full w-full max-w-4xl flex-col rounded-lg border border-void-700 bg-void-900 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b border-void-800 px-5 py-3">
          <h2 className="mr-auto font-display text-lg text-ash-100">Choose from the library</h2>
          <button type="button" className={BUTTON} onClick={onClose}>
            Close
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">
          {error ? (
            <p className="text-sm text-blood-500" role="alert">
              {error}
            </p>
          ) : images ? (
            <LibraryBrowser images={images} onOpen={onPick} openLabel="Use" />
          ) : (
            <p className="text-sm text-ash-500">Loading…</p>
          )}
          <p className="mt-3 text-[11px] text-ash-500">The record gets its own copy, so replacing it later never touches the library.</p>
        </div>
      </div>
    </div>
  );
}
